import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import api from '../services/api.js'
import { useAuth } from '../context/use-auth.js'
import { formatUserName } from '../utils/user-name.js'

const reportLinks = {
  FDP: '/contributions/fdps',
  ACHIEVEMENT: '/contributions/achievements',
  FACULTY_MOOC: '/contributions/moocs/faculty',
  STUDENT_MOOC: '/contributions/moocs/students',
}

const metricLabels = {
  departments: 'Departments',
  faculty: 'Faculty',
  hods: 'HODs',
  fdps: 'FDP records',
  achievements: 'Achievements',
  facultyMoocs: 'Faculty MOOC',
  studentMoocs: 'Student MOOC',
}

function DashboardOverview() {
  const { user } = useAuth()
  const [dashboard, setDashboard] = useState(null)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let active = true
    api.get('/dashboard')
      .then(({ data }) => {
        if (active) setDashboard(data)
      })
      .catch((loadError) => {
        if (active) {
          setError(loadError.response?.data?.error?.message ?? 'Dashboard data could not be loaded.')
        }
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => { active = false }
  }, [])

  const visibleMetrics = user.role === 'FACULTY'
    ? ['fdps', 'achievements', 'facultyMoocs', 'studentMoocs']
    : user.role === 'HOD'
      ? ['faculty', 'fdps', 'achievements', 'facultyMoocs', 'studentMoocs']
      : ['departments', 'faculty', 'hods', 'fdps', 'achievements', 'facultyMoocs', 'studentMoocs']

  return (
    <section className="mb-8">
      <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-sm font-semibold uppercase tracking-[0.16em] text-indigo-600">Overview</p>
          <h2 className="mt-1 text-2xl font-semibold tracking-tight text-slate-950">
            {user.role === 'ADMIN' ? 'Institution dashboard' : user.role === 'HOD' ? 'Department dashboard' : 'My contributions'}
          </h2>
        </div>
        <div className="flex flex-wrap gap-2">
          <QuickLink to="/contributions/fdps">{user.role === 'FACULTY' ? 'Add FDP' : 'Manage FDPs'}</QuickLink>
          <QuickLink to="/contributions/achievements">{user.role === 'FACULTY' ? 'Add achievement' : 'Manage achievements'}</QuickLink>
          <QuickLink to="/contributions/moocs/faculty">{user.role === 'FACULTY' ? 'Add faculty MOOC' : 'Manage faculty MOOC'}</QuickLink>
          {user.role === 'FACULTY' && <QuickLink to="/contributions/moocs/students">Add student MOOC</QuickLink>}
        </div>
      </div>

      {error && <p className="mb-4 rounded-lg bg-rose-50 px-4 py-3 text-sm text-rose-800" role="alert">{error}</p>}
      {loading ? (
        <p className="rounded-xl border border-slate-200 bg-white p-5 text-sm text-slate-500">Loading dashboard data…</p>
      ) : dashboard && (
        <>
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            {visibleMetrics.map((key) => (
              <article className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm" key={key}>
                <p className="text-sm text-slate-600">{metricLabels[key]}</p>
                <p className="mt-1 text-2xl font-bold text-slate-950">{dashboard.counts[key]}</p>
              </article>
            ))}
          </div>

          {(user.role === 'HOD' || user.role === 'ADMIN') && (
            <section className="mt-5 rounded-xl border border-slate-200 bg-white p-5">
              <h3 className="font-semibold text-slate-900">Achievement categories</h3>
              <div className="mt-3 flex flex-wrap gap-2">
                {dashboard.achievementCategoryCounts.map((item) => (
                  <span className="rounded-full bg-violet-50 px-3 py-1.5 text-sm text-violet-900" key={item._id}>
                    {item._id.replaceAll('_', ' ')} · {item.count}
                  </span>
                ))}
                {dashboard.achievementCategoryCounts.length === 0 && <p className="text-sm text-slate-500">No achievement records yet.</p>}
              </div>
            </section>
          )}

          {user.role === 'ADMIN' && (
            <section className="mt-5 rounded-xl border border-slate-200 bg-white p-5">
              <h3 className="font-semibold text-slate-900">Department contribution statistics</h3>
              {dashboard.departmentStats.length === 0 ? (
                <p className="mt-3 text-sm text-slate-500">No active departments yet.</p>
              ) : (
                <div className="mt-3 overflow-x-auto">
                  <table className="w-full min-w-[700px] text-left text-sm">
                    <thead>
                      <tr className="border-b border-slate-200 text-xs uppercase text-slate-500">
                        <th className="px-3 py-2">Department</th>
                        <th className="px-3 py-2">Faculty / HOD</th>
                        <th className="px-3 py-2">FDP</th>
                        <th className="px-3 py-2">Achievements</th>
                        <th className="px-3 py-2">Faculty / Student MOOC</th>
                      </tr>
                    </thead>
                    <tbody>
                      {dashboard.departmentStats.map((item) => (
                        <tr className="border-b border-slate-100 last:border-0" key={item.department._id}>
                          <td className="px-3 py-3 font-medium text-slate-900">{item.department.name}</td>
                          <td className="px-3 py-3 text-slate-600">{item.faculty} / {item.hods}</td>
                          <td className="px-3 py-3 text-slate-600">{item.fdps}</td>
                          <td className="px-3 py-3 text-slate-600">{item.achievements}</td>
                          <td className="px-3 py-3 text-slate-600">{item.facultyMoocs} / {item.studentMoocs}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          )}

          <section className="mt-5 rounded-xl border border-slate-200 bg-white p-5">
            <div className="flex items-center justify-between gap-3">
              <h3 className="font-semibold text-slate-900">Recent contributions</h3>
              <Link className="text-sm font-semibold text-indigo-700 hover:text-indigo-900" to="/reports">Open reports</Link>
            </div>
            {dashboard.recentContributions.length === 0 ? (
              <p className="mt-3 text-sm text-slate-500">No contributions have been recorded yet.</p>
            ) : (
              <ul className="mt-3 divide-y divide-slate-100">
                {dashboard.recentContributions.map((record) => (
                  <li className="flex flex-wrap items-center justify-between gap-3 py-3" key={`${record.type}-${record.id}`}>
                    <div className="min-w-0">
                      <p className="truncate font-medium text-slate-900">{record.title}</p>
                      <p className="text-xs text-slate-500">
                        {record.type.replaceAll('_', ' ')}
                        {user.role !== 'FACULTY' ? ` · ${formatUserName(record.faculty)}` : ''}
                        {record.department?.name ? ` · ${record.department.name}` : ''}
                      </p>
                    </div>
                    <div className="flex items-center gap-3 text-sm">
                      <span className="text-slate-500">{new Date(record.date).toLocaleDateString()}</span>
                      <Link className="font-semibold text-indigo-700 hover:text-indigo-900" to={reportLinks[record.type] ?? '/reports'}>View</Link>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </>
      )}
    </section>
  )
}

function QuickLink({ to, children }) {
  return <Link className="rounded-lg bg-indigo-600 px-3 py-2 text-sm font-semibold text-white no-underline hover:bg-indigo-700" to={to}>{children}</Link>
}

export default DashboardOverview
