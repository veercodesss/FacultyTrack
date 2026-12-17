import Mooc from '../models/mooc.js'
import Department from '../models/department.js'
import { USER_ROLES } from '../constants/roles.js'
import { MOOC_TYPES } from '../constants/mooc.js'
import { ApiError } from '../utils/api-error.js'
import { getContributionScope } from '../utils/contribution-scope.js'
import { resolveContributionOwner } from './contribution-owner-service.js'
import { deleteDocument, uploadDocument } from './file-storage-service.js'

function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

function makeFilter(user, filters) {
  const query = getContributionScope(user, filters)
  if (filters.type) query.type = filters.type
  if (filters.platform) query.platform = filters.platform
  if (filters.semester) query['studentDetails.semester'] = filters.semester
  if (filters.studentDepartmentId) query['studentDetails.department'] = filters.studentDepartmentId
  if (filters.dateFrom || filters.dateTo) {
    query.completionDate = {}
    if (filters.dateFrom) query.completionDate.$gte = filters.dateFrom
    if (filters.dateTo) query.completionDate.$lte = filters.dateTo
  }
  if (filters.courseName) {
    query.courseName = new RegExp(escapeRegex(filters.courseName), 'i')
  }
  if (filters.studentName) {
    query['studentDetails.studentName'] = new RegExp(escapeRegex(filters.studentName), 'i')
  }
  if (filters.usn) {
    query['studentDetails.registerNumber'] = new RegExp(escapeRegex(filters.usn), 'i')
  }
  if (filters.q) {
    const search = new RegExp(escapeRegex(filters.q), 'i')
    query.$or = [
      { courseName: search },
      { 'studentDetails.studentName': search },
      { 'studentDetails.registerNumber': search },
      { otherPlatform: search },
    ]
  }
  return query
}

function populateMooc(query) {
  return query
    .populate('faculty', 'firstName lastName email')
    .populate('department', 'name code')
    .populate('studentDetails.department', 'name code')
}

function normalizeStudentDetails(details) {
  if (!details) return undefined
  const { departmentId, ...studentDetails } = details
  return { ...studentDetails, department: departmentId }
}

async function validateStudentDepartment(details) {
  if (!details) return
  const department = await Department.exists({
    _id: details.departmentId,
    isActive: true,
  })
  if (!department) {
    throw new ApiError(400, 'INVALID_STUDENT_DEPARTMENT', 'Choose an active student department.')
  }
}

export async function listMoocRecords(user, filters) {
  const filter = makeFilter(user, filters)
  const skip = (filters.page - 1) * filters.limit
  const [records, total] = await Promise.all([
    populateMooc(Mooc.find(filter))
      .sort({ completionDate: -1, createdAt: -1 })
      .skip(skip)
      .limit(filters.limit),
    Mooc.countDocuments(filter),
  ])
  return { records, total, page: filters.page, limit: filters.limit }
}

export async function createMoocRecord(user, input, file) {
  if (input.type === MOOC_TYPES[1] && user.role !== USER_ROLES.FACULTY) {
    throw new ApiError(403, 'STUDENT_MOOC_FACULTY_ONLY', 'Student MOOC records must be submitted by a faculty member.')
  }
  await validateStudentDepartment(input.studentDetails)

  const assignment = await resolveContributionOwner(user, input)
  let certificate
  if (file) certificate = await uploadDocument(file, 'facultytrack/mooc-certificates')

  try {
    return await Mooc.create({
      ...input,
      faculty: assignment.faculty,
      department: assignment.department,
      studentDetails: normalizeStudentDetails(input.studentDetails),
      certificate,
    })
  } catch (error) {
    if (certificate) {
      try {
        await deleteDocument(certificate)
      } catch (cleanupError) {
        console.error('Failed to clean up an unlinked MOOC certificate:', cleanupError)
      }
    }
    throw error
  }
}

export async function updateMoocRecord(record, changes, file) {
  await validateStudentDepartment(changes.studentDetails)
  const previousCertificate = record.certificate
  let replacementCertificate
  if (file) {
    replacementCertificate = await uploadDocument(file, 'facultytrack/mooc-certificates')
    record.certificate = replacementCertificate
  }

  const normalizedChanges = { ...changes }
  if (changes.type === MOOC_TYPES[1]) {
    normalizedChanges.studentDetails = normalizeStudentDetails(changes.studentDetails)
  } else {
    normalizedChanges.studentDetails = undefined
  }
  Object.assign(record, normalizedChanges)

  try {
    await record.save()
  } catch (error) {
    if (replacementCertificate) {
      try {
        await deleteDocument(replacementCertificate)
      } catch (cleanupError) {
        console.error('Failed to clean up an unlinked replacement MOOC certificate:', cleanupError)
      }
    }
    throw error
  }

  let cleanupWarning
  if (replacementCertificate && previousCertificate?.publicId) {
    try {
      await deleteDocument(previousCertificate)
    } catch (error) {
      console.error('Replaced MOOC certificate could not be removed from Cloudinary:', error)
      cleanupWarning = 'The record was updated, but its previous certificate could not be removed.'
    }
  }

  return { record, cleanupWarning }
}

export async function deleteMoocRecord(record) {
  await record.deleteOne()

  let cleanupWarning
  if (record.certificate?.publicId) {
    try {
      await deleteDocument(record.certificate)
    } catch (error) {
      console.error('Deleted MOOC certificate could not be removed from Cloudinary:', error)
      cleanupWarning = 'The MOOC record was deleted, but its certificate cleanup failed.'
    }
  }
  return { cleanupWarning }
}

export async function getMoocSummary(user) {
  const scope = getContributionScope(user)
  const [facultyTotal, studentTotal, recent] = await Promise.all([
    Mooc.countDocuments({ ...scope, type: 'FACULTY' }),
    Mooc.countDocuments({ ...scope, type: 'STUDENT' }),
    populateMooc(Mooc.find(scope))
      .sort({ completionDate: -1, createdAt: -1 })
      .limit(10),
  ])
  return { facultyTotal, studentTotal, recent }
}

export { makeFilter as makeMoocFilter }
