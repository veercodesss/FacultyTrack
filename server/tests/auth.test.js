import assert from 'node:assert/strict'
import bcrypt from 'bcrypt'
import express from 'express'
import jwt from 'jsonwebtoken'
import mongoose from 'mongoose'
import { after, afterEach, before, beforeEach, test } from 'node:test'
import app from '../src/app.js'
import { USER_ROLE_VALUES } from '../src/constants/roles.js'
import { authenticate } from '../src/middleware/authenticate.js'
import { authorizeDepartment } from '../src/middleware/authorize-department.js'
import { authorizeResourceOwner } from '../src/middleware/authorize-resource-owner.js'
import { errorHandler } from '../src/middleware/error-handler.js'
import { createSessionToken } from '../src/services/auth-service.js'
import Department from '../src/models/department.js'
import User from '../src/models/user.js'
import { USER_ROLES } from '../src/constants/roles.js'

let server
let apiUrl
const initialDatabaseState = mongoose.connection.readyState

function makeUser(role, department = null) {
  return {
    _id: new mongoose.Types.ObjectId(),
    firstName: 'Test',
    lastName: role,
    email: `${role.toLowerCase()}@example.edu`,
    role,
    department,
    isActive: true,
    passwordHash: 'never-return-this',
    verifyPassword: async () => true,
  }
}

function modelQuery(value) {
  return {
    select() {
      return this
    },
    populate() {
      return this
    },
    then(resolve, reject) {
      return Promise.resolve(value).then(resolve, reject)
    },
  }
}

async function request(path, options = {}) {
  return fetch(`${apiUrl}${path}`, {
    ...options,
    headers: {
      ...(options.body ? { 'content-type': 'application/json' } : {}),
      ...options.headers,
    },
  })
}

before(async () => {
  server = app.listen(0)
  await new Promise((resolve, reject) => {
    server.once('listening', resolve)
    server.once('error', reject)
  })
  apiUrl = `http://127.0.0.1:${server.address().port}`
})

beforeEach(() => {
  mongoose.connection.readyState = 1
})

afterEach(() => {
  mongoose.connection.readyState = initialDatabaseState
})

after(async () => {
  await new Promise((resolve, reject) => {
    server.close((error) => error ? reject(error) : resolve())
  })
})

test('login sets an HttpOnly cookie and returns no credential material', async (t) => {
  const user = makeUser(USER_ROLES.FACULTY, new mongoose.Types.ObjectId())
  t.mock.method(User, 'findOne', () => modelQuery(user))

  const response = await request('/api/auth/login', {
    method: 'POST',
    body: JSON.stringify({ email: user.email, password: 'valid-password' }),
  })
  const body = await response.json()

  assert.equal(response.status, 200)
  assert.equal(body.user.role, USER_ROLES.FACULTY)
  assert.equal('passwordHash' in body.user, false)
  assert.equal('token' in body, false)
  assert.match(response.headers.get('set-cookie'), /HttpOnly/i)
  assert.match(response.headers.get('set-cookie'), /SameSite=Lax/i)
})

test('all fixed roles can authenticate and receive only safe profile fields', async (t) => {
  const departmentId = new mongoose.Types.ObjectId()
  const users = USER_ROLE_VALUES.map((role) => makeUser(
    role,
    role === USER_ROLES.ADMIN ? null : departmentId,
  ))
  const usersById = new Map(users.map((user) => [user._id.toString(), user]))
  t.mock.method(User, 'findById', (id) => modelQuery(usersById.get(id.toString())))

  for (const user of users) {
    const response = await request('/api/auth/me', {
      headers: { authorization: `Bearer ${createSessionToken(user)}` },
    })
    const body = await response.json()

    assert.equal(response.status, 200)
    assert.equal(body.user.role, user.role)
    assert.equal('passwordHash' in body.user, false)
    assert.equal('tokenVersion' in body.user, false)
  }
})

