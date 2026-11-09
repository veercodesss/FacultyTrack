import { useEffect, useState } from 'react'
import { BrowserRouter, Route, Routes } from 'react-router-dom'
import { Activity, GraduationCap, ShieldCheck } from 'lucide-react'
import api from './services/api.js'

function HomePage() {
  const [apiStatus, setApiStatus] = useState('checking')

  useEffect(() => {
    let active = true

    api.get('/health')
      .then(() => {
        if (active) setApiStatus('online')
      })
      .catch(() => {
        if (active) setApiStatus('offline')
      })

    return () => {
      active = false
    }
  }, [])

  const statusText = {
    checking: 'Checking API connection',
    online: 'API connected',
    offline: 'API unavailable',
  }[apiStatus]

  return (
    <main className="min-h-screen px-5 py-8 sm:px-8">
      <div className="mx-auto flex max-w-6xl items-center justify-between">
        <a href="/" className="flex items-center gap-3 text-slate-900 no-underline">
          <span className="grid size-10 place-items-center rounded-xl bg-indigo-600 text-white">
            <GraduationCap aria-hidden="true" size={23} />
          </span>
          <span className="text-lg font-bold tracking-tight">FacultyTrack</span>
        </a>
        <div
          className="flex items-center gap-2 rounded-full border border-slate-200 bg-white px-3 py-2 text-sm text-slate-600 shadow-sm"
          role="status"
          aria-live="polite"
        >
          <Activity
            aria-hidden="true"
            size={16}
            className={apiStatus === 'online' ? 'text-emerald-600' : 'text-slate-400'}
          />
          {statusText}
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
        <div className="mt-10 flex items-start gap-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:max-w-xl">
          <ShieldCheck aria-hidden="true" className="mt-0.5 shrink-0 text-indigo-600" size={21} />
          <div>
            <h2 className="font-semibold text-slate-900">M0 infrastructure ready</h2>
            <p className="mt-1 text-sm leading-6 text-slate-600">
              The application shell and API health check are in place. Faculty
              workflows will be added in later milestones.
            </p>
          </div>
        </div>
      </section>
    </main>
  )
}

function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<HomePage />} />
      </Routes>
    </BrowserRouter>
  )
}

export default App
