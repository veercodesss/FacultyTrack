export function formatUserName(user) {
  if (!user) return ''
  return [user.firstName, user.lastName].filter(Boolean).join(' ')
}
