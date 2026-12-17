export function serializeUser(user) {
  const department = user.department
  const populatedDepartment = department && department.name

  return {
    id: user._id.toString(),
    firstName: user.firstName,
    lastName: user.lastName,
    email: user.email,
    role: user.role,
    department: populatedDepartment
      ? {
          id: department._id.toString(),
          name: department.name,
          code: department.code,
        }
      : department?.toString() ?? null,
    isActive: user.isActive,
  }
}