test('a JWT session cookie authenticates without returning the token in JSON', async (t) => {
  const faculty = makeUser(USER_ROLES.FACULTY, new mongoose.Types.ObjectId())
  const token = createSessionToken(faculty)
  t.mock.method(User, 'findById', () => modelQuery(faculty))

  const response = await request('/api/auth/me', {
    headers: { cookie: `facultytrack_session=${token}` },
  })
  const body = await response.json()

  assert.equal(response.status, 200)
  assert.equal(body.user.id, faculty._id.toString())
  assert.equal(JSON.stringify(body).includes(token), false)
})

test('invalid and expired JWTs are rejected', async () => {
  const expiredToken = jwt.sign(
    { sv: 0 },
    'test-only-facultytrack-secret-not-for-production',
    { subject: new mongoose.Types.ObjectId().toString(), expiresIn: -1 },
  )
  const invalidToken = jwt.sign(
    { sv: 0 },
    'incorrect-test-signing-secret',
    { subject: new mongoose.Types.ObjectId().toString(), expiresIn: '1h' },
  )

  for (const token of [expiredToken, invalidToken]) {
    const response = await request('/api/auth/me', {
      headers: { authorization: `Bearer ${token}` },
    })
    assert.equal(response.status, 401)
  }
})

test('login gives the same response for an incorrect password', async (t) => {
  const user = {
    ...makeUser(USER_ROLES.FACULTY, new mongoose.Types.ObjectId()),
    verifyPassword: async () => false,
  }
  t.mock.method(User, 'findOne', () => modelQuery(user))

  const response = await request('/api/auth/login', {
    method: 'POST',
    body: JSON.stringify({ email: user.email, password: 'wrong-password' }),
  })
  const body = await response.json()

  assert.equal(response.status, 401)
  assert.equal(body.error.code, 'INVALID_CREDENTIALS')
  assert.match(body.error.message, /Email or password/)
})

test('login rejects an inactive account even if its legacy isActive flag is true', async (t) => {
  const user = {
    ...makeUser(USER_ROLES.FACULTY, new mongoose.Types.ObjectId()),
    accountStatus: 'INACTIVE',
  }
  t.mock.method(User, 'findOne', () => modelQuery(user))

  const response = await request('/api/auth/login', {
    method: 'POST',
    body: JSON.stringify({ email: user.email, password: 'valid-password' }),
  })

  assert.equal(response.status, 401)
})

test('a disconnected database blocks login with a service-unavailable response', async () => {
  mongoose.connection.readyState = 0

  const response = await request('/api/auth/login', {
    method: 'POST',
    body: JSON.stringify({ email: 'admin@example.edu', password: 'secret' }),
  })
  const body = await response.json()

  assert.equal(response.status, 503)
  assert.equal(body.error.code, 'DATABASE_UNAVAILABLE')
})

test('changing a password verifies the old password and invalidates earlier sessions', async (t) => {
  const user = {
    ...makeUser(USER_ROLES.FACULTY, new mongoose.Types.ObjectId()),
    tokenVersion: 0,
    save: async () => {},
  }
  const token = createSessionToken(user)
  let lookupCount = 0

  t.mock.method(User, 'findById', () => {
    lookupCount += 1
    const currentUser = lookupCount < 3 ? user : { ...user, tokenVersion: 1 }
    return modelQuery(currentUser)
  })

  const response = await request('/api/auth/me', {
    method: 'PATCH',
    headers: { authorization: `Bearer ${token}` },
    body: JSON.stringify({
      currentPassword: 'existing-password',
      newPassword: 'replacement-password-2026',
    }),
  })
  const body = await response.json()
  const staleSession = await request('/api/auth/me', {
    headers: { authorization: `Bearer ${token}` },
  })

  assert.equal(response.status, 200)
  assert.equal(user.tokenVersion, 1)
  assert.notEqual(user.passwordHash, 'never-return-this')
  assert.equal(await bcrypt.compare('replacement-password-2026', user.passwordHash), true)
  assert.match(response.headers.get('set-cookie'), /facultytrack_session=/)
  assert.equal(body.user.role, USER_ROLES.FACULTY)
  assert.equal(staleSession.status, 401)
})

