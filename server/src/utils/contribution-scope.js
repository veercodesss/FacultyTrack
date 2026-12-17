import { USER_ROLES } from '../constants/roles.js'
import { ApiError } from './api-error.js'

export function getContributionScope(user, filters = {}) {
  const scope = {}

  if (user.role === USER_ROLES.FACULTY) {
    scope.faculty = user._id
  } else if (user.role === USER_ROLES.HOD) {
    if (!user.department) {
      throw new ApiError(403, 'DEPARTMENT_NOT_ASSIGNED', 'Your account is not assigned to a department.')
    }
    scope.department = user.department._id ?? user.department
    if (filters.facultyId) scope.faculty = filters.facultyId
  } else if (user.role === USER_ROLES.ADMIN) {
    if (filters.departmentId) scope.department = filters.departmentId
    if (filters.facultyId) scope.faculty = filters.facultyId
  }

  return scope
}
