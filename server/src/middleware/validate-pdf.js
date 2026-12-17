import { ApiError } from '../utils/api-error.js'

export function validatePdf(req, _res, next) {
  if (!req.file) {
    next()
    return
  }

  const { buffer, mimetype, originalname } = req.file
  const header = buffer.subarray(0, 5).toString('ascii')
  const tail = buffer.subarray(Math.max(0, buffer.length - 1024)).toString('latin1')

  if (
    mimetype !== 'application/pdf'
    || !/\.pdf$/i.test(originalname)
    || header !== '%PDF-'
    || !tail.includes('%%EOF')
  ) {
    next(new ApiError(400, 'INVALID_PDF_CONTENT', 'The uploaded file is not a valid PDF document.'))
    return
  }

  next()
}
