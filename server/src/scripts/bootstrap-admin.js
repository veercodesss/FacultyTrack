import bcrypt from 'bcrypt'
import { connectToDatabase, disconnectFromDatabase } from '../config/database.js'
import { env } from '../config/env.js'
import { USER_ROLES } from '../constants/roles.js'
import { BCRYPT_SALT_ROUNDS } from '../constants/security.js'
import User from '../models/user.js'

async function bootstrapAdmin() {
  if (!env.mongodbUri) {
    throw new Error('Set MONGODB_URI before bootstrapping the administrator.')
  }

  if (
    !env.bootstrapAdminEmail
    || !env.bootstrapAdminPassword
    || !env.bootstrapAdminFirstName
    || !env.bootstrapAdminLastName
  ) {
    throw new Error('Set all BOOTSTRAP_ADMIN_* values before running the bootstrap command.')
  }

  await connectToDatabase()

  if (await User.exists({ role: USER_ROLES.ADMIN })) {
    throw new Error('An administrator already exists; bootstrap can only run once.')
  }

  const passwordHash = await bcrypt.hash(env.bootstrapAdminPassword, BCRYPT_SALT_ROUNDS)
  const admin = await User.create({
    firstName: env.bootstrapAdminFirstName,
    lastName: env.bootstrapAdminLastName,
    email: env.bootstrapAdminEmail,
    passwordHash,
    role: USER_ROLES.ADMIN,
  })

  console.info(`Bootstrapped administrator account: ${admin.email}`)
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
