import { useEffect, useState } from 'react'
import api from '../services/api.js'
import { useAuth } from '../context/use-auth.js'
import { formatUserName } from '../utils/user-name.js'
import DashboardOverview from './dashboard-overview.jsx'

function getErrorMessage(error) {
  return error.response?.data?.error?.message ?? 'The request could not be completed. Try again.'
}

function DashboardPage() {
  const { user, updateProfile } = useAuth()
  const [departments, setDepartments] = useState([])
  const [users, setUsers] = useState([])
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [profile, setProfile] = useState({
    firstName: user.firstName,
    lastName: user.lastName,
    email: user.email,
  })
  const [passwords, setPasswords] = useState({ currentPassword: '', newPassword: '' })
  const [departmentForm, setDepartmentForm] = useState({ name: '', code: '' })
  const [accountForm, setAccountForm] = useState({
    firstName: '',
    lastName: '',
    email: '',
    password: '',
    role: 'FACULTY',
    departmentId: '',
  })
  const [editingAccounts, setEditingAccounts] = useState({})
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    if (user.role === 'FACULTY') return

    let active = true
    async function loadManagementData() {
      try {
        const userRequest = api.get('/users')
        const departmentRequest = user.role === 'ADMIN' ? api.get('/departments') : Promise.resolve(null)
        const [userResult, departmentResult] = await Promise.all([userRequest, departmentRequest])
        if (!active) return

        setUsers(userResult.data.users)
        if (departmentResult) {
          setDepartments(departmentResult.data.departments)
          setAccountForm((current) => ({
            ...current,
            departmentId: current.departmentId || departmentResult.data.departments.find((item) => item.isActive)?._id || '',
          }))
        }
      } catch (loadError) {
        if (active) setError(getErrorMessage(loadError))
      }
    }

    loadManagementData()

    return () => {
      active = false
    }
  }, [user.role])

  async function handleProfileSubmit(event) {
    event.preventDefault()
    setError('')
    setNotice('')
    setSaving(true)

    try {
      const changes = { ...profile }
      if (passwords.currentPassword || passwords.newPassword) {
        changes.currentPassword = passwords.currentPassword
        changes.newPassword = passwords.newPassword
      }
      await updateProfile(changes)
      setPasswords({ currentPassword: '', newPassword: '' })
      setNotice('Profile updated.')
    } catch (updateError) {
      setError(getErrorMessage(updateError))
    } finally {
      setSaving(false)
    }
  }

  async function handleDepartmentSubmit(event) {
    event.preventDefault()
    setError('')
    setNotice('')
    setSaving(true)

    try {
      const { data } = await api.post('/departments', departmentForm)
      setDepartments((current) => [...current, data.department].sort((a, b) => a.name.localeCompare(b.name)))
      setAccountForm((current) => ({ ...current, departmentId: current.departmentId || data.department._id }))
      setDepartmentForm({ name: '', code: '' })
      setNotice('Department created.')
    } catch (createError) {
      setError(getErrorMessage(createError))
    } finally {
      setSaving(false)
    }
  }

  async function handleAccountSubmit(event) {
    event.preventDefault()
    setError('')
    setNotice('')
    setSaving(true)

    try {
      const { data } = await api.post('/users', accountForm)
      const department = activeDepartments.find((item) => item._id === accountForm.departmentId)
      const newUser = { ...data.user, department }
      setUsers((current) => [...current, newUser].sort((a, b) => a.lastName.localeCompare(b.lastName)))
      setAccountForm((current) => ({
        ...current,
        firstName: '',
        lastName: '',
        email: '',
        password: '',
      }))
      setNotice(`${data.user.role} account created.`)
    } catch (createError) {
      setError(getErrorMessage(createError))
    } finally {
      setSaving(false)
    }
  }

  function startEditingAccount(account) {
    const departmentId = typeof account.department === 'string'
      ? account.department
      : account.department?.id ?? ''

    setEditingAccounts((current) => ({
      ...current,
      [account.id]: {
        firstName: account.firstName,
        lastName: account.lastName,
        email: account.email,
        departmentId,
        isActive: account.isActive,
        password: '',
      },
    }))
  }

  async function saveAccountChanges(event, userId) {
    event.preventDefault()
    setError('')
    setNotice('')
    setSaving(true)

    try {
      const { password, ...changes } = editingAccounts[userId]
      if (!changes.departmentId) delete changes.departmentId
      if (password) changes.password = password
      const { data } = await api.patch(`/users/${userId}`, changes)
      setUsers((current) => current.map((account) => (
        account.id === userId ? data.user : account
      )))
      setEditingAccounts((current) => {
        const next = { ...current }
        delete next[userId]
        return next
      })
      setNotice('Account updated.')
    } catch (updateError) {
      setError(getErrorMessage(updateError))
    } finally {
      setSaving(false)
    }
  }

  async function toggleAccountStatus(account) {
    setError('')
    setNotice('')
    try {
      const { data } = await api.patch(`/users/${account.id}`, { isActive: !account.isActive })
      setUsers((current) => current.map((item) => item.id === account.id ? data.user : item))
      setNotice(data.user.isActive ? 'Account activated.' : 'Account deactivated.')
    } catch (statusError) {
      setError(getErrorMessage(statusError))
    }
  }

  const activeDepartments = departments.filter((department) => department.isActive)

  return (
    <section className="mx-auto max-w-6xl px-4 py-6 sm:px-6 lg:px-8">
      <DashboardOverview />
      <div className="border-t border-slate-200 pt-8">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-sm font-semibold uppercase tracking-[0.16em] text-indigo-600">Your workspace</p>
          <h2 className="mt-2 text-2xl font-semibold tracking-tight text-slate-950">
            {user.role === 'ADMIN' ? 'Institution access' : user.role === 'HOD' ? 'Department faculty' : 'My profile'}
          </h2>
        </div>
        {user.department && (
          <span className="rounded-full bg-slate-100 px-3 py-1.5 text-sm font-medium text-slate-700">
            {user.department.name}
          </span>
        )}
      </div>

      {(error || notice) && (
        <p
          className={`mt-5 rounded-xl px-4 py-3 text-sm ${error ? 'bg-rose-50 text-rose-700' : 'bg-emerald-50 text-emerald-700'}`}
          role={error ? 'alert' : 'status'}
        >
          {error || notice}
        </p>
      )}

      {user.role === 'FACULTY' && (
        <form className="mt-6 grid gap-4 rounded-2xl border border-slate-200 bg-white p-5 sm:grid-cols-2" onSubmit={handleProfileSubmit}>
          <label className="text-sm font-medium text-slate-700">
            First name
            <input
              className="mt-2 w-full rounded-xl border border-slate-300 px-3 py-2.5"
              maxLength={80}
              onChange={(event) => setProfile({ ...profile, firstName: event.target.value })}
              required
              value={profile.firstName}
            />
          </label>
          <label className="text-sm font-medium text-slate-700">
            Last name
            <input
              className="mt-2 w-full rounded-xl border border-slate-300 px-3 py-2.5"
              maxLength={80}
              onChange={(event) => setProfile({ ...profile, lastName: event.target.value })}
              required
              value={profile.lastName}
            />
          </label>
          <label className="text-sm font-medium text-slate-700 sm:col-span-2">
            Email
            <input
              className="mt-2 w-full rounded-xl border border-slate-300 px-3 py-2.5"
              onChange={(event) => setProfile({ ...profile, email: event.target.value })}
              required
              type="email"
              value={profile.email}
            />
          </label>
          <label className="text-sm font-medium text-slate-700">
            Current password
            <input
              autoComplete="current-password"
              className="mt-2 w-full rounded-xl border border-slate-300 px-3 py-2.5"
              onChange={(event) => setPasswords({ ...passwords, currentPassword: event.target.value })}
              type="password"
              value={passwords.currentPassword}
            />
          </label>
          <label className="text-sm font-medium text-slate-700">
            New password
            <input
              autoComplete="new-password"
              className="mt-2 w-full rounded-xl border border-slate-300 px-3 py-2.5"
              minLength={12}
              onChange={(event) => setPasswords({ ...passwords, newPassword: event.target.value })}
              type="password"
              value={passwords.newPassword}
            />
          </label>
          <button
            className="rounded-xl bg-indigo-600 px-4 py-3 font-semibold text-white hover:bg-indigo-700 disabled:opacity-60 sm:col-span-2"
            disabled={saving}
            type="submit"
          >
            {saving ? 'Saving…' : 'Save profile'}
          </button>
        </form>
      )}

      {user.role === 'ADMIN' && (
        <div className="mt-6 grid gap-6 lg:grid-cols-2">
          <form className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5" onSubmit={handleDepartmentSubmit}>
            <h3 className="font-semibold text-slate-900">Create department</h3>
            <label className="block text-sm font-medium text-slate-700">
              Department name
              <input
                className="mt-2 w-full rounded-xl border border-slate-300 px-3 py-2.5"
                maxLength={120}
                minLength={2}
                onChange={(event) => setDepartmentForm({ ...departmentForm, name: event.target.value })}
                required
                value={departmentForm.name}
              />
            </label>
            <label className="block text-sm font-medium text-slate-700">
              Code
              <input
                className="mt-2 w-full rounded-xl border border-slate-300 px-3 py-2.5 uppercase"
                maxLength={20}
                minLength={2}
                onChange={(event) => setDepartmentForm({ ...departmentForm, code: event.target.value.toUpperCase() })}
                pattern="[A-Za-z0-9-]+"
                required
                value={departmentForm.code}
              />
            </label>
            <button className="rounded-xl bg-indigo-600 px-4 py-2.5 font-semibold text-white hover:bg-indigo-700 disabled:opacity-60" disabled={saving} type="submit">
              Create department
            </button>
            <ul className="space-y-2 border-t border-slate-100 pt-4 text-sm text-slate-600">
              {departments.map((department) => (
                <li className="flex justify-between gap-3" key={department._id}>
                  <span>{department.name}</span>
                  <span>{department.code}{department.isActive ? '' : ' · inactive'}</span>
                </li>
              ))}
            </ul>
          </form>

          <form className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5" onSubmit={handleAccountSubmit}>
            <h3 className="font-semibold text-slate-900">Create faculty or HOD account</h3>
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="text-sm font-medium text-slate-700">
                First name
                <input className="mt-2 w-full rounded-xl border border-slate-300 px-3 py-2.5" maxLength={80} onChange={(event) => setAccountForm({ ...accountForm, firstName: event.target.value })} required value={accountForm.firstName} />
              </label>
              <label className="text-sm font-medium text-slate-700">
                Last name
                <input className="mt-2 w-full rounded-xl border border-slate-300 px-3 py-2.5" maxLength={80} onChange={(event) => setAccountForm({ ...accountForm, lastName: event.target.value })} required value={accountForm.lastName} />
              </label>
            </div>
            <label className="block text-sm font-medium text-slate-700">
              Email
              <input className="mt-2 w-full rounded-xl border border-slate-300 px-3 py-2.5" onChange={(event) => setAccountForm({ ...accountForm, email: event.target.value })} required type="email" value={accountForm.email} />
            </label>
            <label className="block text-sm font-medium text-slate-700">
              Temporary password (12+ characters)
              <input autoComplete="new-password" className="mt-2 w-full rounded-xl border border-slate-300 px-3 py-2.5" minLength={12} onChange={(event) => setAccountForm({ ...accountForm, password: event.target.value })} required type="password" value={accountForm.password} />
            </label>
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="text-sm font-medium text-slate-700">
                Role
                <select className="mt-2 w-full rounded-xl border border-slate-300 px-3 py-2.5" onChange={(event) => setAccountForm({ ...accountForm, role: event.target.value })} value={accountForm.role}>
                  <option value="FACULTY">FACULTY</option>
                  <option value="HOD">HOD</option>
                </select>
              </label>
              <label className="text-sm font-medium text-slate-700">
                Department
                <select className="mt-2 w-full rounded-xl border border-slate-300 px-3 py-2.5" onChange={(event) => setAccountForm({ ...accountForm, departmentId: event.target.value })} required value={accountForm.departmentId}>
                  <option value="" disabled>Select a department</option>
                  {activeDepartments.map((department) => (
                    <option key={department._id} value={department._id}>{department.name}</option>
                  ))}
                </select>
              </label>
            </div>
            <button className="rounded-xl bg-indigo-600 px-4 py-2.5 font-semibold text-white hover:bg-indigo-700 disabled:opacity-60" disabled={saving || activeDepartments.length === 0} type="submit">
              Create account
            </button>
          </form>
        </div>
      )}

      {(user.role === 'ADMIN' || user.role === 'HOD') && (
        <section className="mt-8 rounded-2xl border border-slate-200 bg-white p-5">
          <h3 className="font-semibold text-slate-900">{user.role === 'ADMIN' ? 'Institution accounts' : 'Faculty in your department'}</h3>
          {users.length === 0
            ? <p className="mt-3 text-sm text-slate-500">No accounts to display.</p>
            : (
              <ul className="mt-4 divide-y divide-slate-100">
                {users.map((account) => (
                  <li className="flex flex-wrap items-center justify-between gap-3 py-3" key={account.id}>
                    <div>
                      <p className="font-medium text-slate-900">{formatUserName(account)}</p>
                      <p className="text-sm text-slate-600">{account.email} · {account.role}{account.department?.name ? ` · ${account.department.name}` : ''}</p>
                    </div>
                    <div className="flex items-center gap-3">
                      <span className={`text-xs font-semibold ${account.isActive ? 'text-emerald-700' : 'text-slate-500'}`}>
                        {account.isActive ? 'Active' : 'Inactive'}
                      </span>
                      {user.role === 'ADMIN' && (
                        <>
                          <button
                            className="text-sm font-semibold text-indigo-700 hover:text-indigo-900"
                            onClick={() => startEditingAccount(account)}
                            type="button"
                          >
                            Edit
                          </button>
                          {account.id !== user.id && (
                            <button
                              className={`text-sm font-semibold ${account.isActive ? 'text-rose-700 hover:text-rose-900' : 'text-emerald-700 hover:text-emerald-900'}`}
                              onClick={() => toggleAccountStatus(account)}
                              type="button"
                            >
                              {account.isActive ? 'Deactivate' : 'Activate'}
                            </button>
                          )}
                        </>
                      )}
                    </div>
                    {user.role === 'ADMIN' && editingAccounts[account.id] && (
                      <form className="grid w-full gap-3 rounded-xl bg-slate-50 p-4 sm:grid-cols-2" onSubmit={(event) => saveAccountChanges(event, account.id)}>
                        <label className="text-sm font-medium text-slate-700">
                          First name
                          <input
                            className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2"
                            maxLength={80}
                            onChange={(event) => setEditingAccounts((current) => ({
                              ...current,
                              [account.id]: { ...current[account.id], firstName: event.target.value },
                            }))}
                            required
                            value={editingAccounts[account.id].firstName}
                          />
                        </label>
                        <label className="text-sm font-medium text-slate-700">
                          Last name
                          <input
                            className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2"
                            maxLength={80}
                            onChange={(event) => setEditingAccounts((current) => ({
                              ...current,
                              [account.id]: { ...current[account.id], lastName: event.target.value },
                            }))}
                            required
                            value={editingAccounts[account.id].lastName}
                          />
                        </label>
                        <label className="text-sm font-medium text-slate-700">
                          Email
                          <input
                            className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2"
                            onChange={(event) => setEditingAccounts((current) => ({
                              ...current,
                              [account.id]: { ...current[account.id], email: event.target.value },
                            }))}
                            required
                            type="email"
                            value={editingAccounts[account.id].email}
                          />
                        </label>
                        {account.role !== 'ADMIN' && (
                          <label className="text-sm font-medium text-slate-700">
                            Department
                            <select
                              className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2"
                              onChange={(event) => setEditingAccounts((current) => ({
                                ...current,
                                [account.id]: { ...current[account.id], departmentId: event.target.value },
                              }))}
                              required
                              value={editingAccounts[account.id].departmentId}
                            >
                              {activeDepartments.map((department) => (
                                <option key={department._id} value={department._id}>{department.name}</option>
                              ))}
                            </select>
                          </label>
                        )}
                        <label className="text-sm font-medium text-slate-700 sm:col-span-2">
                          Reset password (leave blank to keep current password)
                          <input
                            autoComplete="new-password"
                            className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2"
                            minLength={12}
                            onChange={(event) => setEditingAccounts((current) => ({
                              ...current,
                              [account.id]: { ...current[account.id], password: event.target.value },
                            }))}
                            type="password"
                            value={editingAccounts[account.id].password}
                          />
                        </label>
                        <div className="flex gap-2 sm:col-span-2">
                          <button className="rounded-lg bg-indigo-600 px-3 py-2 text-sm font-semibold text-white disabled:opacity-60" disabled={saving} type="submit">
                            Save changes
                          </button>
                          <button className="rounded-lg border border-slate-300 px-3 py-2 text-sm font-semibold text-slate-700" onClick={() => setEditingAccounts((current) => {
                            const next = { ...current }
                            delete next[account.id]
                            return next
                          })} type="button">
                            Cancel
                          </button>
                        </div>
                      </form>
                    )}
                  </li>
                ))}
              </ul>
            )}
        </section>
      )}
      </div>
    </section>
  )
}

export default DashboardPage
