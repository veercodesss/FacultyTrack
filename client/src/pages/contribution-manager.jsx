import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import api from '../services/api.js'
import { useAuth } from '../context/use-auth.js'
import { formatUserName } from '../utils/user-name.js'

const achievementCategories = [
  { value: 'RESOURCE_PERSON', label: 'Resource Person', fields: [['topic', 'Topic'], ['role', 'Role'], ['duration', 'Duration (days)', 'number']] },
  { value: 'REVIEWER', label: 'Reviewer', fields: [['journalConferenceName', 'Journal / conference name'], ['reviewingRole', 'Reviewing role']] },
  { value: 'BOS', label: 'Board of Studies (BOS)', fields: [['departmentBoard', 'Department / board'], ['membershipRole', 'Membership role'], ['tenure', 'Tenure']] },
  { value: 'BOE', label: 'Board of Examiners (BOE)', fields: [['examinationBoardDetails', 'Examination / board details'], ['role', 'Role'], ['tenure', 'Tenure']] },
  { value: 'AWARDS_AND_RECOGNITION', label: 'Awards and Recognition', fields: [['awardCategory', 'Award category']] },
  { value: 'PUBLICATIONS', label: 'Publications', fields: [['publicationType', 'Publication type'], ['journalConference', 'Journal / conference'], ['publisher', 'Publisher'], ['doiOrUrl', 'DOI or URL'], ['authorRole', 'Author role']] },
  { value: 'PATENTS', label: 'Patents', fields: [['applicationNumber', 'Patent / application number'], ['inventors', 'Inventors'], ['status', 'Status'], ['grantDate', 'Grant date', 'date']] },
  { value: 'FDP_RESOURCE_CONTRIBUTIONS', label: 'FDP Resource Contributions', fields: [['contributionType', 'Contribution type'], ['topic', 'Topic'], ['duration', 'Duration (days)', 'number']] },
  { value: 'OTHER_ACHIEVEMENTS', label: 'Other Achievements', fields: [['achievementCategory', 'Category / description']] },
]

const achievementFieldLabels = {
  RESOURCE_PERSON: { title: 'Programme title', organization: 'Organization / institution', date: 'Programme date' },
  REVIEWER: { title: 'Review activity', organization: 'Publisher / organization', date: 'Review date' },
  BOS: { title: 'Board of Studies membership', organization: 'Institution', date: 'Appointment date' },
  BOE: { title: 'Board of Examiners appointment', organization: 'Institution', date: 'Appointment date' },
  AWARDS_AND_RECOGNITION: { title: 'Award title', organization: 'Awarding organization', date: 'Award date' },
  PUBLICATIONS: { title: 'Publication title', organization: 'Publisher', date: 'Publication date' },
  PATENTS: { title: 'Patent title', organization: 'Organization', date: 'Filing date' },
  FDP_RESOURCE_CONTRIBUTIONS: { title: 'Programme title', organization: 'Organizing institution', date: 'Contribution date' },
  OTHER_ACHIEVEMENTS: { title: 'Achievement title', organization: 'Organization', date: 'Achievement date' },
}

const programmeTypes = [
  ['WORKSHOP', 'Workshop'],
  ['SEMINAR', 'Seminar'],
  ['CONFERENCE', 'Conference'],
  ['TRAINING_PROGRAMME', 'Training Programme'],
  ['FACULTY_DEVELOPMENT_PROGRAMME', 'Faculty Development Programme'],
  ['OTHER', 'Other'],
]

function getErrorMessage(error) {
  return error.response?.data?.error?.message ?? 'The request could not be completed. Try again.'
}

function dateValue(value) {
  return value ? new Date(value).toISOString().slice(0, 10) : ''
}

function emptyForm(kind) {
  return kind === 'fdp'
    ? { title: '', organizer: '', programmeType: 'WORKSHOP', startDate: '', endDate: '', duration: '', facultyId: '' }
    : {
      category: 'RESOURCE_PERSON',
      achievementTitle: '',
      organization: '',
      achievementDate: '',
      description: '',
      facultyId: '',
      categoryDetails: {},
    }
}

