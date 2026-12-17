import assert from 'node:assert/strict'
import mongoose from 'mongoose'
import { after, afterEach, before, beforeEach, test } from 'node:test'
import app from '../src/app.js'
import Achievement from '../src/models/achievement.js'
import Fdp from '../src/models/fdp.js'
import { USER_ROLES } from '../src/constants/roles.js'
import Mooc from '../src/models/mooc.js'
import Department from '../src/models/department.js'
import User from '../src/models/user.js'
import { createSessionToken } from '../src/services/auth-service.js'
import { createMoocSchema } from '../src/validators/mooc-schemas.js'

let server
let apiUrl
const initialDatabaseState = mongoose.connection.readyState
const facultyId = new mongoose.Types.ObjectId()
const facultyDepartmentId = new mongoose.Types.ObjectId()
const studentDepartmentId = new mongoose.Types.ObjectId()

function makeUser(role, department = facultyDepartmentId) {
  return {
    _id: facultyId,
    role,
    department: role === USER_ROLES.ADMIN ? null : department,
    isActive: true,
    tokenVersion: 0,
  }
}

function queryMock(value) {
  return {
    populate() { return this },
    sort() { return this },
    skip() { return this },
    limit() { return this },
    select() { return this },
    then(resolve, reject) {
      return Promise.resolve(value).then(resolve, reject)
    },
  }
}

function makeRecord(fields) {
  return {
    ...fields,
    async populate() { return this },
    async save() { return this },
    async deleteOne() { this.deleted = true },
    toObject() {
      const { deleted, ...result } = this
      return result
    },
  }
}