test('HOD user listing is scoped to the signed-in department and HOD cannot manage departments', async (t) => {
  const departmentId = new mongoose.Types.ObjectId()
  const otherDepartmentId = new mongoose.Types.ObjectId()
  const hod = makeUser(USER_ROLES.HOD, {
    _id: departmentId,
    name: 'Computer Science',
    code: 'CSE',
  })

  const token = createSessionToken(hod)
  let filter

  t.mock.method(User, 'findById', () => modelQuery(hod))
  t.mock.method(User, 'find', (query) => {
    filter = query
    return {
      populate() { return this },
      sort() { return this },
      limit() { return Promise.resolve([]) },
    }
  })

  const listing = await request(`/api/users?departmentId=${otherDepartmentId}`, {
    headers: { authorization: `Bearer ${token}` },
  })
  const listingBody = await listing.json()
  const departmentCreation = await request('/api/departments', {
    method: 'POST',
    headers: { authorization: `Bearer ${token}` },
    body: JSON.stringify({ name: 'Unauthorized department', code: 'UNAUTH' }),
  })

  assert.equal(listing.status, 200)
  assert.deepEqual(listingBody.users, [])
  assert.equal(filter.role, USER_ROLES.FACULTY)
  assert.equal(filter.isActive, true)
  assert.equal(filter.department.toString(), departmentId.toString())
  assert.equal(departmentCreation.status, 403)
})

test('FACULTY and HOD cannot create accounts or list institution accounts', async (t) => {
  const faculty = makeUser(USER_ROLES.FACULTY, new mongoose.Types.ObjectId())
  const hod = makeUser(USER_ROLES.HOD, new mongoose.Types.ObjectId())
  const usersById = new Map([faculty, hod].map((user) => [user._id.toString(), user]))
  t.mock.method(User, 'findById', (id) => modelQuery(usersById.get(id.toString())))

  for (const user of [faculty, hod]) {
    const headers = { authorization: `Bearer ${createSessionToken(user)}` }
    const createResponse = await request('/api/users', {
      method: 'POST',
      headers,
      body: JSON.stringify({
        firstName: 'New',
        lastName: 'User',
        email: 'new.user@example.edu',
        password: 'valid-initial-password',
        role: USER_ROLES.FACULTY,
        departmentId: new mongoose.Types.ObjectId().toString(),
      }),
    })

    assert.equal(createResponse.status, 403)
  }
  const facultyListing = await request('/api/users', {
    headers: { authorization: `Bearer ${createSessionToken(faculty)}` },
  })
  assert.equal(facultyListing.status, 403)
})

test('account deactivation invalidates sessions and ADMIN can reactivate an account', async (t) => {
  const admin = makeUser(USER_ROLES.ADMIN)
  const faculty = {
    ...makeUser(USER_ROLES.FACULTY, new mongoose.Types.ObjectId()),
    accountStatus: 'ACTIVE',
    tokenVersion: 0,
    save: async () => {},
    populate: async () => faculty,
  }
  const usersById = new Map([
    [admin._id.toString(), admin],
    [faculty._id.toString(), faculty],
  ])
  t.mock.method(User, 'findById', (id) => modelQuery(usersById.get(id.toString())))

  const adminHeaders = { authorization: `Bearer ${createSessionToken(admin)}` }
  const oldFacultyToken = createSessionToken(faculty)
  const deactivation = await request(`/api/users/${faculty._id}`, {
    method: 'DELETE',
    headers: adminHeaders,
  })
  const deactivatedBody = await deactivation.json()
  const statusAfterDeactivation = faculty.accountStatus
  const staleSession = await request('/api/auth/me', {
    headers: { authorization: `Bearer ${oldFacultyToken}` },
  })
  const activation = await request(`/api/users/${faculty._id}`, {
    method: 'PATCH',
    headers: adminHeaders,
    body: JSON.stringify({ isActive: true }),
  })
  const activatedBody = await activation.json()
  const previouslyIssuedSession = await request('/api/auth/me', {
    headers: { authorization: `Bearer ${oldFacultyToken}` },
  })

  assert.equal(deactivation.status, 200)
  assert.equal(deactivatedBody.user.isActive, false)
  assert.equal(statusAfterDeactivation, 'INACTIVE')
  assert.equal(staleSession.status, 401)
  assert.equal(activation.status, 200)
  assert.equal(activatedBody.user.isActive, true)
  assert.equal(faculty.accountStatus, 'ACTIVE')
  assert.equal(faculty.tokenVersion, 2)
  assert.equal(previouslyIssuedSession.status, 401)
})

