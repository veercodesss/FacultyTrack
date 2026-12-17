import { USER_ROLES } from '../constants/roles.js'
import User from '../models/user.js'
import { ApiError } from '../utils/api-error.js'

export async function resolveContributionOwner(user, input) {
  if (user.role !== USER_ROLES.ADMIN) {
    if (!user.department) {
      throw new ApiError(403, 'DEPARTMENT_NOT_ASSIGNED', 'Your account is not assigned to a department.')
    }
    return {
      faculty: user._id,
      department: user.department._id ?? user.department,
    }
  }

  if (!input.facultyId) {
    throw new ApiError(400, 'FACULTY_REQUIRED', 'Select a faculty member for this contribution.')
  }

  const faculty = await User.findOne({
    _id: input.facultyId,
    role: USER_ROLES.FACULTY,
    isActive: true,
    accountStatus: 'ACTIVE',
  })
  if (!faculty?.department) {
    throw new ApiError(400, 'INVALID_FACULTY', 'Select an active faculty account assigned to a department.')
  }
  return {
    faculty: faculty._id,
    department: faculty.department._id ?? faculty.department,
  }
}
