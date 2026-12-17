import { useEffect, useState } from 'react'
import api from '../services/api.js'
import { useAuth } from '../context/use-auth.js'
import { formatUserName } from '../utils/user-name.js'

const reportTypes = [
  ['FDP', 'FDP report'],
  ['ACHIEVEMENT', 'Faculty achievements report'],
  ['FACULTY_MOOC', 'Faculty MOOC report'],
  ['STUDENT_MOOC', 'Student MOOC report'],
  ['COMBINED', 'Combined contributions report'],
]

function getErrorMessage(error) {
  return error.response?.data?.error?.message ?? 'The report could not be loaded.'
}

function reportTitle(record) {
  if (record.recordType === 'FDP') return record.title
  if (record.recordType === 'ACHIEVEMENT') return record.achievementTitle
  if (record.type === 'STUDENT') return `${record.studentDetails?.studentName ?? 'Student'} · ${record.courseName}`
  return record.courseName
}

function reportDate(record) {
  return record.completionDate ?? record.achievementDate ?? record.startDate
}

function ReportsPage() {
  const { user } = useAuth()
  const [reportType, setReportType] = useState('COMBINED')
  const [filters, setFilters] = useState({
    q: '', facultyId: '', departmentId: '', dateFrom: '', dateTo: '',
    category: '', programmeType: '', platform: '', courseName: '',
    studentName: '', usn: '', semester: '', studentDepartmentId: '',
  })
  const [faculty, setFaculty] = useState([])
  const [departments, setDepartments] = useState([])
  const [report, setReport] = useState(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [page, setPage] = useState(1)

  useEffect(() => {
    let active = true
    async function loadOptions() {
      try {
        const [userResult, departmentResult] = await Promise.all([
          user.role === 'FACULTY' ? Promise.resolve(null) : api.get('/users', { params: { role: 'FACULTY' } }),
          api.get('/departments/options'),
        ])
        if (!active) return
        if (userResult) setFaculty(userResult.data.users.filter((item) => item.isActive))
        setDepartments(departmentResult.data.departments)
      } catch (loadError) {
        if (active) setError(getErrorMessage(loadError))
      }
    }
    loadOptions()
    return () => { active = false }
  }, [user.role])

  async function loadReport(nextPage = 1) {
    setError('')
    setLoading(true)
    const params = {
      type: reportType,
      page: nextPage,
      limit: 50,
    }
    for (const [key, value] of Object.entries(filters)) {
      if (value) params[key] = value
    }
    if (user.role !== 'ADMIN') delete params.departmentId
    try {
      const { data } = await api.get('/reports', { params })
      setReport(data)
      setPage(data.page)
    } catch (loadError) {
      setError(getErrorMessage(loadError))
    } finally {
      setLoading(false)
    }
  }

  const canFilterFaculty = user.role !== 'FACULTY'

  return (
    <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:px-8">
      <header className="mb-6">
        <p className="text-xs font-semibold uppercase tracking-[0.16em] text-indigo-600">Reporting</p>
        <h1 className="mt-1 text-3xl font-semibold tracking-tight text-slate-950">Contribution reports</h1>
        <p className="mt-2 text-sm text-slate-600">
          Reports respect your {user.role === 'FACULTY' ? 'own-record' : user.role === 'HOD' ? 'department' : 'institution-wide'} access.
        </p>
      </header>

      <section className="mb-6 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <form className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3" onSubmit={(event) => { event.preventDefault(); loadReport(1) }}>
          <label className="text-sm font-medium text-slate-700">
            Report type
            <select className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2" onChange={(event) => setReportType(event.target.value)} value={reportType}>
              {reportTypes.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
            </select>
          </label>
          <TextField label="Search" value={filters.q} onChange={(value) => setFilters({ ...filters, q: value })} />
          {canFilterFaculty && (
            <SelectField label="Faculty" value={filters.facultyId} onChange={(value) => setFilters({ ...filters, facultyId: value })}>
              <option value="">All faculty</option>
              {faculty.map((member) => <option key={member.id} value={member.id}>{formatUserName(member)}</option>)}
            </SelectField>
          )}
          {user.role === 'ADMIN' && (
            <SelectField label="Faculty department" value={filters.departmentId} onChange={(value) => setFilters({ ...filters, departmentId: value })}>
              <option value="">All departments</option>
              {departments.map((department) => <option key={department._id} value={department._id}>{department.name}</option>)}
            </SelectField>
          )}
          {(reportType === 'STUDENT_MOOC' || reportType === 'COMBINED') && (
            <>
              <TextField label="Student name" value={filters.studentName} onChange={(value) => setFilters({ ...filters, studentName: value })} />
              <TextField label="USN" value={filters.usn} onChange={(value) => setFilters({ ...filters, usn: value })} />
              <SelectField label="Student semester" value={filters.semester} onChange={(value) => setFilters({ ...filters, semester: value })}>
                <option value="">All semesters</option>
                {['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII'].map((semester) => <option key={semester}>{semester}</option>)}
              </SelectField>
              <SelectField label="Student department" value={filters.studentDepartmentId} onChange={(value) => setFilters({ ...filters, studentDepartmentId: value })}>
                <option value="">All student departments</option>
                {departments.map((department) => <option key={department._id} value={department._id}>{department.name}</option>)}
              </SelectField>
            </>
          )}
          {(reportType === 'FDP' || reportType === 'COMBINED') && (
            <SelectField label="FDP programme type" value={filters.programmeType} onChange={(value) => setFilters({ ...filters, programmeType: value })}>
              <option value="">All programme types</option>
              {[
                ['WORKSHOP', 'Workshop'],
                ['SEMINAR', 'Seminar'],
                ['CONFERENCE', 'Conference'],
                ['TRAINING_PROGRAMME', 'Training Programme'],
                ['FACULTY_DEVELOPMENT_PROGRAMME', 'Faculty Development Programme'],
                ['OTHER', 'Other'],
              ].map(([value, label]) => <option key={value} value={value}>{label}</option>)}
            </SelectField>
          )}
          {(reportType === 'ACHIEVEMENT' || reportType === 'COMBINED') && (
            <SelectField label="Achievement category" value={filters.category} onChange={(value) => setFilters({ ...filters, category: value })}>
              <option value="">All categories</option>
              {[
                ['RESOURCE_PERSON', 'Resource Person'],
                ['REVIEWER', 'Reviewer'],
                ['BOS', 'Board of Studies'],
                ['BOE', 'Board of Examiners'],
                ['AWARDS_AND_RECOGNITION', 'Awards and Recognition'],
                ['PUBLICATIONS', 'Publications'],
                ['PATENTS', 'Patents'],
                ['FDP_RESOURCE_CONTRIBUTIONS', 'FDP Resource Contributions'],
                ['OTHER_ACHIEVEMENTS', 'Other Achievements'],
              ].map(([value, label]) => <option key={value} value={value}>{label}</option>)}
            </SelectField>
          )}
          {(reportType.includes('MOOC') || reportType === 'COMBINED') && (
            <>
              <SelectField label="MOOC platform" value={filters.platform} onChange={(value) => setFilters({ ...filters, platform: value })}>
                <option value="">All platforms</option>
                {[
                  ['NPTEL', 'NPTEL'],
                  ['SWAYAM', 'SWAYAM'],
                  ['COURSERA', 'Coursera'],
                  ['EDX', 'edX'],
                  ['UDEMY', 'Udemy'],
                  ['OTHER', 'Other'],
                ].map(([value, label]) => <option key={value} value={value}>{label}</option>)}
              </SelectField>
              <TextField label="Course name" value={filters.courseName} onChange={(value) => setFilters({ ...filters, courseName: value })} />
            </>
          )}
          <TextField label="Date from" type="date" value={filters.dateFrom} onChange={(value) => setFilters({ ...filters, dateFrom: value })} />
          <TextField label="Date to" type="date" value={filters.dateTo} onChange={(value) => setFilters({ ...filters, dateTo: value })} />
          <button className="self-end rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-60" disabled={loading} type="submit">
            {loading ? 'Generating…' : 'Generate report'}
          </button>
        </form>
      </section>

      {error && <p className="mb-4 rounded-lg bg-rose-50 px-4 py-3 text-sm text-rose-800" role="alert">{error}</p>}

      {report && (
        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="mb-4 flex flex-wrap items-end justify-between gap-2">
            <div>
              <h2 className="text-lg font-semibold text-slate-900">{reportTypes.find(([value]) => value === report.reportType)?.[1]}</h2>
              <p className="mt-1 text-sm text-slate-500">{report.total} matching records · generated {new Date(report.generatedAt).toLocaleString()}</p>
            </div>
          </div>
          {report.records.length === 0 ? (
            <p className="py-8 text-center text-sm text-slate-500">No records match the selected report filters.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[760px] text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200 text-xs uppercase text-slate-500">
                    {report.reportType === 'COMBINED' && <th className="px-3 py-3">Module</th>}
                    <th className="px-3 py-3">Record</th>
                    <th className="px-3 py-3">Category / platform</th>
                    <th className="px-3 py-3">Faculty</th>
                    <th className="px-3 py-3">Department</th>
                    <th className="px-3 py-3">Date</th>
                  </tr>
                </thead>
                <tbody>
                  {report.records.map((record) => (
                    <tr className="border-b border-slate-100 last:border-0" key={`${record.recordType}-${record._id}`}>
                      {report.reportType === 'COMBINED' && <td className="px-3 py-3 text-slate-600">{record.recordType.replaceAll('_', ' ')}</td>}
                      <td className="px-3 py-3 font-medium text-slate-900">{reportTitle(record)}</td>
                      <td className="px-3 py-3 text-slate-600">{record.category ?? record.programmeType ?? record.platform}</td>
                      <td className="px-3 py-3 text-slate-600">{formatUserName(record.faculty)}</td>
                      <td className="px-3 py-3 text-slate-600">{record.department?.name ?? ''}</td>
                      <td className="px-3 py-3 text-slate-600">{reportDate(record) ? new Date(reportDate(record)).toLocaleDateString() : ''}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          {report.total > report.limit && (
            <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-4">
              <button className="rounded-lg border border-slate-300 px-3 py-2 text-sm font-medium disabled:opacity-40" disabled={page <= 1 || loading} onClick={() => loadReport(page - 1)} type="button">Previous</button>
              <span className="text-sm text-slate-600">Page {page} of {Math.ceil(report.total / report.limit)}</span>
              <button className="rounded-lg border border-slate-300 px-3 py-2 text-sm font-medium disabled:opacity-40" disabled={page >= Math.ceil(report.total / report.limit) || loading} onClick={() => loadReport(page + 1)} type="button">Next</button>
            </div>
          )}
        </section>
      )}
    </main>
  )
}

function TextField({ label, type = 'text', value, onChange }) {
  return (
    <label className="text-sm font-medium text-slate-700">
      {label}
      <input className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2" onChange={(event) => onChange(event.target.value)} type={type} value={value} />
    </label>
  )
}

function SelectField({ label, value, onChange, children }) {
  return (
    <label className="text-sm font-medium text-slate-700">
      {label}
      <select className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2" onChange={(event) => onChange(event.target.value)} value={value}>{children}</select>
    </label>
  )
}

export default ReportsPage
