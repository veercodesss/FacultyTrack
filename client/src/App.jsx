import { BrowserRouter, Link } from 'react-router-dom'
import { Activity, GraduationCap, ShieldCheck } from 'lucide-react'
import AuthProvider from './context/auth-provider.jsx'
import { useAuth } from './context/use-auth.js'
import DashboardPage from './pages/dashboard-page.jsx'
import AppRoutes from './routes/AppRoutes.jsx'
import AppLayout from './layouts/AppLayout.jsx'
import { useApiStatus } from './hooks/use-api-status.js'
import AuthenticatedLayout from './layouts/AuthenticatedLayout.jsx'

function HomePage() {
  const { user, status, error: sessionError } = useAuth()
  const apiStatus = useApiStatus()

  const statusText = {
    checking: 'Checking API connection',
    online: 'API and database connected',
    degraded: 'API connected · database unavailable',
    offline: 'API unavailable',
  }[apiStatus]

  if (user) {
    return (
      <AuthenticatedLayout>
        <DashboardPage />
      </AuthenticatedLayout>
    )
  }

  return (
    <AppLayout>
      <div className="mx-auto flex max-w-6xl items-center justify-between">
        <Link to="/" className="flex items-center gap-3 text-slate-900 no-underline">
          <span className="grid size-10 place-items-center rounded-xl bg-indigo-600 text-white">
            <GraduationCap aria-hidden="true" size={23} />
          </span>
          <span className="text-lg font-bold tracking-tight">FacultyTrack</span>
        </Link>
        <div className="flex items-center gap-4">
          <div
            className="hidden items-center gap-2 rounded-full border border-slate-200 bg-white px-3 py-2 text-sm text-slate-600 shadow-sm sm:flex"
            role="status"
            aria-live="polite"
          >
            <Activity
              aria-hidden="true"
              size={16}
              className={{
                online: 'text-emerald-600',
                degraded: 'text-amber-600',
                checking: 'text-slate-400',
                offline: 'text-rose-600',
              }[apiStatus]}
            />
            {statusText}
          </div>
          {status === 'ready' && (
            <Link className="text-sm font-semibold text-indigo-700 hover:text-indigo-900" to="/login">
              Sign in
            </Link>
          )}
        </div>
      </div>

      <section className="mx-auto mt-20 max-w-6xl sm:mt-28">
        <p className="mb-4 text-sm font-semibold uppercase tracking-[0.18em] text-indigo-600">
          Faculty development &amp; MOOC management
        </p>
        <h1 className="max-w-3xl text-4xl font-semibold leading-tight tracking-tight text-slate-950 sm:text-6xl">
          A clearer path to faculty growth.
        </h1>
        <p className="mt-6 max-w-2xl text-lg leading-8 text-slate-600">
          FacultyTrack brings development programs, online courses, and
          certificates together in one institutional workspace.
        </p>
        {sessionError && (
          <p className="mt-5 text-sm text-rose-700" role="status">
            {sessionError}
          </p>
        )}
        <div className="mt-10 flex items-start gap-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:max-w-xl">
          <ShieldCheck aria-hidden="true" className="mt-0.5 shrink-0 text-indigo-600" size={21} />
          <div>
            <h2 className="font-semibold text-slate-900">A secure faculty workspace</h2>
            <p className="mt-1 text-sm leading-6 text-slate-600">
              Manage professional development, faculty achievements, and faculty and student MOOC certifications.
            </p>
          </div>
        </div>
      </section>
    </AppLayout>
  )
}

function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <AppRoutes homePage={<HomePage />} />
      </BrowserRouter>
    </AuthProvider>
  )
}

export default App
