import { connectToDatabase, disconnectFromDatabase } from '../config/database.js'
import { env } from '../config/env.js'
import { createInitialAdmin } from '../services/bootstrap-admin-service.js'

async function bootstrapAdmin() {
  if (!env.mongodbUri) {
    throw new Error('Set MONGODB_URI before bootstrapping the administrator.')
  }

  if (!env.initialAdminEmail || !env.initialAdminPassword) {
    throw new Error('Set INITIAL_ADMIN_EMAIL and INITIAL_ADMIN_PASSWORD before running the bootstrap command.')
  }

  await connectToDatabase()

  await createInitialAdmin({
    email: env.initialAdminEmail,
    password: env.initialAdminPassword,
  })
  console.info('Initial administrator created. Remove the INITIAL_ADMIN_* environment variables now.')
}

bootstrapAdmin()
  .catch((error) => {
    console.error('Administrator bootstrap failed:', error.message)
    process.exitCode = 1
  })
  .finally(async () => {
    try {
      await disconnectFromDatabase()
    } catch (error) {
      console.error('Failed to disconnect from MongoDB:', error.message)
      process.exitCode = 1
    }
  })
