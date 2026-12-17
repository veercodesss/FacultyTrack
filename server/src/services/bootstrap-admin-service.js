import bcrypt from 'bcrypt'
import { BCRYPT_SALT_ROUNDS } from '../constants/security.js'
import { USER_ROLES } from '../constants/roles.js'
import Department from '../models/department.js'
import User from '../models/user.js'

const initialDepartment = {
  name: 'Computer Science and Engineering',
  code: 'CSE',
}

async function findOrCreateInitialDepartment() {
  const [byName, byCode] = await Promise.all([
    Department.findOne({ name: initialDepartment.name }),
    Department.findOne({ code: initialDepartment.code }),
  ])

  if (byName && byCode && byName._id.toString() !== byCode._id.toString()) {
    throw new Error('The CSE department name and code refer to different departments.')
  }

  const department = byName ?? byCode
  if (department) {
    if (department.name !== initialDepartment.name) {
      throw new Error('The CSE department code is already assigned to another department.')
    }
    if (!department.isActive) {
      throw new Error('The Computer Science and Engineering department must be active.')
    }
    return department
  }

  return Department.create(initialDepartment)
}

export async function createInitialAdmin({ email, password }) {
  if (await User.exists({ role: USER_ROLES.ADMIN })) {
    throw new Error('An administrator already exists; bootstrap can only run once.')
  }

  if (await User.exists({ email })) {
    throw new Error('An account already uses INITIAL_ADMIN_EMAIL.')
  }

  await findOrCreateInitialDepartment()
  const passwordHash = await bcrypt.hash(password, BCRYPT_SALT_ROUNDS)

  return User.create({
    firstName: 'System',
    lastName: 'Administrator',
    email,
    passwordHash,
    role: USER_ROLES.ADMIN,
    department: null,
  })
}
