export const USER_ROLES = Object.freeze({
  FACULTY: 'FACULTY',
  HOD: 'HOD',
  ADMIN: 'ADMIN',
})

export const USER_ROLE_VALUES = Object.freeze(Object.values(USER_ROLES))

export const MANAGED_USER_ROLES = Object.freeze([
  USER_ROLES.FACULTY,
  USER_ROLES.HOD,
])
