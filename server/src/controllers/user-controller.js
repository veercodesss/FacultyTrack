import { USER_ROLES } from '../constants/roles.js'
import User from '../models/user.js'
import {
  createManagedUser,
  deactivateManagedUser,
  updateManagedUser,
} from '../services/user-service.js'
import { ApiError } from '../utils/api-error.js'
import { serializeUser } from '../utils/serialize-user.js'

export async function listUsers(req, res) {
  const filter = {}

  if (req.user.role === USER_ROLES.HOD) {
    if (!req.user.department) {
      throw new ApiError(403, 'DEPARTMENT_NOT_ASSIGNED', 'Your account is not assigned to a department.')
    }
    filter.role = USER_ROLES.FACULTY
    filter.isActive = true
    filter.department = req.user.department?._id ?? req.user.department
  } else {
    if (req.validatedQuery.role) filter.role = req.validatedQuery.role
    if (req.validatedQuery.departmentId) filter.department = req.validatedQuery.departmentId
  }

  const users = await User.find(filter)
    .populate('department', 'name code')
    .sort({ lastName: 1, firstName: 1 })
    .limit(200)

  res.status(200).json({ users: users.map(serializeUser) })
}

export async function createUser(req, res) {
  const user = await createManagedUser(req.validatedBody)
  res.status(201).json({ user: serializeUser(user) })
}

export async function updateUser(req, res) {
  const user = await updateManagedUser(
    req.validatedParams.userId,
    req.validatedBody,
    req.user._id.toString(),
  )
  await user.populate('department', 'name code')
  res.status(200).json({ user: serializeUser(user) })
}

export async function deactivateUser(req, res) {
  const user = await deactivateManagedUser(req.validatedParams.userId, req.user._id.toString())
  res.status(200).json({ user: serializeUser(user) })
}
