import Achievement from '../models/achievement.js'
import { USER_ROLES } from '../constants/roles.js'
import { ApiError } from '../utils/api-error.js'
import { getPrivateDocumentUrl } from '../services/file-storage-service.js'
import {
  createAchievementRecord,
  deleteAchievementRecord,
  getAchievementSummary,
  listAchievementRecords,
  updateAchievementRecord,
} from '../services/achievement-service.js'

function serializeAchievement(record) {
  const result = record.toObject()
  delete result.__v
  if (result.supportingDocument) {
    result.supportingDocument = {
      available: true,
      format: result.supportingDocument.format,
      bytes: result.supportingDocument.bytes,
      uploadedAt: result.supportingDocument.uploadedAt,
    }
  }
  return result
}

export async function listAchievements(req, res) {
  const result = await listAchievementRecords(req.user, req.validatedQuery)
  res.status(200).json({
    achievements: result.records.map(serializeAchievement),
    total: result.total,
    page: result.page,
    limit: result.limit,
  })
}

export async function loadAchievementResource(req, _res, next) {
  const record = await Achievement.findById(req.validatedParams.achievementId)
    .populate('faculty', 'firstName lastName email')
    .populate('department', 'name code')
  if (!record) {
    next(new ApiError(404, 'ACHIEVEMENT_NOT_FOUND', 'The achievement was not found.'))
    return
  }
  req.resource = record
  next()
}

export async function getAchievement(req, res) {
  res.status(200).json({ achievement: serializeAchievement(req.resource) })
}

export async function createAchievement(req, res) {
  const input = { ...req.validatedBody }
  if (req.user.role !== USER_ROLES.ADMIN) delete input.facultyId
  const record = await createAchievementRecord(req.user, input, req.file)
  await record.populate('faculty', 'firstName lastName email')
  await record.populate('department', 'name code')
  res.status(201).json({ achievement: serializeAchievement(record) })
}

export async function updateAchievement(req, res) {
  const { record, cleanupWarning } = await updateAchievementRecord(
    req.resource,
    req.validatedBody,
    req.file,
  )
  await record.populate('faculty', 'firstName lastName email')
  await record.populate('department', 'name code')
  res.status(200).json({
    achievement: serializeAchievement(record),
    ...(cleanupWarning ? { warning: cleanupWarning } : {}),
  })
}

export async function removeAchievement(req, res) {
  const { cleanupWarning } = await deleteAchievementRecord(req.resource)
  res.status(200).json({
    status: 'deleted',
    ...(cleanupWarning ? { warning: cleanupWarning } : {}),
  })
}

export function getAchievementDocument(req, res) {
  const document = req.resource.supportingDocument
  if (!document) {
    throw new ApiError(404, 'DOCUMENT_NOT_FOUND', 'No supporting document is available for this achievement.')
  }
  res.status(200).json({ document: getPrivateDocumentUrl(document) })
}

export async function achievementSummary(req, res) {
  const result = await getAchievementSummary(req.user, req.validatedQuery ?? {})
  res.status(200).json({
    total: result.total,
    categoryCounts: result.categoryCounts,
    recent: result.recent.map(serializeAchievement),
    facultyOverview: result.facultyOverview,
  })
}
