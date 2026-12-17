import bcrypt from 'bcrypt'
import { BCRYPT_SALT_ROUNDS } from '../constants/security.js'
import Department from '../models/department.js'
import User from '../models/user.js'
import { ApiError } from '../utils/api-error.js'

export async function createManagedUser(userInput) {
  if (await User.exists({ email: userInput.email })) {
    throw new ApiError(409, 'EMAIL_ALREADY_IN_USE', 'An account with this email already exists.')
  }

  const department = await Department.findOne({
    _id: userInput.departmentId,
    isActive: true,
  })

  if (!department) {
    throw new ApiError(400, 'INVALID_DEPARTMENT', 'Choose an active department.')
  }

  const passwordHash = await bcrypt.hash(userInput.password, BCRYPT_SALT_ROUNDS)
  return User.create({
    firstName: userInput.firstName,
    lastName: userInput.lastName,
    email: userInput.email,
    passwordHash,
    role: userInput.role,
    department: department._id,
  })
}

export async function updateManagedUser(userId, changes, actingUserId) {
  const user = await User.findById(userId).select('+tokenVersion')
  if (!user) {
    throw new ApiError(404, 'USER_NOT_FOUND', 'The user was not found.')
  }
  const accountStatusChanged = changes.isActive !== undefined && changes.isActive !== user.isActive

  if (accountStatusChanged && !changes.isActive && userId === actingUserId) {
    throw new ApiError(400, 'CANNOT_DEACTIVATE_SELF', 'You cannot deactivate your own account.')
  }

  if (changes.departmentId) {
    const department = await Department.findOne({
      _id: changes.departmentId,
      isActive: true,
    })
    if (!department) {
      throw new ApiError(400, 'INVALID_DEPARTMENT', 'Choose an active department.')
    }
    user.department = department._id
  }

  if (changes.firstName !== undefined) user.firstName = changes.firstName
  if (changes.lastName !== undefined) user.lastName = changes.lastName
  if (changes.email !== undefined) user.email = changes.email
  if (changes.password !== undefined) {
    user.passwordHash = await bcrypt.hash(changes.password, BCRYPT_SALT_ROUNDS)
  }
  if (accountStatusChanged) {
    user.isActive = changes.isActive
    user.accountStatus = changes.isActive ? 'ACTIVE' : 'INACTIVE'
  }
  if (
    changes.password !== undefined
    || accountStatusChanged
  ) {
    user.tokenVersion = (user.tokenVersion ?? 0) + 1
  }

  await user.save()
  return user
}

export async function deactivateManagedUser(userId, actingUserId) {
  if (userId === actingUserId) {
    throw new ApiError(400, 'CANNOT_DEACTIVATE_SELF', 'You cannot deactivate your own account.')
  }

  const user = await User.findById(userId).select('+tokenVersion')
  if (!user) {
    throw new ApiError(404, 'USER_NOT_FOUND', 'The user was not found.')
  }

  user.isActive = false
  user.accountStatus = 'INACTIVE'
  user.tokenVersion = (user.tokenVersion ?? 0) + 1
  await user.save()
  return user
}