test('an ADMIN cannot deactivate their own account', async (t) => {
  const admin = {
    ...makeUser(USER_ROLES.ADMIN),
    tokenVersion: 0,
    save: async () => {},
  }
  t.mock.method(User, 'findById', () => modelQuery(admin))

  const response = await request(`/api/users/${admin._id}`, {
    method: 'PATCH',
    headers: { authorization: `Bearer ${createSessionToken(admin)}` },
    body: JSON.stringify({ isActive: false }),
  })
  const body = await response.json()

  assert.equal(response.status, 400)
  assert.equal(body.error.code, 'CANNOT_DEACTIVATE_SELF')
  assert.equal(admin.isActive, true)
})

test('ADMIN can edit account information and reset passwords without changing user role', async (t) => {
  const admin = makeUser(USER_ROLES.ADMIN)
  const faculty = {
    ...makeUser(USER_ROLES.FACULTY, new mongoose.Types.ObjectId()),
    tokenVersion: 0,
    save: async () => {},
    populate: async () => faculty,
  }
  const usersById = new Map([
    [admin._id.toString(), admin],
    [faculty._id.toString(), faculty],
  ])
  t.mock.method(User, 'findById', (id) => modelQuery(usersById.get(id.toString())))

  const response = await request(`/api/users/${faculty._id}`, {
    method: 'PATCH',
    headers: { authorization: `Bearer ${createSessionToken(admin)}` },
    body: JSON.stringify({
      firstName: 'Updated',
      email: 'updated@example.edu',
      password: 'a-secure-reset-password',
    }),
  })
  const body = await response.json()

  assert.equal(response.status, 200)
  assert.equal(faculty.firstName, 'Updated')
  assert.equal(faculty.email, 'updated@example.edu')
  assert.equal(faculty.role, USER_ROLES.FACULTY)
  assert.equal(faculty.tokenVersion, 1)
  assert.equal(await bcrypt.compare('a-secure-reset-password', faculty.passwordHash), true)
  assert.equal('passwordHash' in body.user, false)
})

test('cookie-authenticated writes require a trusted Origin', async () => {
  const missingOrigin = await request('/api/auth/logout', {
    method: 'POST',
    headers: { cookie: 'facultytrack_session=opaque-session' },
  })
  const trustedOrigin = await request('/api/auth/logout', {
    method: 'POST',
    headers: {
      cookie: 'facultytrack_session=opaque-session',
      origin: 'http://localhost:5173',
    },
  })

  assert.equal(missingOrigin.status, 403)
  assert.equal(trustedOrigin.status, 200)
})

