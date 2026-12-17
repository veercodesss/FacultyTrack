import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import api from '../services/api.js'
import { useAuth } from '../context/use-auth.js'
import { formatUserName } from '../utils/user-name.js'

const platforms = [
  ['NPTEL', 'NPTEL'],
  ['SWAYAM', 'SWAYAM'],
  ['COURSERA', 'Coursera'],
  ['EDX', 'edX'],
  ['UDEMY', 'Udemy'],
  ['OTHER', 'Other'],
]

const semesters = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII']

function getErrorMessage(error) {
  return error.response?.data?.error?.message ?? 'The request could not be completed. Try again.'
}

function toDate(value) {
  return value ? new Date(value).toISOString().slice(0, 10) : ''
}

function emptyForm(type, user) {
  return {
    type,
    courseName: '',
    platform: 'NPTEL',
    otherPlatform: '',
    duration: '',
    proctored: false,
    completionDate: '',
    facultyId: '',
    studentDetails: {
      studentName: '',
      registerNumber: '',
      departmentId: user.department?.id ?? user.department?._id ?? '',
      semester: '',
      academicYear: '',
    },
  }
}

function MoocManager({ type }) {
  const { user } = useAuth()
  const isStudent = type === 'STUDENT'
  const title = isStudent ? 'Student MOOC certifications' : 'Faculty MOOC courses'
  const [records, setRecords] = useState([])
  const [faculty, setFaculty] = useState([])
  const [departments, setDepartments] = useState([])
  const [filters, setFilters] = useState({
    q: '', studentName: '', usn: '', semester: '', studentDepartmentId: '',
    platform: '', courseName: '', dateFrom: '', dateTo: '', facultyId: '', departmentId: '',
  })
  const [form, setForm] = useState(() => emptyForm(type, user))
  const [file, setFile] = useState(null)
  const [editingId, setEditingId] = useState('')
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [total, setTotal] = useState(0)
  const [page, setPage] = useState(1)

  async function loadRecords(nextFilters = filters, nextPage = page) {
    setLoading(true)
    setError('')
    try {
      const params = { type, page: nextPage, limit: 25 }
      for (const key of ['q', 'studentName', 'usn', 'semester', 'studentDepartmentId', 'platform', 'courseName', 'facultyId', 'departmentId']) {
        if (nextFilters[key]) params[key] = nextFilters[key]
      }
      if (nextFilters.dateFrom) params.dateFrom = nextFilters.dateFrom
      if (nextFilters.dateTo) params.dateTo = nextFilters.dateTo
      if (user.role !== 'ADMIN') delete params.departmentId
      const { data } = await api.get('/moocs', { params })
      setRecords(data.moocs)
      setTotal(data.total)
      setPage(data.page)
    } catch (loadError) {
      setError(getErrorMessage(loadError))
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    let active = true
    async function initialize() {
      try {
        const [recordResult, userResult, departmentResult] = await Promise.all([
          api.get('/moocs', { params: { type, page: 1, limit: 25 } }),
          user.role === 'FACULTY' ? Promise.resolve(null) : api.get('/users', { params: { role: 'FACULTY' } }),
          api.get('/departments/options'),
        ])
        if (!active) return
        setRecords(recordResult.data.moocs)
        setTotal(recordResult.data.total)
        if (userResult) setFaculty(userResult.data.users.filter((item) => item.isActive))
        setDepartments(departmentResult.data.departments)
      } catch (loadError) {
        if (active) setError(getErrorMessage(loadError))
      } finally {
        if (active) setLoading(false)
      }
    }
    initialize()
    return () => { active = false }
  }, [type, user.role])

  function resetForm() {
    setForm(emptyForm(type, user))
    setFile(null)
    setEditingId('')
  }

  function editRecord(record) {
    setForm({
      type: record.type,
      courseName: record.courseName,
      platform: record.platform,
      otherPlatform: record.otherPlatform ?? '',
      duration: String(record.duration),
      proctored: record.proctored,
      completionDate: toDate(record.completionDate),
      facultyId: '',
      studentDetails: isStudent
        ? {
          studentName: record.studentDetails.studentName,
          registerNumber: record.studentDetails.registerNumber,
          departmentId: record.studentDetails.department?.id
            ?? record.studentDetails.department?._id
            ?? record.studentDetails.department,
          semester: record.studentDetails.semester,
          academicYear: record.studentDetails.academicYear ?? '',
        }
        : emptyForm('STUDENT', user).studentDetails,
    })
    setEditingId(record._id)
    setFile(null)
    setError('')
    setNotice('')
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  async function submitForm(event) {
    event.preventDefault()
    setError('')
    setNotice('')
    setSaving(true)

    try {
      const body = new FormData()
      const fields = {
        type,
        courseName: form.courseName,
        platform: form.platform,
        otherPlatform: form.otherPlatform,
        duration: form.duration,
        proctored: String(form.proctored),
        completionDate: form.completionDate,
      }
      if (user.role === 'ADMIN' && !isStudent && !editingId) fields.facultyId = form.facultyId
      for (const [key, value] of Object.entries(fields)) {
        if (value !== '' && value !== undefined) body.append(key, value)
      }
      if (isStudent) body.append('studentDetails', JSON.stringify(form.studentDetails))
      if (file) body.append('certificate', file)

      if (editingId) {
        const { data } = await api.patch(`/moocs/${editingId}`, body)
        setNotice(data.warning ?? 'MOOC record updated.')
      } else {
        await api.post('/moocs', body)
        setNotice('MOOC record created.')
      }
      resetForm()
      await loadRecords()
    } catch (saveError) {
      setError(getErrorMessage(saveError))
    } finally {
      setSaving(false)
    }
  }

  async function deleteRecord(record) {
    const label = isStudent
      ? `${record.studentDetails.studentName} (${record.studentDetails.registerNumber})`
      : record.courseName
    if (!window.confirm(`Delete the MOOC record for "${label}"?`)) return
    setError('')
    setNotice('')
    try {
      const { data } = await api.delete(`/moocs/${record._id}`)
      setNotice(data.warning ?? 'MOOC record deleted.')
      await loadRecords()
    } catch (deleteError) {
      setError(getErrorMessage(deleteError))
    }
  }

  async function retrieveCertificate(record) {
    setError('')
    try {
      const { data } = await api.get(`/moocs/${record._id}/certificate`)
      const link = document.createElement('a')
      link.href = data.certificate.url
      link.target = '_blank'
      link.rel = 'noopener noreferrer'
      link.click()
    } catch (certificateError) {
      setError(getErrorMessage(certificateError))
    }
  }

  const canCreate = user.role === 'FACULTY' || (user.role === 'ADMIN' && !isStudent)
  const canManage = true

  return (
    <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:px-8">
      <header className="mb-6">
        <Link className="text-sm font-semibold text-indigo-700 hover:text-indigo-900" to="/">← Dashboard</Link>
        <div className="mt-3 flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-indigo-600">MOOC courses</p>
            <h1 className="mt-1 text-3xl font-semibold tracking-tight text-slate-950">{title}</h1>
            <p className="mt-2 text-sm text-slate-600">
              {user.role === 'FACULTY'
                ? isStudent ? 'Student records you submitted.' : 'Your completed online courses.'
                : user.role === 'HOD'
                  ? `Department records${user.department?.name ? ` · ${user.department.name}` : ''}.`
                  : 'Institution-wide records.'}
            </p>
          </div>
          <nav aria-label="MOOC sections" className="flex rounded-xl bg-slate-100 p-1">
            <Link className={`rounded-lg px-3 py-2 text-sm font-medium ${!isStudent ? 'bg-white text-indigo-700 shadow-sm' : 'text-slate-600'}`} to="/contributions/moocs/faculty">Faculty MOOC</Link>
            <Link className={`rounded-lg px-3 py-2 text-sm font-medium ${isStudent ? 'bg-white text-indigo-700 shadow-sm' : 'text-slate-600'}`} to="/contributions/moocs/students">Student MOOC</Link>
          </nav>
        </div>
      </header>

      {error && <p className="mb-4 rounded-xl bg-rose-50 px-4 py-3 text-sm text-rose-800" role="alert">{error}</p>}
      {notice && <p className="mb-4 rounded-xl bg-emerald-50 px-4 py-3 text-sm text-emerald-800" role="status">{notice}</p>}

      {(canCreate || Boolean(editingId)) && (
        <form className="mb-6 space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm" onSubmit={submitForm}>
          <h2 className="text-lg font-semibold text-slate-900">{editingId ? 'Edit MOOC record' : 'Add MOOC record'}</h2>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <TextField label="Course name" value={form.courseName} onChange={(value) => setForm({ ...form, courseName: value })} required />
            <label className="text-sm font-medium text-slate-700">
              Platform
              <select className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2" onChange={(event) => setForm({ ...form, platform: event.target.value })} value={form.platform}>
                {platforms.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
              </select>
            </label>
            <TextField label="Duration" type="number" min="0.1" step="any" value={form.duration} onChange={(value) => setForm({ ...form, duration: value })} required />
            <label className="text-sm font-medium text-slate-700">
              Proctored
              <select className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2" onChange={(event) => setForm({ ...form, proctored: event.target.value === 'true' })} value={String(form.proctored)}>
                <option value="false">Non-proctored</option>
                <option value="true">Proctored</option>
              </select>
            </label>
            <TextField label="Completion date" type="date" value={form.completionDate} onChange={(value) => setForm({ ...form, completionDate: value })} required />
            {form.platform === 'OTHER' && <TextField label="Platform name" value={form.otherPlatform} onChange={(value) => setForm({ ...form, otherPlatform: value })} required />}
            {user.role === 'ADMIN' && !isStudent && !editingId && (
              <FacultySelect faculty={faculty} value={form.facultyId} onChange={(value) => setForm({ ...form, facultyId: value })} />
            )}
          </div>

          {isStudent && (
            <fieldset className="rounded-xl border border-slate-200 p-4">
              <legend className="px-1 text-sm font-semibold text-slate-800">Student details</legend>
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                <TextField label="Student name" value={form.studentDetails.studentName} onChange={(value) => setForm({ ...form, studentDetails: { ...form.studentDetails, studentName: value } })} required />
                <TextField label="USN" value={form.studentDetails.registerNumber} onChange={(value) => setForm({ ...form, studentDetails: { ...form.studentDetails, registerNumber: value.toUpperCase() } })} required />
                <label className="text-sm font-medium text-slate-700">
                  Student department
                  <select className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2" onChange={(event) => setForm({ ...form, studentDetails: { ...form.studentDetails, departmentId: event.target.value } })} required value={form.studentDetails.departmentId}>
                    <option value="" disabled>Select department</option>
                    {departments.map((department) => <option key={department._id} value={department._id}>{department.name}</option>)}
                  </select>
                </label>
                <label className="text-sm font-medium text-slate-700">
                  Semester
                  <select className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2" onChange={(event) => setForm({ ...form, studentDetails: { ...form.studentDetails, semester: event.target.value } })} required value={form.studentDetails.semester}>
                    <option value="" disabled>Select semester</option>
                    {semesters.map((semester) => <option key={semester} value={semester}>{semester}</option>)}
                  </select>
                </label>
                <TextField label="Academic year (optional)" value={form.studentDetails.academicYear} onChange={(value) => setForm({ ...form, studentDetails: { ...form.studentDetails, academicYear: value } })} />
              </div>
            </fieldset>
          )}

          <label className="block text-sm font-medium text-slate-700">
            Certificate (PDF, max 10 MB; optional for student MOOC)
            <input accept="application/pdf,.pdf" className="mt-1.5 block w-full text-sm text-slate-600" onChange={(event) => setFile(event.target.files?.[0] ?? null)} type="file" />
          </label>
          <div className="flex flex-wrap gap-2">
            <button className="rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-60" disabled={saving} type="submit">
              {saving ? 'Saving…' : editingId ? 'Save changes' : 'Add MOOC record'}
            </button>
            {editingId && <button className="rounded-lg border border-slate-300 px-4 py-2.5 text-sm font-semibold text-slate-700" onClick={resetForm} type="button">Cancel edit</button>}
          </div>
        </form>
      )}

      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="text-lg font-semibold text-slate-900">MOOC records</h2>
            <p className="mt-1 text-sm text-slate-500">{total} record{total === 1 ? '' : 's'}</p>
          </div>
          <form className="grid w-full gap-3 sm:grid-cols-2 lg:w-auto lg:grid-cols-3" onSubmit={(event) => { event.preventDefault(); loadRecords(filters, 1) }}>
            {isStudent ? (
              <>
                <input aria-label="Search student name" className="rounded-lg border border-slate-300 px-3 py-2 text-sm" onChange={(event) => setFilters({ ...filters, studentName: event.target.value })} placeholder="Student name" value={filters.studentName} />
                <input aria-label="Search USN" className="rounded-lg border border-slate-300 px-3 py-2 text-sm uppercase" onChange={(event) => setFilters({ ...filters, usn: event.target.value })} placeholder="USN" value={filters.usn} />
                <input aria-label="Filter by course" className="rounded-lg border border-slate-300 px-3 py-2 text-sm" onChange={(event) => setFilters({ ...filters, courseName: event.target.value })} placeholder="Course name" value={filters.courseName} />
                <select aria-label="Semester filter" className="rounded-lg border border-slate-300 px-3 py-2 text-sm" onChange={(event) => setFilters({ ...filters, semester: event.target.value })} value={filters.semester}>
                  <option value="">All semesters</option>
                  {semesters.map((semester) => <option key={semester} value={semester}>{semester}</option>)}
                </select>
                <select aria-label="Student department filter" className="rounded-lg border border-slate-300 px-3 py-2 text-sm" onChange={(event) => setFilters({ ...filters, studentDepartmentId: event.target.value })} value={filters.studentDepartmentId}>
                  <option value="">All student departments</option>
                  {departments.map((department) => <option key={department._id} value={department._id}>{department.name}</option>)}
                </select>
              </>
            ) : (
              <input aria-label="Search course name" className="rounded-lg border border-slate-300 px-3 py-2 text-sm" onChange={(event) => setFilters({ ...filters, courseName: event.target.value })} placeholder="Course name" value={filters.courseName} />
            )}
            {user.role !== 'FACULTY' && (
              <select aria-label="Faculty filter" className="rounded-lg border border-slate-300 px-3 py-2 text-sm" onChange={(event) => setFilters({ ...filters, facultyId: event.target.value })} value={filters.facultyId}>
                <option value="">All faculty</option>
                {faculty.map((member) => <option key={member.id} value={member.id}>{formatUserName(member)}</option>)}
              </select>
            )}
            {user.role === 'ADMIN' && (
              <select aria-label="Faculty department filter" className="rounded-lg border border-slate-300 px-3 py-2 text-sm" onChange={(event) => setFilters({ ...filters, departmentId: event.target.value })} value={filters.departmentId}>
                <option value="">All faculty departments</option>
                {departments.map((department) => <option key={department._id} value={department._id}>{department.name}</option>)}
              </select>
            )}
            <select aria-label="Platform filter" className="rounded-lg border border-slate-300 px-3 py-2 text-sm" onChange={(event) => setFilters({ ...filters, platform: event.target.value })} value={filters.platform}>
              <option value="">All platforms</option>
              {platforms.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
            </select>
            <input aria-label="Completion date from" className="rounded-lg border border-slate-300 px-3 py-2 text-sm" onChange={(event) => setFilters({ ...filters, dateFrom: event.target.value })} type="date" value={filters.dateFrom} />
            <input aria-label="Completion date to" className="rounded-lg border border-slate-300 px-3 py-2 text-sm" onChange={(event) => setFilters({ ...filters, dateTo: event.target.value })} type="date" value={filters.dateTo} />
            <button className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white" type="submit">Filter</button>
          </form>
        </div>

        {loading ? <p className="py-8 text-center text-sm text-slate-500">Loading MOOC records…</p> : records.length === 0 ? (
          <p className="py-8 text-center text-sm text-slate-500">No records match these filters.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[840px] border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-xs uppercase tracking-wide text-slate-500">
                  <th className="px-3 py-3">{isStudent ? 'Student / USN' : 'Course'}</th>
                  <th className="px-3 py-3">Platform</th>
                  {isStudent && <th className="px-3 py-3">Semester / department</th>}
                  <th className="px-3 py-3">Duration</th>
                  <th className="px-3 py-3">Proctored</th>
                  <th className="px-3 py-3">Completed</th>
                  {user.role !== 'FACULTY' && <th className="px-3 py-3">Faculty</th>}
                  <th className="px-3 py-3">Actions</th>
                </tr>
              </thead>
              <tbody>
                {records.map((record) => (
                  <tr className="border-b border-slate-100 last:border-0" key={record._id}>
                    <td className="px-3 py-3">
                      <p className="font-medium text-slate-900">{isStudent ? record.studentDetails.studentName : record.courseName}</p>
                      <p className="text-xs text-slate-500">{isStudent ? record.studentDetails.registerNumber : record.courseName}</p>
                    </td>
                    <td className="px-3 py-3 text-slate-600">{record.otherPlatform || platforms.find(([value]) => value === record.platform)?.[1] || record.platform}</td>
                    {isStudent && (
                      <td className="px-3 py-3 text-slate-600">
                        {record.studentDetails.semester} · {record.studentDetails.department?.name ?? 'Department'}
                      </td>
                    )}
                    <td className="px-3 py-3 text-slate-600">{record.duration}</td>
                    <td className="px-3 py-3 text-slate-600">{record.proctored ? 'Yes' : 'No'}</td>
                    <td className="px-3 py-3 text-slate-600">{new Date(record.completionDate).toLocaleDateString()}</td>
                    {user.role !== 'FACULTY' && <td className="px-3 py-3 text-slate-600">{formatUserName(record.faculty)}</td>}
                    <td className="px-3 py-3">
                      <div className="flex flex-wrap gap-3">
                        {record.certificate?.available && <button className="font-semibold text-indigo-700 hover:text-indigo-900" onClick={() => retrieveCertificate(record)} type="button">PDF</button>}
                        {canManage && <button className="font-semibold text-slate-700 hover:text-indigo-700" onClick={() => editRecord(record)} type="button">Edit</button>}
                        {canManage && <button className="font-semibold text-rose-700 hover:text-rose-900" onClick={() => deleteRecord(record)} type="button">Delete</button>}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {!loading && total > 25 && (
          <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-4">
            <button className="rounded-lg border border-slate-300 px-3 py-2 text-sm font-medium disabled:opacity-40" disabled={page <= 1} onClick={() => loadRecords(filters, page - 1)} type="button">Previous</button>
            <span className="text-sm text-slate-600">Page {page} of {Math.ceil(total / 25)}</span>
            <button className="rounded-lg border border-slate-300 px-3 py-2 text-sm font-medium disabled:opacity-40" disabled={page >= Math.ceil(total / 25)} onClick={() => loadRecords(filters, page + 1)} type="button">Next</button>
          </div>
        )}
      </section>
    </main>
  )
}

function TextField({ label, type = 'text', value, onChange, required, min, step }) {
  return (
    <label className="text-sm font-medium text-slate-700">
      {label}
      <input className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2" min={min} onChange={(event) => onChange(event.target.value)} required={required} step={step} type={type} value={value} />
    </label>
  )
}

function FacultySelect({ faculty, value, onChange }) {
  return (
    <label className="text-sm font-medium text-slate-700">
      Faculty member
      <select className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2" onChange={(event) => onChange(event.target.value)} required value={value}>
        <option value="" disabled>Select faculty</option>
        {faculty.map((member) => <option key={member.id} value={member.id}>{formatUserName(member)} · {member.email}</option>)}
      </select>
    </label>
  )
}

export default MoocManager
