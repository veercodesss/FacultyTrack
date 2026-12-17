import { useState } from 'react'
import { GraduationCap, Activity } from 'lucide-react'
import { Link, NavLink } from 'react-router-dom'
import { useAuth } from '../context/use-auth.js'
import { useApiStatus } from '../hooks/use-api-status.js'
import { formatUserName } from '../utils/user-name.js'

const navigation = [
  { to: '/', label: 'Dashboard', end: true },
  { to: '/contributions/fdps', label: 'FDP' },
  { to: '/contributions/achievements', label: 'Achievements' },
  { to: '/contributions/moocs/faculty', label: 'Faculty MOOC' },
  { to: '/contributions/moocs/students', label: 'Student MOOC' },
  { to: '/reports', label: 'Reports' },
]

function AuthenticatedLayout({ children }) {
  const { user, logout } = useAuth()
  const apiStatus = useApiStatus()
  const [logoutError, setLogoutError] = useState('')

  async function handleLogout() {
    setLogoutError('')
    try {
      await logout()
    } catch {
      setLogoutError('Sign out could not reach the server. Please try again.')
    }
  }

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-[1600px] flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <Link className="flex items-center gap-2 text-slate-900 no-underline" to="/">
            <span className="grid size-9 place-items-center rounded-xl bg-indigo-600 text-white">
              <GraduationCap aria-hidden="true" size={21} />
            </span>
            <span className="font-bold tracking-tight">FacultyTrack</span>
          </Link>
          <div className="flex items-center gap-3">
            <span className="hidden items-center gap-2 text-xs text-slate-500 sm:flex">
              <Activity aria-hidden="true" size={14} className={apiStatus === 'online' ? 'text-emerald-600' : 'text-amber-600'} />
              {apiStatus === 'online' ? 'API connected' : apiStatus === 'degraded' ? 'Database unavailable' : apiStatus === 'checking' ? 'Checking API' : 'API unavailable'}
            </span>
            <span className="text-right text-sm">
              <span className="block font-semibold text-slate-800">{formatUserName(user)}</span>
              <span className="text-xs text-slate-500">{user.role}{user.department?.name ? ` · ${user.department.name}` : ''}</span>
            </span>
            <button className="rounded-lg border border-slate-300 px-3 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50" onClick={handleLogout} type="button">Sign out</button>
          </div>
        </div>
        {logoutError && <p className="mx-auto max-w-[1600px] px-4 pb-2 text-right text-xs text-rose-700 sm:px-6" role="alert">{logoutError}</p>}
      </header>
      <div className="mx-auto max-w-[1600px] lg:grid lg:grid-cols-[220px_minmax(0,1fr)]">
        <aside className="border-b border-slate-200 bg-white px-3 py-3 lg:min-h-[calc(100vh-61px)] lg:border-b-0 lg:border-r lg:px-4 lg:py-6">
          <nav aria-label="Main navigation" className="flex gap-2 overflow-x-auto lg:flex-col">
            {navigation.map((item) => (
              <NavLink
                className={({ isActive }) => `whitespace-nowrap rounded-lg px-3 py-2 text-sm font-medium no-underline transition ${isActive ? 'bg-indigo-50 text-indigo-800' : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'}`}
                end={item.end}
                key={item.to}
                to={item.to}
              >
                {item.label}
              </NavLink>
            ))}
          </nav>
        </aside>
        <div className="min-w-0">{children}</div>
      </div>
    </div>
  )
}

export default AuthenticatedLayout