test('resource guards block changed owner and department IDs while permitting scoped HOD and ADMIN access', async (t) => {
  const departmentId = new mongoose.Types.ObjectId()
  const otherDepartmentId = new mongoose.Types.ObjectId()
  const faculty = makeUser(USER_ROLES.FACULTY, departmentId)
  const otherFaculty = makeUser(USER_ROLES.FACULTY, departmentId)
  const crossDepartmentFaculty = makeUser(USER_ROLES.FACULTY, otherDepartmentId)
  const hod = makeUser(USER_ROLES.HOD, departmentId)
  const admin = makeUser(USER_ROLES.ADMIN)
  const usersById = new Map([faculty, otherFaculty, crossDepartmentFaculty, hod, admin]
    .map((user) => [user._id.toString(), user]))
  const records = new Map()
  const ownRecordId = new mongoose.Types.ObjectId()
  const otherOwnerRecordId = new mongoose.Types.ObjectId()
  const crossDepartmentRecordId = new mongoose.Types.ObjectId()
  records.set(ownRecordId.toString(), { _id: ownRecordId, faculty: faculty._id, department: departmentId })
  records.set(otherOwnerRecordId.toString(), { _id: otherOwnerRecordId, faculty: otherFaculty._id, department: departmentId })
  records.set(crossDepartmentRecordId.toString(), {
    _id: crossDepartmentRecordId,
    faculty: crossDepartmentFaculty._id,
    department: otherDepartmentId,
  })

  t.mock.method(User, 'findById', (id) => modelQuery(usersById.get(id.toString())))
  const router = express()
  router.get(
    '/records/:recordId',
    authenticate,
    (req, _res, next) => {
      req.resource = records.get(req.params.recordId) ?? null
      if (!req.resource) {
        next(Object.assign(new Error('Record not found.'), { statusCode: 404, code: 'RESOURCE_NOT_FOUND' }))
        return
      }
      next()
    },
    authorizeDepartment(),
    authorizeResourceOwner({ allowRoles: [USER_ROLES.ADMIN, USER_ROLES.HOD] }),
    (req, res) => res.status(200).json({ id: req.resource._id.toString() }),
  )
  router.use(errorHandler)
  const resourceServer = router.listen(0)
  await new Promise((resolve, reject) => {
    resourceServer.once('listening', resolve)
    resourceServer.once('error', reject)
  })

  async function getRecord(user, recordId) {
    return fetch(`http://127.0.0.1:${resourceServer.address().port}/records/${recordId}`, {
      headers: { authorization: `Bearer ${createSessionToken(user)}` },
    })
  }

  try {
    const ownRecord = await getRecord(faculty, ownRecordId)
    const changedOwnerId = await getRecord(faculty, otherOwnerRecordId)
    const changedDepartmentId = await getRecord(faculty, crossDepartmentRecordId)
    const hodDepartmentRecord = await getRecord(hod, otherOwnerRecordId)
    const hodOtherDepartmentRecord = await getRecord(hod, crossDepartmentRecordId)
    const adminInstitutionRecord = await getRecord(admin, crossDepartmentRecordId)

    assert.equal(ownRecord.status, 200)
    assert.equal(changedOwnerId.status, 404)
    assert.equal(changedDepartmentId.status, 404)
    assert.equal(hodDepartmentRecord.status, 200)
    assert.equal(hodOtherDepartmentRecord.status, 404)
    assert.equal(adminInstitutionRecord.status, 200)
  } finally {
    await new Promise((resolve, reject) => {
      resourceServer.close((error) => error ? reject(error) : resolve())
    })
  }
})

test('an administrator can create a faculty account with a bcrypt-hashed password', async (t) => {
  const departmentId = new mongoose.Types.ObjectId()
  const admin = makeUser(USER_ROLES.ADMIN)
  const department = { _id: departmentId, isActive: true }
  const account = {
    ...makeUser(USER_ROLES.FACULTY, departmentId),
    firstName: 'Asha',
    lastName: 'Rao',
    email: 'asha.rao@example.edu',
  }
  const token = createSessionToken(admin)
  let createdDocument

  t.mock.method(User, 'findById', () => modelQuery(admin))
  t.mock.method(User, 'exists', async () => null)
  t.mock.method(Department, 'findOne', async () => department)
  t.mock.method(User, 'create', async (document) => {
    createdDocument = document
    return { ...account, passwordHash: document.passwordHash }
  })

  const response = await request('/api/users', {
    method: 'POST',
    headers: { authorization: `Bearer ${token}` },
    body: JSON.stringify({
      firstName: 'Asha',
      lastName: 'Rao',
      email: 'ASHA.RAO@example.edu',
      password: 'A-strong-password-2026',
      role: USER_ROLES.FACULTY,
      departmentId: departmentId.toString(),
    }),
  })
  const body = await response.json()

  assert.equal(response.status, 201)
  assert.equal(createdDocument.email, 'asha.rao@example.edu')
  assert.notEqual(createdDocument.passwordHash, 'A-strong-password-2026')
  assert.equal(await bcrypt.compare('A-strong-password-2026', createdDocument.passwordHash), true)
  assert.equal(body.user.email, 'asha.rao@example.edu')
  assert.equal('passwordHash' in body.user, false)
})

