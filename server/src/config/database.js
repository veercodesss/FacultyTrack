import mongoose from 'mongoose'
import { env } from './env.js'

export async function connectToDatabase() {
  if (!env.mongodbUri) {
    console.info('MONGODB_URI is not configured; starting without a database connection.')
    return
  }

  await mongoose.connect(env.mongodbUri, {
    serverSelectionTimeoutMS: env.mongodbServerSelectionTimeoutMs,
    autoIndex: env.nodeEnv !== 'production',
  })
  console.log('Connected to MongoDB.')
}

export function getDatabaseStatus() {
  const states = ['disconnected', 'connected', 'connecting', 'disconnecting']
  return states[mongoose.connection.readyState] ?? 'unknown'
}

export async function disconnectFromDatabase() {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect()
  }
}
