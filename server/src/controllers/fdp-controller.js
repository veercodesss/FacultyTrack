import Fdp from '../models/fdp.js'
import { USER_ROLES } from '../constants/roles.js'
import { ApiError } from '../utils/api-error.js'
import { getPrivateDocumentUrl } from '../services/file-storage-service.js'
import {
  createFdpRecord,
  deleteFdpRecord,
  listFdpRecords,
  updateFdpRecord,
} from '../services/fdp-service.js'

function serializeFdp(record) {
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

export async function listFdps(req, res) {
  const result = await listFdpRecords(req.user, req.validatedQuery)
  res.status(200).json({
    fdps: result.records.map(serializeFdp),
    total: result.total,
    page: result.page,
    limit: result.limit,
  })
}

export async function loadFdpResource(req, _res, next) {
  const record = await Fdp.findById(req.validatedParams.fdpId)
    .populate('faculty', 'firstName lastName email')
    .populate('department', 'name code')
  if (!record) {
    next(new ApiError(404, 'FDP_NOT_FOUND', 'The FDP record was not found.'))
    return
  }
  req.resource = record
  next()
}

export async function getFdp(req, res) {
  res.status(200).json({ fdp: serializeFdp(req.resource) })
}

export async function createFdp(req, res) {
  const input = { ...req.validatedBody }
  if (req.user.role !== USER_ROLES.ADMIN) delete input.facultyId
  const record = await createFdpRecord(req.user, input, req.file)
  await record.populate('faculty', 'firstName lastName email')
  await record.populate('department', 'name code')
  res.status(201).json({ fdp: serializeFdp(record) })
}

export async function updateFdp(req, res) {
  const { record, cleanupWarning } = await updateFdpRecord(
    req.resource,
    req.validatedBody,
    req.file,
  )
  await record.populate('faculty', 'firstName lastName email')
  await record.populate('department', 'name code')
  res.status(200).json({
    fdp: serializeFdp(record),
    ...(cleanupWarning ? { warning: cleanupWarning } : {}),
  })
}

export async function removeFdp(req, res) {
  const { cleanupWarning } = await deleteFdpRecord(req.resource)
  res.status(200).json({
    status: 'deleted',
    ...(cleanupWarning ? { warning: cleanupWarning } : {}),
  })
}

export function getFdpCertificate(req, res) {
  const certificate = req.resource.certificate
  if (!certificate) {
    throw new ApiError(404, 'CERTIFICATE_NOT_FOUND', 'No certificate is available for this FDP.')
  }

  res.status(200).json({ certificate: getPrivateDocumentUrl(certificate) })
}
