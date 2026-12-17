import { getDatabaseStatus } from '../config/database.js'
import { isCloudinaryConfigured } from '../config/cloudinary.js'

export function getHealth(_req, res) {
  res.status(200).json({
    status: 'ok',
    service: 'facultytrack-api',
    database: getDatabaseStatus(),
    storage: isCloudinaryConfigured() ? 'configured' : 'not-configured',
  })
}

export function getReadiness(_req, res) {
  const database = getDatabaseStatus()
  const storage = isCloudinaryConfigured()

  if (database !== 'connected' || !storage) {
    res.status(503).json({
      status: 'not-ready',
      service: 'facultytrack-api',
      database,
      storage: storage ? 'configured' : 'not-configured',
    })
    return
  }

  res.status(200).json({
    status: 'ready',
    service: 'facultytrack-api',
    database,
    storage: 'configured',
  })
}
