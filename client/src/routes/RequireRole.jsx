import { Navigate } from 'react-router-dom'
import { useAuth } from '../context/use-auth.js'

function RequireRole({ allowedRoles, children }) {
  const { user, status } = useAuth()

  if (status === 'loading') {
    return <p className="px-5 py-8 text-sm text-slate-600">Loading workspace…</p>
  }

  if (!user) {
    return <Navigate to="/login" replace />
  }

  if (!allowedRoles.includes(user.role)) {
    return <Navigate to="/" replace />
  }

  return children
}

export default RequireRole
