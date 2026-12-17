import { ApiError } from '../utils/api-error.js'

export function notFoundHandler(_req, res) {
  res.status(404).json({
    error: {
      code: 'NOT_FOUND',
      message: 'The requested resource was not found.',
    },
  })
}

export function errorHandler(error, _req, res, next) {
  if (res.headersSent) {
    next(error)
    return
  }

  if (error.code === 11000) {
    res.status(409).json({
      error: {
        code: 'DUPLICATE_RESOURCE',
        message: 'A record with the supplied unique value already exists.',
      },
    })
    return
  }

  if (error.type === 'entity.parse.failed') {
    res.status(400).json({
      error: {
        code: 'INVALID_JSON',
        message: 'The request body must contain valid JSON.',
      },
    })
    return
  }

  if (error.type === 'entity.too.large') {
    res.status(413).json({
      error: {
        code: 'REQUEST_TOO_LARGE',
        message: 'The request body exceeds the allowed size.',
      },
    })
    return
  }

  if (error.name === 'MulterError') {
    const tooLarge = error.code === 'LIMIT_FILE_SIZE'
    res.status(tooLarge ? 413 : 400).json({
      error: {
        code: tooLarge ? 'DOCUMENT_TOO_LARGE' : 'INVALID_UPLOAD',
        message: tooLarge
          ? 'The PDF document exceeds the 10 MB limit.'
          : 'The document upload could not be accepted.',
      },
    })
    return
  }

  if (error.name === 'ValidationError' || error.name === 'CastError') {
    res.status(400).json({
      error: {
        code: 'VALIDATION_ERROR',
        message: 'The submitted data is invalid.',
      },
    })
    return
  }

  if (!(error instanceof ApiError)) {
    console.error('Unhandled request error:', error)
  }

  const statusCode = error instanceof ApiError ? error.statusCode : 500
  const code = error instanceof ApiError ? error.code : 'INTERNAL_SERVER_ERROR'
  const message = error instanceof ApiError
    ? error.message
    : 'An unexpected error occurred.'

  res.status(statusCode).json({
    error: {
      code,
      message,
    },
  })
}
