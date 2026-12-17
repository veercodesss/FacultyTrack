import Mooc from '../models/mooc.js'
import { USER_ROLES } from '../constants/roles.js'
import { ApiError } from '../utils/api-error.js'
import { getPrivateDocumentUrl } from '../services/file-storage-service.js'
import {
  createMoocRecord,
  deleteMoocRecord,
  getMoocSummary,
  listMoocRecords,
  updateMoocRecord,
} from '../services/mooc-service.js'

function serializeMooc(record) {
  const result = record.toObject()
  delete result.__v
  if (result.certificate) {
    result.certificate = {
      available: true,
      format: result.certificate.format,
      bytes: result.certificate.bytes,
      uploadedAt: result.certificate.uploadedAt,
    }
  }
  return result
}

export async function listMoocs(req, res) {
  const result = await listMoocRecords(req.user, req.validatedQuery)
  res.status(200).json({
    moocs: result.records.map(serializeMooc),
    total: result.total,
    page: result.page,
    limit: result.limit,
  })
}

export async function loadMoocResource(req, _res, next) {
  const record = await Mooc.findById(req.validatedParams.moocId)
    .populate('faculty', 'firstName lastName email')
    .populate('department', 'name code')
    .populate('studentDetails.department', 'name code')
  if (!record) {
    next(new ApiError(404, 'MOOC_NOT_FOUND', 'The MOOC record was not found.'))
    return
  }
  req.resource = record
  next()
}

export async function getMooc(req, res) {
  res.status(200).json({ mooc: serializeMooc(req.resource) })
}

export async function createMooc(req, res) {
  const input = { ...req.validatedBody }
  if (req.user.role !== USER_ROLES.ADMIN) delete input.facultyId
  const record = await createMoocRecord(req.user, input, req.file)
  await record.populate('faculty', 'firstName lastName email')
  await record.populate('department', 'name code')
  await record.populate('studentDetails.department', 'name code')
  res.status(201).json({ mooc: serializeMooc(record) })
}

export async function updateMooc(req, res) {
  if (req.resource.type !== req.validatedBody.type) {
    throw new ApiError(400, 'MOOC_TYPE_IMMUTABLE', 'A MOOC record cannot be changed to another subsection.')
  }
  const { record, cleanupWarning } = await updateMoocRecord(
    req.resource,
    req.validatedBody,
    req.file,
  )
  await record.populate('faculty', 'firstName lastName email')
  await record.populate('department', 'name code')
  await record.populate('studentDetails.department', 'name code')
  res.status(200).json({
    mooc: serializeMooc(record),
    ...(cleanupWarning ? { warning: cleanupWarning } : {}),
  })
}

export async function removeMooc(req, res) {
  const { cleanupWarning } = await deleteMoocRecord(req.resource)
  res.status(200).json({
    status: 'deleted',
    ...(cleanupWarning ? { warning: cleanupWarning } : {}),
  })
}

export function getMoocCertificate(req, res) {
  if (!req.resource.certificate) {
    throw new ApiError(404, 'CERTIFICATE_NOT_FOUND', 'No certificate is available for this MOOC.')
  }
  res.status(200).json({ certificate: getPrivateDocumentUrl(req.resource.certificate) })
}

export async function moocSummary(req, res) {
  const summary = await getMoocSummary(req.user)
  res.status(200).json({
    facultyTotal: summary.facultyTotal,
    studentTotal: summary.studentTotal,
    recent: summary.recent.map(serializeMooc),
  })
}
