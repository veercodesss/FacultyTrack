import multer from 'multer'
import { ApiError } from '../utils/api-error.js'

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 10 * 1024 * 1024,
  },
  fileFilter(_req, file, callback) {
    if (file.mimetype !== 'application/pdf') {
      callback(new ApiError(400, 'INVALID_DOCUMENT_TYPE', 'Only PDF documents are accepted.'))
      return
    }
    callback(null, true)
  },
})

export default upload
