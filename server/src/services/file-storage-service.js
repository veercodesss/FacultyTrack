import { Readable } from 'node:stream'
import cloudinary, { isCloudinaryConfigured } from '../config/cloudinary.js'
import { ApiError } from '../utils/api-error.js'

export async function uploadDocument(file, folder = 'facultytrack/documents') {
  if (!isCloudinaryConfigured()) {
    throw new ApiError(503, 'STORAGE_NOT_CONFIGURED', 'Cloudinary document storage is not configured.')
  }

  if (!file?.buffer) {
    throw new ApiError(400, 'DOCUMENT_REQUIRED', 'A document file is required.')
  }

  let result
  try {
    result = await new Promise((resolve, reject) => {
      const uploadStream = cloudinary.uploader.upload_stream({
        folder,
        resource_type: 'raw',
        type: 'authenticated',
        access_mode: 'authenticated',
        format: 'pdf',
      }, (error, uploadResult) => {
        if (error) {
          reject(error)
          return
        }
        resolve(uploadResult)
      })

      Readable.from(file.buffer)
        .on('error', reject)
        .pipe(uploadStream)
    })
  } catch (error) {
    console.error('Cloudinary document upload failed:', error)
    throw new ApiError(502, 'DOCUMENT_UPLOAD_FAILED', 'Cloudinary could not store the uploaded document.')
  }

  return {
    url: result.secure_url,
    publicId: result.public_id,
    resourceType: result.resource_type,
    deliveryType: 'authenticated',
    format: result.format ?? '',
    bytes: result.bytes,
    uploadedAt: new Date(),
  }
}

export function getPrivateDocumentUrl(document) {
  if (!isCloudinaryConfigured()) {
    throw new ApiError(503, 'STORAGE_NOT_CONFIGURED', 'Cloudinary document storage is not configured.')
  }
  if (!document?.publicId) {
    throw new ApiError(404, 'DOCUMENT_NOT_FOUND', 'No certificate is available for this record.')
  }

  const expiresAt = Math.floor(Date.now() / 1000) + 300
  const url = cloudinary.utils.private_download_url(document.publicId, 'pdf', {
    resource_type: 'raw',
    type: 'authenticated',
    expires_at: expiresAt,
    attachment: true,
  })

  return { url, expiresAt }
}

export async function deleteDocument(document) {
  if (!document?.publicId) return
  if (!isCloudinaryConfigured()) {
    throw new ApiError(503, 'STORAGE_NOT_CONFIGURED', 'Cloudinary document storage is not configured.')
  }

  try {
    const result = await cloudinary.uploader.destroy(document.publicId, {
      resource_type: 'raw',
      type: 'authenticated',
      invalidate: true,
    })
    if (result.result !== 'ok' && result.result !== 'not found') {
      throw new Error(`Cloudinary returned ${result.result}.`)
    }
  } catch (error) {
    throw new ApiError(502, 'DOCUMENT_DELETE_FAILED', 'Cloudinary could not remove the stored document.')
  }
}
