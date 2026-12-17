import Fdp from '../models/fdp.js'
import { getContributionScope } from '../utils/contribution-scope.js'
import { resolveContributionOwner } from './contribution-owner-service.js'
import { deleteDocument, uploadDocument } from './file-storage-service.js'

function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

function makeFilter(user, filters) {
  const query = getContributionScope(user, filters)
  if (filters.programmeType) query.programmeType = filters.programmeType
  if (filters.startDateFrom || filters.startDateTo) {
    query.startDate = {}
    if (filters.startDateFrom) query.startDate.$gte = filters.startDateFrom
    if (filters.startDateTo) query.startDate.$lte = filters.startDateTo
  }
  if (filters.q) {
    const search = new RegExp(escapeRegex(filters.q), 'i')
    query.$or = [{ title: search }, { organizer: search }]
  }

  return query
}

export async function listFdpRecords(user, filters) {
  const filter = makeFilter(user, filters)
  const skip = (filters.page - 1) * filters.limit
  const [records, total] = await Promise.all([
    Fdp.find(filter)
      .populate('faculty', 'firstName lastName email')
      .populate('department', 'name code')
      .sort({ startDate: -1, createdAt: -1 })
      .skip(skip)
      .limit(filters.limit),
    Fdp.countDocuments(filter),
  ])
  return { records, total, page: filters.page, limit: filters.limit }
}

export async function createFdpRecord(user, input, file) {
  const assignment = await resolveContributionOwner(user, input)
  let certificate

  if (file) {
    certificate = await uploadDocument(file, 'facultytrack/fdp-certificates')
  }

  try {
    return await Fdp.create({
      ...input,
      faculty: assignment.faculty,
      department: assignment.department,
      certificate,
    })
  } catch (error) {
    if (certificate) {
      try {
        await deleteDocument(certificate)
      } catch (cleanupError) {
        console.error('Failed to clean up an unlinked FDP certificate:', cleanupError)
      }
    }
    throw error
  }
}

export async function updateFdpRecord(record, changes, file) {
  const previousCertificate = record.certificate
  let replacementCertificate
  if (file) {
    replacementCertificate = await uploadDocument(file, 'facultytrack/fdp-certificates')
    record.certificate = replacementCertificate
  }

  Object.assign(record, changes)
  try {
    await record.save()
  } catch (error) {
    if (replacementCertificate) {
      try {
        await deleteDocument(replacementCertificate)
      } catch (cleanupError) {
        console.error('Failed to clean up an unlinked replacement FDP certificate:', cleanupError)
      }
    }
    throw error
  }

  let cleanupWarning
  if (replacementCertificate && previousCertificate?.publicId) {
    try {
      await deleteDocument(previousCertificate)
    } catch (error) {
      console.error('Replaced FDP certificate could not be removed from Cloudinary:', error)
      cleanupWarning = 'The record was updated, but its previous certificate could not be removed.'
    }
  }

  return { record, cleanupWarning }
}

export async function deleteFdpRecord(record) {
  await record.deleteOne()

  let cleanupWarning
  if (record.certificate?.publicId) {
    try {
      await deleteDocument(record.certificate)
    } catch (error) {
      console.error('Deleted FDP certificate could not be removed from Cloudinary:', error)
      cleanupWarning = 'The FDP record was deleted, but its certificate cleanup failed.'
    }
  }

  return { cleanupWarning }
}
