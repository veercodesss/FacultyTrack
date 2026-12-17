import {
  connectToDatabase,
  disconnectFromDatabase,
  getDatabaseStatus,
} from '../config/database.js'
import { isCloudinaryConfigured } from '../config/cloudinary.js'
import { env } from '../config/env.js'
import cloudinary from '../config/cloudinary.js'

async function verifyProductionDependencies() {
  try {
    if (!isCloudinaryConfigured()) {
      throw new Error('Cloudinary is not configured.')
    }
    if (!env.mongodbUri) {
      throw new Error('MongoDB is not configured.')
    }

    await connectToDatabase()
    if (getDatabaseStatus() !== 'connected') {
      throw new Error('MongoDB connection verification failed.')
    }

    const result = await cloudinary.api.ping()
    if (result.status !== 'ok') {
      throw new Error('Cloudinary connectivity check failed.')
    }

    console.log('MongoDB and Cloudinary connectivity verified.')
  } catch (error) {
    const knownConfigurationError = [
      'Cloudinary is not configured.',
      'MongoDB is not configured.',
      'MongoDB connection verification failed.',
      'Cloudinary connectivity check failed.',
    ].includes(error.message)
      ? error.message
      : 'An external dependency check failed. Review service connectivity and configuration.'
    console.error('Production dependency verification failed:', knownConfigurationError)
    process.exitCode = 1
  } finally {
    await disconnectFromDatabase()
  }
}

await verifyProductionDependencies()