function getRecordTitle(record, kind) {
  return kind === 'fdp' ? record.title : record.achievementTitle
}

function ContributionManager({ kind }) {
  const { user } = useAuth()
  const isFdp = kind === 'fdp'
  const endpoint = isFdp ? '/fdps' : '/achievements'
  const recordLabel = isFdp ? 'FDP record' : 'achievement'
  const [records, setRecords] = useState([])
  const [faculty, setFaculty] = useState([])
  const [departments, setDepartments] = useState([])
  const [summary, setSummary] = useState(null)
  const [filters, setFilters] = useState({ q: '', programmeType: '', category: '', startDateFrom: '', startDateTo: '', facultyId: '', departmentId: '' })
  const [total, setTotal] = useState(0)
  const [page, setPage] = useState(1)
  const [form, setForm] = useState(() => emptyForm(kind))
  const [file, setFile] = useState(null)
  const [editingId, setEditingId] = useState('')
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)

  async function loadRecords(nextFilters = filters, nextPage = page) {
    setLoading(true)
    setError('')
    try {
      const params = {
        q: nextFilters.q || undefined,
        page: nextPage,
        limit: 25,
      }
      if (nextFilters.facultyId) params.facultyId = nextFilters.facultyId
      if (user.role === 'ADMIN' && nextFilters.departmentId) params.departmentId = nextFilters.departmentId
      if (isFdp) {
        if (nextFilters.programmeType) params.programmeType = nextFilters.programmeType
        if (nextFilters.startDateFrom) params.startDateFrom = nextFilters.startDateFrom
        if (nextFilters.startDateTo) params.startDateTo = nextFilters.startDateTo
      } else {
        if (nextFilters.category) params.category = nextFilters.category
        if (nextFilters.startDateFrom) params.dateFrom = nextFilters.startDateFrom
        if (nextFilters.startDateTo) params.dateTo = nextFilters.startDateTo
      }
      const { data } = await api.get(endpoint, { params })
      setRecords(data[isFdp ? 'fdps' : 'achievements'])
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
        const requests = [
          api.get(endpoint, { params: { page: 1, limit: 25 } }),
          user.role !== 'FACULTY' ? api.get('/users', { params: { role: 'FACULTY' } }) : Promise.resolve(null),
          user.role === 'ADMIN' ? api.get('/departments') : Promise.resolve(null),
          !isFdp ? api.get('/achievements/summary') : Promise.resolve(null),
        ]
        const results = await Promise.all(requests)
        if (!active) return
        setRecords(results[0].data[isFdp ? 'fdps' : 'achievements'])
        setTotal(results[0].data.total)
        if (results[1]) setFaculty(results[1].data.users.filter((item) => item.isActive))
        if (results[2]) setDepartments(results[2].data.departments.filter((item) => item.isActive))
        if (results[3]) setSummary(results[3].data)
      } catch (loadError) {
        if (active) setError(getErrorMessage(loadError))
      } finally {
        if (active) setLoading(false)
      }
    }
    initialize()
    return () => {
      active = false
    }
  }, [endpoint, isFdp, user.role])

  function resetForm() {
    setForm(emptyForm(kind))
    setFile(null)
    setEditingId('')
  }

  function editRecord(record) {
    if (isFdp) {
      setForm({
        title: record.title,
        organizer: record.organizer,
        programmeType: record.programmeType,
        startDate: dateValue(record.startDate),
        endDate: dateValue(record.endDate),
        duration: String(record.duration),
        facultyId: '',
      })
    } else {
      setForm({
        category: record.category,
        achievementTitle: record.achievementTitle,
        organization: record.organization,
        achievementDate: dateValue(record.achievementDate),
        description: record.description ?? '',
        facultyId: '',
        categoryDetails: Object.fromEntries(
          Object.entries(record.categoryDetails ?? {}).map(([key, value]) => [
            key,
            key.toLowerCase().includes('date') ? dateValue(value) : String(value),
          ]),
        ),
      })
    }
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
      const fields = isFdp
        ? { ...form }
        : { ...form }
      delete fields.categoryDetails
      if (editingId) delete fields.facultyId
      if (user.role !== 'ADMIN') delete fields.facultyId
      Object.entries(fields).forEach(([key, value]) => {
        if (value !== '' && value !== undefined && value !== null) body.append(key, value)
      })
      if (!isFdp) {
        body.append('categoryDetails', JSON.stringify(form.categoryDetails))
      }
      if (file) body.append(isFdp ? 'certificate' : 'supportingDocument', file)

      const config = {}
      if (editingId) {
        await api.patch(`${endpoint}/${editingId}`, body, config)
        setNotice(`${recordLabel[0].toUpperCase()}${recordLabel.slice(1)} updated.`)
      } else {
        await api.post(endpoint, body, config)
        setNotice(`${recordLabel[0].toUpperCase()}${recordLabel.slice(1)} created.`)
      }
      resetForm()
      await loadRecords()
      if (!isFdp) {
        const { data } = await api.get('/achievements/summary')
        setSummary(data)
      }
    } catch (saveError) {
      setError(getErrorMessage(saveError))
    } finally {
      setSaving(false)
    }
  }

  async function removeRecord(record) {
    if (!window.confirm(`Delete "${getRecordTitle(record, kind)}"?`)) return
    setError('')
    setNotice('')
    try {
      const { data } = await api.delete(`${endpoint}/${record._id}`)
      setNotice(data.warning ?? `${recordLabel[0].toUpperCase()}${recordLabel.slice(1)} deleted.`)
      await loadRecords()
      if (!isFdp) {
        const { data: summaryData } = await api.get('/achievements/summary')
        setSummary(summaryData)
      }
    } catch (deleteError) {
      setError(getErrorMessage(deleteError))
    }
  }

  async function retrieveDocument(record) {
    setError('')
    try {
      const path = isFdp ? 'certificate' : 'document'
      const { data } = await api.get(`${endpoint}/${record._id}/${path}`)
      const signedUrl = isFdp ? data.certificate.url : data.document.url
      const link = document.createElement('a')
      link.href = signedUrl
      link.target = '_blank'
      link.rel = 'noopener noreferrer'
      link.click()
    } catch (documentError) {
      setError(getErrorMessage(documentError))
    }
  }

  const selectedCategory = achievementCategories.find((category) => category.value === form.category)
  const achievementLabels = achievementFieldLabels[form.category]
  const canCreate = user.role === 'FACULTY' || user.role === 'ADMIN'
  const canEdit = user.role === 'ADMIN' || user.role === 'HOD' || user.role === 'FACULTY'
  const canFilterFaculty = user.role !== 'FACULTY'

  return (
    <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:px-8">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div>
          <Link className="text-sm font-semibold text-indigo-700 hover:text-indigo-900" to="/">← Dashboard</Link>
          <h1 className="mt-3 text-3xl font-semibold tracking-tight text-slate-950">
            {isFdp ? 'Faculty Development Programmes' : 'Faculty Achievements'}
          </h1>
          <p className="mt-2 text-sm text-slate-600">
            {user.role === 'FACULTY'
              ? 'Manage your own contribution records.'
              : user.role === 'HOD'
                ? `Department records${user.department?.name ? ` · ${user.department.name}` : ''}.`
                : 'Institution-wide contribution records.'}
          </p>
        </div>
      </div>

      {!isFdp && summary && (
        <section className="mb-6 rounded-2xl border border-slate-200 bg-white p-5">
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-xl bg-indigo-50 p-4">
              <p className="text-sm text-indigo-800">Total achievements</p>
              <p className="mt-1 text-2xl font-bold text-indigo-950">{summary.total}</p>
            </div>
            {achievementCategories.map((category) => (
              <div className="rounded-xl bg-slate-50 p-4" key={category.value}>
                <p className="text-sm text-slate-600">{category.label}</p>
                <p className="mt-1 text-xl font-semibold text-slate-900">
                  {summary.categoryCounts.find((item) => item._id === category.value)?.count ?? 0}
                </p>
              </div>
            ))}
          </div>
          {summary.facultyOverview.length > 0 && user.role !== 'FACULTY' && (
            <div className="mt-5 border-t border-slate-100 pt-4">
              <h2 className="font-semibold text-slate-900">Faculty contribution overview</h2>
              <ul className="mt-2 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                {summary.facultyOverview.map((item) => (
                  <li className="flex justify-between gap-3 rounded-lg bg-slate-50 px-3 py-2 text-sm" key={item.facultyId}>
                    <span>{formatUserName(item.faculty)}</span>
                    <span className="font-semibold text-indigo-700">{item.count}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
          {summary.recent.length > 0 && (
            <div className="mt-5 border-t border-slate-100 pt-4">
              <h2 className="font-semibold text-slate-900">Recent achievements</h2>
              <ul className="mt-2 grid gap-2 sm:grid-cols-2">
                {summary.recent.map((record) => (
                  <li className="rounded-lg bg-slate-50 px-3 py-2 text-sm" key={record._id}>
                    <span className="font-medium text-slate-900">{record.achievementTitle}</span>
                    <span className="block text-slate-600">{formatUserName(record.faculty)} · {new Date(record.achievementDate).toLocaleDateString()}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </section>
      )}

      {error && <p className="mb-4 rounded-xl bg-rose-50 px-4 py-3 text-sm text-rose-800" role="alert">{error}</p>}
      {notice && <p className="mb-4 rounded-xl bg-emerald-50 px-4 py-3 text-sm text-emerald-800" role="status">{notice}</p>}

      {canCreate && (
        <form className="mb-6 space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm" onSubmit={submitForm}>
          <h2 className="text-lg font-semibold text-slate-900">
            {editingId ? `Edit ${recordLabel}` : `Add ${recordLabel}`}
          </h2>
          {isFdp ? (
            <>
              <div className="grid gap-4 md:grid-cols-2">
                <TextField label="FDP title" value={form.title} onChange={(value) => setForm({ ...form, title: value })} required />
                <TextField label="Organized by" value={form.organizer} onChange={(value) => setForm({ ...form, organizer: value })} required />
                <label className="text-sm font-medium text-slate-700">
                  Programme type
                  <select className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2" onChange={(event) => setForm({ ...form, programmeType: event.target.value })} value={form.programmeType}>
                    {programmeTypes.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                  </select>
                </label>
                <TextField label="Duration (days)" type="number" min="1" value={form.duration} onChange={(value) => setForm({ ...form, duration: value })} required />
                <TextField label="Start date" type="date" value={form.startDate} onChange={(value) => setForm({ ...form, startDate: value })} required />
                <TextField label="End date" type="date" value={form.endDate} onChange={(value) => setForm({ ...form, endDate: value })} required />
              </div>
              {user.role === 'ADMIN' && !editingId && (
                <FacultySelect faculty={faculty} value={form.facultyId} onChange={(value) => setForm({ ...form, facultyId: value })} />
              )}
            </>
          ) : (
            <>
              <div className="grid gap-4 md:grid-cols-2">
                <label className="text-sm font-medium text-slate-700">
                  Achievement category
                  <select
                    className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2"
                    disabled={Boolean(editingId)}
                    onChange={(event) => setForm({ ...form, category: event.target.value, categoryDetails: {} })}
                    value={form.category}
                  >
                    {achievementCategories.map((category) => <option key={category.value} value={category.value}>{category.label}</option>)}
                  </select>
                </label>
                <TextField label={achievementLabels.title} value={form.achievementTitle} onChange={(value) => setForm({ ...form, achievementTitle: value })} required />
                <TextField label={achievementLabels.organization} value={form.organization} onChange={(value) => setForm({ ...form, organization: value })} required />
                <TextField label={achievementLabels.date} type="date" value={form.achievementDate} onChange={(value) => setForm({ ...form, achievementDate: value })} required />
                {selectedCategory?.fields.map(([name, label, type]) => (
                  <TextField
                    key={name}
                    label={label}
                    type={type ?? 'text'}
                    min={type === 'number' ? '1' : undefined}
                    value={form.categoryDetails[name] ?? ''}
                    onChange={(value) => setForm({
                      ...form,
                      categoryDetails: { ...form.categoryDetails, [name]: value },
                    })}
                    required
                  />
                ))}
                <label className="text-sm font-medium text-slate-700 md:col-span-2">
                  Description
                  <textarea className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2" maxLength={3000} onChange={(event) => setForm({ ...form, description: event.target.value })} rows={3} value={form.description} />
                </label>
              </div>
              {user.role === 'ADMIN' && !editingId && (
                <FacultySelect faculty={faculty} value={form.facultyId} onChange={(value) => setForm({ ...form, facultyId: value })} />
              )}
            </>
          )}
          <label className="block text-sm font-medium text-slate-700">
            Supporting certificate / document (PDF, max 10 MB)
            <input accept="application/pdf,.pdf" className="mt-1.5 block w-full text-sm text-slate-600" onChange={(event) => setFile(event.target.files?.[0] ?? null)} type="file" />
          </label>
          <div className="flex flex-wrap gap-2">
            <button className="rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-60" disabled={saving} type="submit">
              {saving ? 'Saving…' : editingId ? 'Save changes' : 'Create record'}
            </button>
            {editingId && <button className="rounded-lg border border-slate-300 px-4 py-2.5 text-sm font-semibold text-slate-700" onClick={resetForm} type="button">Cancel edit</button>}
          </div>
        </form>
      )}

      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="text-lg font-semibold text-slate-900">Contribution records</h2>
            <p className="mt-1 text-sm text-slate-500">{total} record{total === 1 ? '' : 's'}</p>
          </div>
          <form
            className="grid w-full gap-3 sm:grid-cols-2 lg:w-auto lg:grid-cols-3"
            onSubmit={(event) => {
              event.preventDefault()
              loadRecords(filters, 1)
            }}
          >
            <input aria-label="Search records" className="rounded-lg border border-slate-300 px-3 py-2 text-sm" onChange={(event) => setFilters({ ...filters, q: event.target.value })} placeholder="Search title or organization" value={filters.q} />
            {canFilterFaculty && (
              <select aria-label="Faculty filter" className="rounded-lg border border-slate-300 px-3 py-2 text-sm" onChange={(event) => setFilters({ ...filters, facultyId: event.target.value })} value={filters.facultyId}>
                <option value="">All faculty</option>
                {faculty.map((member) => <option key={member.id} value={member.id}>{formatUserName(member)}</option>)}
              </select>
            )}
            {user.role === 'ADMIN' && (
              <select aria-label="Department filter" className="rounded-lg border border-slate-300 px-3 py-2 text-sm" onChange={(event) => setFilters({ ...filters, departmentId: event.target.value })} value={filters.departmentId}>
                <option value="">All departments</option>
                {departments.map((department) => <option key={department._id} value={department._id}>{department.name}</option>)}
              </select>
            )}
            {isFdp ? (
              <select aria-label="Programme type filter" className="rounded-lg border border-slate-300 px-3 py-2 text-sm" onChange={(event) => setFilters({ ...filters, programmeType: event.target.value })} value={filters.programmeType}>
                <option value="">All programme types</option>
                {programmeTypes.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
              </select>
            ) : (
              <select aria-label="Category filter" className="rounded-lg border border-slate-300 px-3 py-2 text-sm" onChange={(event) => setFilters({ ...filters, category: event.target.value })} value={filters.category}>
                <option value="">All categories</option>
                {achievementCategories.map((category) => <option key={category.value} value={category.value}>{category.label}</option>)}
              </select>
            )}
            <input aria-label="Date from" className="rounded-lg border border-slate-300 px-3 py-2 text-sm" onChange={(event) => setFilters({ ...filters, startDateFrom: event.target.value })} type="date" value={filters.startDateFrom} />
            <div className="flex gap-2">
              <input aria-label="Date to" className="min-w-0 flex-1 rounded-lg border border-slate-300 px-3 py-2 text-sm" onChange={(event) => setFilters({ ...filters, startDateTo: event.target.value })} type="date" value={filters.startDateTo} />
              <button className="rounded-lg bg-slate-900 px-3 py-2 text-sm font-semibold text-white" type="submit">Filter</button>
            </div>
          </form>
        </div>
        {loading ? <p className="py-8 text-center text-sm text-slate-500">Loading records…</p> : records.length === 0 ? (
          <p className="py-8 text-center text-sm text-slate-500">No records match these filters.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-xs uppercase tracking-wide text-slate-500">
                  <th className="px-3 py-3">Title</th>
                  <th className="px-3 py-3">{isFdp ? 'Programme type' : 'Category'}</th>
                  <th className="px-3 py-3">Organization</th>
                  <th className="px-3 py-3">Date</th>
                  {canFilterFaculty && <th className="px-3 py-3">Faculty</th>}
                  <th className="px-3 py-3">Actions</th>
                </tr>
              </thead>
              <tbody>
                {records.map((record) => (
                  <tr className="border-b border-slate-100 last:border-0" key={record._id}>
                    <td className="px-3 py-3 font-medium text-slate-900">{getRecordTitle(record, kind)}</td>
                    <td className="px-3 py-3 text-slate-600">
                      {isFdp
                        ? programmeTypes.find(([value]) => value === record.programmeType)?.[1] ?? record.programmeType
                        : achievementCategories.find((category) => category.value === record.category)?.label ?? record.category}
                    </td>
                    <td className="px-3 py-3 text-slate-600">{isFdp ? record.organizer : record.organization}</td>
                    <td className="px-3 py-3 text-slate-600">{new Date(isFdp ? record.startDate : record.achievementDate).toLocaleDateString()}</td>
                    {canFilterFaculty && <td className="px-3 py-3 text-slate-600">{formatUserName(record.faculty)}</td>}
                    <td className="px-3 py-3">
                      <div className="flex flex-wrap gap-3">
                        {(isFdp ? record.certificate : record.supportingDocument) && (
                          <button className="font-semibold text-indigo-700 hover:text-indigo-900" onClick={() => retrieveDocument(record)} type="button">PDF</button>
                        )}
                        {canEdit && <button className="font-semibold text-slate-700 hover:text-indigo-700" onClick={() => editRecord(record)} type="button">Edit</button>}
                        {canEdit && <button className="font-semibold text-rose-700 hover:text-rose-900" onClick={() => removeRecord(record)} type="button">Delete</button>}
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

function TextField({ label, type = 'text', value, onChange, required, min, max }) {
  return (
    <label className="text-sm font-medium text-slate-700">
      {label}
      <input
        className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2"
        max={max}
        min={min}
        onChange={(event) => onChange(event.target.value)}
        required={required}
        type={type}
        value={value}
      />
    </label>
  )
}

function FacultySelect({ faculty, value, onChange }) {
  return (
    <label className="block text-sm font-medium text-slate-700">
      Faculty member
      <select className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2" onChange={(event) => onChange(event.target.value)} required value={value}>
        <option value="" disabled>Select faculty</option>
        {faculty.map((member) => <option key={member.id ?? member._id} value={member.id ?? member._id}>{formatUserName(member)} · {member.email}</option>)}
      </select>
    </label>
  )
}

export default ContributionManager