async function request(path, user, options = {}) {
  const isFormData = typeof FormData !== 'undefined' && options.body instanceof FormData
  return fetch(`${apiUrl}${path}`, {
    ...options,
    headers: {
      authorization: `Bearer ${createSessionToken(user)}`,
      ...(options.body && !isFormData ? { 'content-type': 'application/json' } : {}),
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

test('MOOC schemas validate independent sections and required student associations', () => {
  const facultyMooc = createMoocSchema.safeParse({
    type: 'FACULTY',
    courseName: 'Cloud engineering',
    platform: 'NPTEL',
    duration: '20',
    proctored: 'true',
    completionDate: '2026-10-12',
  })
  assert.equal(facultyMooc.success, true)
  assert.equal(facultyMooc.data.proctored, true)

  const studentMooc = createMoocSchema.safeParse({
    type: 'STUDENT',
    courseName: 'Web programming',
    platform: 'COURSERA',
    duration: '8',
    proctored: 'false',
    completionDate: '2026-11-02',
    studentDetails: {
      studentName: 'Student One',
      registerNumber: '1AB23CS001',
      departmentId: studentDepartmentId.toString(),
      semester: 'V',
      academicYear: '2026-27',
    },
  })
  assert.equal(studentMooc.success, true)
  assert.equal(studentMooc.data.studentDetails.departmentId, studentDepartmentId.toString())
  assert.equal(createMoocSchema.safeParse({
    type: 'STUDENT',
    courseName: 'Incomplete course',
    platform: 'OTHER',
    duration: '4',
    completionDate: '2026-11-02',
    studentDetails: {
      studentName: 'Student One',
      registerNumber: '1AB23CS001',
      departmentId: studentDepartmentId.toString(),
      semester: 'V',
    },
  }).success, false)
})

test('faculty MOOC CRUD scopes ownership to the signed-in faculty', async (t) => {
  const user = makeUser(USER_ROLES.FACULTY)
  const recordId = new mongoose.Types.ObjectId()
  const record = makeRecord({
    _id: recordId,
    type: 'FACULTY',
    faculty: user._id,
    department: facultyDepartmentId,
    courseName: 'Original course',
    platform: 'NPTEL',
    duration: 12,
    proctored: true,
    completionDate: new Date('2026-10-12'),
  })
  let created
  let listFilter

  t.mock.method(User, 'findById', () => queryMock(user))
  t.mock.method(Mooc, 'create', async (input) => {
    created = input
    return makeRecord({ ...input, _id: recordId })
  })
  t.mock.method(Mooc, 'find', (filter) => {
    listFilter = filter
    return queryMock([record])
  })
  t.mock.method(Mooc, 'countDocuments', async () => 1)
  t.mock.method(Mooc, 'findById', () => queryMock(record))

  const createResponse = await request('/api/moocs', user, {
    method: 'POST',
    body: JSON.stringify({
      type: 'FACULTY',
      courseName: 'Course submitted',
      platform: 'SWAYAM',
      duration: 10,
      proctored: false,
      completionDate: '2026-10-12',
      facultyId: new mongoose.Types.ObjectId().toString(),
    }),
  })
  assert.equal(createResponse.status, 201)
  assert.equal(created.faculty.toString(), user._id.toString())
  assert.equal(created.department.toString(), facultyDepartmentId.toString())

  const listResponse = await request('/api/moocs?type=FACULTY&courseName=Cloud', user)
  assert.equal(listResponse.status, 200)
  assert.equal((await listResponse.json()).total, 1)
  assert.equal(listFilter.faculty.toString(), user._id.toString())
  assert.equal(listFilter.type, 'FACULTY')
  assert.equal(listFilter.courseName.source, 'Cloud')

  const updateResponse = await request(`/api/moocs/${recordId}`, user, {
    method: 'PATCH',
    body: JSON.stringify({
      type: 'FACULTY',
      courseName: 'Updated course',
      platform: 'COURSERA',
      duration: 15,
      proctored: false,
      completionDate: '2026-10-12',
    }),
  })
  assert.equal(updateResponse.status, 200)
  assert.equal(record.courseName, 'Updated course')

  const detailResponse = await request(`/api/moocs/${recordId}`, user)
  assert.equal(detailResponse.status, 200)
  const deleteResponse = await request(`/api/moocs/${recordId}`, user, { method: 'DELETE' })
  assert.equal(deleteResponse.status, 200)
  assert.equal(record.deleted, true)
})

test('student MOOC CRUD keeps faculty and department associations server-derived', async (t) => {
  const user = makeUser(USER_ROLES.FACULTY)
  const recordId = new mongoose.Types.ObjectId()
  const record = makeRecord({
    _id: recordId,
    type: 'STUDENT',
    faculty: user._id,
    department: facultyDepartmentId,
    courseName: 'Student course',
    platform: 'COURSERA',
    duration: 8,
    proctored: false,
    completionDate: new Date('2026-11-02'),
    studentDetails: {
      studentName: 'Student One',
      registerNumber: '1AB23CS001',
      department: studentDepartmentId,
      semester: 'V',
      academicYear: '2026-27',
    },
  })
  let created
  let listFilter

  t.mock.method(User, 'findById', () => queryMock(user))
  t.mock.method(Department, 'exists', async () => ({ _id: studentDepartmentId }))
  t.mock.method(Mooc, 'create', async (input) => {
    created = input
    return makeRecord({ ...input, _id: recordId })
  })
  t.mock.method(Mooc, 'find', (filter) => {
    listFilter = filter
    return queryMock([record])
  })
  t.mock.method(Mooc, 'countDocuments', async () => 1)
  t.mock.method(Mooc, 'findById', () => queryMock(record))

  const form = new FormData()
  form.append('type', 'STUDENT')
  form.append('courseName', 'Student certification')
  form.append('platform', 'COURSERA')
  form.append('duration', '8')
  form.append('proctored', 'false')
  form.append('completionDate', '2026-11-02')
  form.append('studentDetails', JSON.stringify({
    studentName: 'Student One',
    registerNumber: '1AB23CS001',
    departmentId: studentDepartmentId.toString(),
    semester: 'V',
    academicYear: '2026-27',
  }))

  const createResponse = await request('/api/moocs', user, { method: 'POST', body: form })
  assert.equal(createResponse.status, 201)
  assert.equal(created.faculty.toString(), user._id.toString())
  assert.equal(created.department.toString(), facultyDepartmentId.toString())
  assert.equal(created.studentDetails.department.toString(), studentDepartmentId.toString())

  const listResponse = await request('/api/moocs?type=STUDENT&usn=1AB23CS001&semester=V', user)
  assert.equal(listResponse.status, 200)
  assert.equal(listFilter.type, 'STUDENT')
  assert.equal(listFilter['studentDetails.registerNumber'].source, '1AB23CS001')
  assert.equal(listFilter['studentDetails.semester'], 'V')

  const updatedDetails = {
    studentName: 'Student Updated',
    registerNumber: '1AB23CS001',
    departmentId: studentDepartmentId.toString(),
    semester: 'VI',
  }
  const updateResponse = await request(`/api/moocs/${recordId}`, user, {
    method: 'PATCH',
    body: JSON.stringify({
      type: 'STUDENT',
      courseName: 'Student certification',
      platform: 'COURSERA',
      duration: 9,
      proctored: true,
      completionDate: '2026-11-02',
      studentDetails: updatedDetails,
    }),
  })
  assert.equal(updateResponse.status, 200)
  assert.equal(record.studentDetails.semester, 'VI')

  const deleteResponse = await request(`/api/moocs/${recordId}`, user, { method: 'DELETE' })
  assert.equal(deleteResponse.status, 200)
  assert.equal(record.deleted, true)
})

test('HOD MOOC access rejects records outside the assigned department', async (t) => {
  const hod = makeUser(USER_ROLES.HOD, facultyDepartmentId)
  const foreignRecord = makeRecord({
    _id: new mongoose.Types.ObjectId(),
    type: 'STUDENT',
    faculty: new mongoose.Types.ObjectId(),
    department: new mongoose.Types.ObjectId(),
  })
  t.mock.method(User, 'findById', () => queryMock(hod))
  t.mock.method(Mooc, 'findById', () => queryMock(foreignRecord))

  const response = await request(`/api/moocs/${foreignRecord._id}`, hod)
  assert.equal(response.status, 404)
})

test('ADMIN cannot submit a student MOOC in place of its submitting faculty member', async (t) => {
  const admin = makeUser(USER_ROLES.ADMIN)
  t.mock.method(User, 'findById', () => queryMock(admin))

  const response = await request('/api/moocs', admin, {
    method: 'POST',
    body: JSON.stringify({
      type: 'STUDENT',
      courseName: 'Student course',
      platform: 'NPTEL',
      duration: 5,
      proctored: false,
      completionDate: '2026-11-02',
      studentDetails: {
        studentName: 'Student One',
        registerNumber: '1AB23CS001',
        departmentId: studentDepartmentId.toString(),
        semester: 'V',
      },
    }),
  })

  assert.equal(response.status, 403)
  assert.equal((await response.json()).error.code, 'STUDENT_MOOC_FACULTY_ONLY')
})

test('faculty dashboard aggregates only the signed-in faculty contribution totals', async (t) => {
  const user = makeUser(USER_ROLES.FACULTY)
  const scopes = []
  t.mock.method(User, 'findById', () => queryMock(user))
  t.mock.method(Fdp, 'countDocuments', async (filter) => {
    scopes.push(filter)
    return 2
  })
  t.mock.method(Achievement, 'countDocuments', async (filter) => {
    scopes.push(filter)
    return 3
  })
  t.mock.method(Achievement, 'aggregate', async () => [{ _id: 'PATENTS', count: 3 }])
  t.mock.method(Mooc, 'countDocuments', async (filter) => {
    scopes.push(filter)
    return filter.type === 'FACULTY' ? 4 : 5
  })
  t.mock.method(Fdp, 'find', () => queryMock([]))
  t.mock.method(Achievement, 'find', () => queryMock([]))
  t.mock.method(Mooc, 'find', () => queryMock([]))

  const response = await request('/api/dashboard', user)
  const dashboard = await response.json()

  assert.equal(response.status, 200)
  assert.deepEqual(dashboard.counts, {
    departments: 0,
    faculty: 1,
    hods: 0,
    fdps: 2,
    achievements: 3,
    facultyMoocs: 4,
    studentMoocs: 5,
  })
  assert.ok(scopes.every((filter) => filter.faculty.toString() === user._id.toString()))
  assert.equal(dashboard.achievementCategoryCounts.length, 9)
})

test('HOD dashboard counts stay within the authenticated department', async (t) => {
  const hod = makeUser(USER_ROLES.HOD, facultyDepartmentId)
  let facultyFilter
  let contributionFilters = []
  t.mock.method(User, 'findById', () => queryMock(hod))
  t.mock.method(User, 'countDocuments', async (filter) => {
    facultyFilter = filter
    return 6
  })
  t.mock.method(Fdp, 'countDocuments', async (filter) => {
    contributionFilters.push(filter)
    return 7
  })
  t.mock.method(Achievement, 'countDocuments', async (filter) => {
    contributionFilters.push(filter)
    return 8
  })
  t.mock.method(Achievement, 'aggregate', async () => [])
  t.mock.method(Mooc, 'countDocuments', async (filter) => {
    contributionFilters.push(filter)
    return filter.type === 'FACULTY' ? 9 : 10
  })
  t.mock.method(Fdp, 'find', () => queryMock([]))
  t.mock.method(Achievement, 'find', () => queryMock([]))
  t.mock.method(Mooc, 'find', () => queryMock([]))

  const response = await request('/api/dashboard', hod)
  const dashboard = await response.json()

  assert.equal(response.status, 200)
  assert.equal(dashboard.counts.faculty, 6)
  assert.equal(dashboard.counts.fdps, 7)
  assert.equal(dashboard.counts.achievements, 8)
  assert.equal(dashboard.counts.facultyMoocs, 9)
  assert.equal(dashboard.counts.studentMoocs, 10)
  assert.equal(facultyFilter.department.toString(), facultyDepartmentId.toString())
  assert.ok(contributionFilters.every((filter) => filter.department.toString() === facultyDepartmentId.toString()))
})

test('ADMIN dashboard returns institution totals and department aggregates', async (t) => {
  const admin = makeUser(USER_ROLES.ADMIN)
  t.mock.method(User, 'findById', () => queryMock(admin))
  t.mock.method(User, 'countDocuments', async (filter) => filter.role === 'FACULTY' ? 11 : 2)
  t.mock.method(User, 'aggregate', async () => [])
  t.mock.method(Department, 'countDocuments', async () => 3)
  t.mock.method(Department, 'find', () => queryMock([]))
  t.mock.method(Fdp, 'countDocuments', async () => 4)
  t.mock.method(Achievement, 'countDocuments', async () => 5)
  t.mock.method(Achievement, 'aggregate', async () => [])
  t.mock.method(Mooc, 'countDocuments', async (filter) => filter.type === 'FACULTY' ? 6 : 7)
  t.mock.method(Fdp, 'aggregate', async () => [])
  t.mock.method(Mooc, 'aggregate', async () => [])
  t.mock.method(Fdp, 'find', () => queryMock([]))
  t.mock.method(Achievement, 'find', () => queryMock([]))
  t.mock.method(Mooc, 'find', () => queryMock([]))

  const response = await request('/api/dashboard', admin)
  const dashboard = await response.json()

  assert.equal(response.status, 200)
  assert.deepEqual(dashboard.counts, {
    departments: 3,
    faculty: 11,
    hods: 2,
    fdps: 4,
    achievements: 5,
    facultyMoocs: 6,
    studentMoocs: 7,
  })
  assert.deepEqual(dashboard.departmentStats, [])
})

test('MOOC reports preserve scope and redact Cloudinary identifiers and URLs', async (t) => {
  const user = makeUser(USER_ROLES.FACULTY)
  const record = makeRecord({
    _id: new mongoose.Types.ObjectId(),
    type: 'FACULTY',
    faculty: { _id: user._id, firstName: 'Faculty', lastName: 'One', email: 'faculty@example.edu' },
    department: { _id: facultyDepartmentId, name: 'Computing', code: 'CSE' },
    courseName: 'Reported course',
    platform: 'NPTEL',
    duration: 10,
    completionDate: new Date('2026-11-02'),
    certificate: {
      url: 'https://private.example/certificate.pdf',
      publicId: 'private/course-certificate',
      format: 'pdf',
      bytes: 3000,
      uploadedAt: new Date('2026-11-03'),
    },
  })
  let observedFilter
  t.mock.method(User, 'findById', () => queryMock(user))
  t.mock.method(Mooc, 'find', (filter) => {
    observedFilter = filter
    return queryMock([record])
  })
  t.mock.method(Mooc, 'countDocuments', async () => 1)

  const response = await request('/api/reports?type=FACULTY_MOOC', user)
  const report = await response.json()

  assert.equal(response.status, 200)
  assert.equal(report.total, 1)
  assert.equal(report.records[0].recordType, 'FACULTY_MOOC')
  assert.equal(report.records[0].certificate.available, true)
  assert.equal('url' in report.records[0].certificate, false)
  assert.equal('publicId' in report.records[0].certificate, false)
  assert.equal(observedFilter.faculty.toString(), user._id.toString())
  assert.equal(observedFilter.type, 'FACULTY')
})