test('administrator account creation rejects an existing email before creating an account', async (t) => {
  const admin = makeUser(USER_ROLES.ADMIN)
  const token = createSessionToken(admin)
  let departmentLookupCalled = false
  let userCreateCalled = false

  t.mock.method(User, 'findById', () => modelQuery(admin))
  t.mock.method(User, 'exists', async () => ({ _id: new mongoose.Types.ObjectId() }))
  t.mock.method(Department, 'findOne', async () => {
    departmentLookupCalled = true
    return null
  })
  t.mock.method(User, 'create', async () => {
    userCreateCalled = true
  })

  const response = await request('/api/users', {
    method: 'POST',
    headers: { authorization: `Bearer ${token}` },
    body: JSON.stringify({
      firstName: 'Asha',
      lastName: 'Rao',
      email: 'asha.rao@example.edu',
      password: 'A-strong-password-2026',
      role: USER_ROLES.FACULTY,
      departmentId: new mongoose.Types.ObjectId().toString(),
    }),
  })
  const body = await response.json()

  assert.equal(response.status, 409)
  assert.equal(body.error.code, 'EMAIL_ALREADY_IN_USE')
  assert.equal(departmentLookupCalled, false)
  assert.equal(userCreateCalled, false)
})

test('account provisioning rejects the ADMIN role and untrusted browser origins', async (t) => {
  const admin = makeUser(USER_ROLES.ADMIN)
  const token = createSessionToken(admin)
  t.mock.method(User, 'findById', () => modelQuery(admin))

  const invalidRole = await request('/api/users', {
    method: 'POST',
    headers: { authorization: `Bearer ${token}` },
    body: JSON.stringify({
      firstName: 'Other',
      lastName: 'Admin',
      email: 'other.admin@example.edu',
      password: 'A-strong-password-2026',
      role: USER_ROLES.ADMIN,
      departmentId: new mongoose.Types.ObjectId().toString(),
    }),
  })
  const untrustedOrigin = await request('/api/users', {
    method: 'POST',
    headers: {
      authorization: `Bearer ${token}`,
      origin: 'https://untrusted.example',
    },
    body: JSON.stringify({}),
  })
  const invalidRoleBody = await invalidRole.json()
  const untrustedOriginBody = await untrustedOrigin.json()
  const roleEscalation = await request(`/api/users/${new mongoose.Types.ObjectId()}`, {
    method: 'PATCH',
    headers: { authorization: `Bearer ${token}` },
    body: JSON.stringify({ role: USER_ROLES.ADMIN }),
  })

  assert.equal(invalidRole.status, 400)
  assert.equal(invalidRoleBody.error.code, 'VALIDATION_ERROR')
  assert.equal(untrustedOrigin.status, 403)
  assert.equal(untrustedOriginBody.error.code, 'UNTRUSTED_ORIGIN')
  assert.equal(roleEscalation.status, 400)
})

test('malformed JSON receives a client error without exposing the request body', async () => {
  const response = await request('/api/auth/login', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: '{"password":"private',
  })
  const body = await response.json()

  assert.equal(response.status, 400)
  assert.equal(body.error.code, 'INVALID_JSON')
  assert.equal(JSON.stringify(body).includes('private'), false)
})
