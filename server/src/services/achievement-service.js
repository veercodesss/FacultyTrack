import Achievement from '../models/achievement.js'
import { getContributionScope } from '../utils/contribution-scope.js'
import { resolveContributionOwner } from './contribution-owner-service.js'
import { deleteDocument, uploadDocument } from './file-storage-service.js'

function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

function makeFilter(user, filters) {
  const query = getContributionScope(user, filters)
  if (filters.category) query.category = filters.category
  if (filters.dateFrom || filters.dateTo) {
    query.achievementDate = {}
    if (filters.dateFrom) query.achievementDate.$gte = filters.dateFrom
    if (filters.dateTo) query.achievementDate.$lte = filters.dateTo
  }
  if (filters.q) {
    const search = new RegExp(escapeRegex(filters.q), 'i')
    query.$or = [
      { achievementTitle: search },
      { organization: search },
      { description: search },
    ]
  }
  return query
}

export async function listAchievementRecords(user, filters) {
  const filter = makeFilter(user, filters)
  const skip = (filters.page - 1) * filters.limit
  const [records, total] = await Promise.all([
    Achievement.find(filter)
      .populate('faculty', 'firstName lastName email')
      .populate('department', 'name code')
      .sort({ achievementDate: -1, createdAt: -1 })
      .skip(skip)
      .limit(filters.limit),
    Achievement.countDocuments(filter),
  ])
  return { records, total, page: filters.page, limit: filters.limit }
}

export async function createAchievementRecord(user, input, file) {
  const assignment = await resolveContributionOwner(user, input)
  let supportingDocument

  if (file) {
    supportingDocument = await uploadDocument(file, 'facultytrack/achievement-documents')
  }

  try {
    return await Achievement.create({
      ...input,
      faculty: assignment.faculty,
      department: assignment.department,
      supportingDocument,
    })
  } catch (error) {
    if (supportingDocument) {
      try {
        await deleteDocument(supportingDocument)
      } catch (cleanupError) {
        console.error('Failed to clean up an unlinked achievement document:', cleanupError)
      }
    }
    throw error
  }
}

export async function updateAchievementRecord(record, changes, file) {
  const previousDocument = record.supportingDocument
  let replacementDocument
  if (file) {
    replacementDocument = await uploadDocument(file, 'facultytrack/achievement-documents')
    record.supportingDocument = replacementDocument
  }

  Object.assign(record, changes)
  try {
    await record.save()
  } catch (error) {
    if (replacementDocument) {
      try {
        await deleteDocument(replacementDocument)
      } catch (cleanupError) {
        console.error('Failed to clean up an unlinked replacement achievement document:', cleanupError)
      }
    }
    throw error
  }

  let cleanupWarning
  if (replacementDocument && previousDocument?.publicId) {
    try {
      await deleteDocument(previousDocument)
    } catch (error) {
      console.error('Replaced achievement document could not be removed from Cloudinary:', error)
      cleanupWarning = 'The record was updated, but its previous document could not be removed.'
    }
  }

  return { record, cleanupWarning }
}

export async function deleteAchievementRecord(record) {
  await record.deleteOne()

  let cleanupWarning
  if (record.supportingDocument?.publicId) {
    try {
      await deleteDocument(record.supportingDocument)
    } catch (error) {
      console.error('Deleted achievement document could not be removed from Cloudinary:', error)
      cleanupWarning = 'The achievement was deleted, but its document cleanup failed.'
    }
  }
  return { cleanupWarning }
}

export async function getAchievementSummary(user, filters = {}) {
  const scope = makeFilter(user, filters)
  const [total, categoryCounts, recent, facultyOverview] = await Promise.all([
    Achievement.countDocuments(scope),
    Achievement.aggregate([
      { $match: scope },
      { $group: { _id: '$category', count: { $sum: 1 } } },
      { $sort: { _id: 1 } },
    ]),
    Achievement.find(scope)
      .populate('faculty', 'firstName lastName email')
      .populate('department', 'name code')
      .sort({ achievementDate: -1, createdAt: -1 })
      .limit(5),
    Achievement.aggregate([
      { $match: scope },
      { $group: { _id: '$faculty', count: { $sum: 1 } } },
      { $sort: { count: -1, _id: 1 } },
      { $limit: 20 },
      {
        $lookup: {
          from: 'users',
          localField: '_id',
          foreignField: '_id',
          as: 'faculty',
        },
      },
      { $unwind: '$faculty' },
      {
        $project: {
          _id: 0,
          facultyId: '$_id',
          count: 1,
          faculty: {
            _id: '$faculty._id',
            firstName: '$faculty.firstName',
            lastName: '$faculty.lastName',
            email: '$faculty.email',
          },
        },
      },
    ]),
  ])

  return { total, categoryCounts, recent, facultyOverview }
}
