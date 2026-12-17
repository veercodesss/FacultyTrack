import assert from 'node:assert/strict'
import mongoose from 'mongoose'
import { after, afterEach, before, beforeEach, test } from 'node:test'
import app from '../src/app.js'
import { USER_ROLES } from '../src/constants/roles.js'
import Achievement from '../src/models/achievement.js'
import Fdp from '../src/models/fdp.js'
import User from '../src/models/user.js'
import { createSessionToken } from '../src/services/auth-service.js'
import { getContributionScope } from '../src/utils/contribution-scope.js'
import { createFdpSchema } from '../src/validators/fdp-schemas.js'
import { createAchievementSchema } from '../src/validators/achievement-schemas.js'
import { validatePdf } from '../src/middleware/validate-pdf.js'

let server
let apiUrl
const initialDatabaseState = mongoose.connection.readyState
const departmentId = new mongoose.Types.ObjectId()
const facultyId = new mongoose.Types.ObjectId()

function makeUser(role, department = departmentId) {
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

test('FDP and achievement request schemas validate dates and all nine categories', () => {
  const validFdp = createFdpSchema.safeParse({
    title: 'Teaching with technology',
    organizer: 'Academic Institute',
    programmeType: 'WORKSHOP',
    startDate: '2026-03-01',
    endDate: '2026-03-02',
    duration: '2',
  })
  assert.equal(validFdp.success, true)
  assert.equal(createFdpSchema.safeParse({
    title: 'Invalid date range',
    organizer: 'Academic Institute',
    programmeType: 'SEMINAR',
    startDate: '2026-03-02',
    endDate: '2026-03-01',
    duration: '1',
  }).success, false)

  const categoryDetails = {
    RESOURCE_PERSON: { topic: 'Teaching', role: 'Speaker', duration: 1 },
    REVIEWER: { journalConferenceName: 'Academic Journal', reviewingRole: 'Peer reviewer' },
    BOS: { departmentBoard: 'Computing', membershipRole: 'Member', tenure: '2025-27' },
    BOE: { examinationBoardDetails: 'Semester exams', role: 'Examiner', tenure: '2025' },
    AWARDS_AND_RECOGNITION: { awardCategory: 'Teaching' },
    PUBLICATIONS: { publicationType: 'Journal', journalConference: 'Journal', publisher: 'Press', doiOrUrl: '10.1234/example', authorRole: 'Author' },
    PATENTS: { applicationNumber: 'IN-123', inventors: 'A. Rao', status: 'Filed' },
    FDP_RESOURCE_CONTRIBUTIONS: { contributionType: 'Speaker', topic: 'Learning', duration: 2 },
    OTHER_ACHIEVEMENTS: { achievementCategory: 'Service' },
  }

  for (const [category, details] of Object.entries(categoryDetails)) {
    const result = createAchievementSchema.safeParse({
      category,
      achievementTitle: 'Verified contribution',
      organization: 'Academic Institute',
      achievementDate: '2026-03-01',
      categoryDetails: details,
    })
    assert.equal(result.success, true, `${category} should pass its category schema`)
  }

  assert.equal(createAchievementSchema.safeParse({
    category: 'PUBLICATIONS',
    achievementTitle: 'Incomplete publication',
    organization: 'Academic Institute',
    achievementDate: '2026-03-01',
    categoryDetails: { publicationType: 'Journal' },
  }).success, false)
})

test('contribution scopes ignore client ownership and department overrides for faculty', () => {
  const user = makeUser(USER_ROLES.FACULTY)
  const otherId = new mongoose.Types.ObjectId()
  assert.deepEqual(
    getContributionScope(user, { facultyId: otherId, departmentId: otherId }),
    { faculty: facultyId },
  )

  const hod = makeUser(USER_ROLES.HOD, departmentId)
  assert.deepEqual(
    getContributionScope(hod, { facultyId: otherId, departmentId: otherId }),
    { department: departmentId, faculty: otherId },
  )
})

test('HOD list queries always retain the assigned department filter', async (t) => {
  const hod = makeUser(USER_ROLES.HOD, departmentId)
  let observedFilter
  t.mock.method(User, 'findById', () => queryMock(hod))
  t.mock.method(Fdp, 'find', (filter) => {
    observedFilter = filter
    return queryMock([])
  })
  t.mock.method(Fdp, 'countDocuments', async () => 0)

  const requestedFacultyId = new mongoose.Types.ObjectId()
  const response = await request(`/api/fdps?facultyId=${requestedFacultyId}&departmentId=${new mongoose.Types.ObjectId()}`, hod)
  assert.equal(response.status, 200)
  assert.equal(observedFilter.department.toString(), departmentId.toString())
  assert.equal(observedFilter.faculty.toString(), requestedFacultyId.toString())
})

test('ADMIN contribution creation derives the department from the selected active faculty account', async (t) => {
  const admin = makeUser(USER_ROLES.ADMIN)
  const assignedDepartment = new mongoose.Types.ObjectId()
  const selectedFaculty = {
    _id: new mongoose.Types.ObjectId(),
    role: USER_ROLES.FACULTY,
    isActive: true,
    accountStatus: 'ACTIVE',
    department: assignedDepartment,
  }
  let created
  t.mock.method(User, 'findById', () => queryMock(admin))
  t.mock.method(User, 'findOne', async () => selectedFaculty)
  t.mock.method(Fdp, 'create', async (input) => {
    created = input
    return makeRecord({ ...input, _id: new mongoose.Types.ObjectId() })
  })

  const response = await request('/api/fdps', admin, {
    method: 'POST',
    body: JSON.stringify({
      title: 'Institutional FDP',
      organizer: 'Institute',
      programmeType: 'CONFERENCE',
      startDate: '2026-03-01',
      endDate: '2026-03-03',
      duration: 3,
      facultyId: selectedFaculty._id.toString(),
    }),
  })
  assert.equal(response.status, 201)
  assert.equal(created.faculty.toString(), selectedFaculty._id.toString())
  assert.equal(created.department.toString(), assignedDepartment.toString())
})

test('PDF validation rejects MIME spoofing and missing PDF signatures', () => {
  const invalidFiles = [
    { mimetype: 'text/plain', originalname: 'notes.pdf', buffer: Buffer.from('%PDF-1.7\n%%EOF') },
    { mimetype: 'application/pdf', originalname: 'notes.pdf', buffer: Buffer.from('not a PDF') },
    { mimetype: 'application/pdf', originalname: 'notes.pdf', buffer: Buffer.from('%PDF-1.7\ncontent') },
  ]

  for (const file of invalidFiles) {
    let receivedError
    validatePdf({ file }, {}, (error) => { receivedError = error })
    assert.equal(receivedError?.code, 'INVALID_PDF_CONTENT')
  }

  let receivedError
  validatePdf({
    file: {
      mimetype: 'application/pdf',
      originalname: 'certificate.pdf',
      buffer: Buffer.from('%PDF-1.7\nbody\n%%EOF'),
    },
  }, {}, (error) => { receivedError = error })
  assert.equal(receivedError, undefined)
})

test('multipart achievement form parses category details and rejects invalid PDF bytes', async (t) => {
  const user = makeUser(USER_ROLES.FACULTY)
  let created
  t.mock.method(User, 'findById', () => queryMock(user))
  t.mock.method(Achievement, 'create', async (input) => {
    created = input
    return makeRecord({ ...input, _id: new mongoose.Types.ObjectId() })
  })

  const form = new FormData()
  form.append('category', 'REVIEWER')
  form.append('achievementTitle', 'Review work')
  form.append('organization', 'Journal publisher')
  form.append('achievementDate', '2026-03-01')
  form.append('categoryDetails', JSON.stringify({
    journalConferenceName: 'Academic Journal',
    reviewingRole: 'Peer reviewer',
  }))

  const formResponse = await request('/api/achievements', user, { method: 'POST', body: form })
  assert.equal(formResponse.status, 201)
  assert.equal(created.categoryDetails.journalConferenceName, 'Academic Journal')

  const invalidPdfForm = new FormData()
  invalidPdfForm.append('title', 'Certificate attached')
  invalidPdfForm.append('organizer', 'Institute')
  invalidPdfForm.append('programmeType', 'WORKSHOP')
  invalidPdfForm.append('startDate', '2026-03-01')
  invalidPdfForm.append('endDate', '2026-03-02')
  invalidPdfForm.append('duration', '2')
  invalidPdfForm.append(
    'certificate',
    new Blob(['not a PDF'], { type: 'application/pdf' }),
    'certificate.pdf',
  )

  const pdfResponse = await request('/api/fdps', user, { method: 'POST', body: invalidPdfForm })
  assert.equal(pdfResponse.status, 400)
  assert.equal((await pdfResponse.json()).error.code, 'INVALID_PDF_CONTENT')
})

test('faculty can create, read, update, and delete only their own FDP records', async (t) => {
  const user = makeUser(USER_ROLES.FACULTY)
  const recordId = new mongoose.Types.ObjectId()
  const record = makeRecord({
    _id: recordId,
    faculty: user._id,
    department: departmentId,
    title: 'Original FDP',
    organizer: 'Institute',
    programmeType: 'WORKSHOP',
    startDate: new Date('2026-03-01'),
    endDate: new Date('2026-03-02'),
    duration: 2,
  })
  let created

  t.mock.method(User, 'findById', () => queryMock(user))
  t.mock.method(Fdp, 'create', async (input) => {
    created = input
    return makeRecord({ ...input, _id: recordId })
  })
  t.mock.method(Fdp, 'find', () => queryMock([record]))
  t.mock.method(Fdp, 'countDocuments', async () => 1)
  t.mock.method(Fdp, 'findById', () => queryMock(record))

  const createResponse = await request('/api/fdps', user, {
    method: 'POST',
    body: JSON.stringify({
      title: 'New FDP',
      organizer: 'Institute',
      programmeType: 'WORKSHOP',
      startDate: '2026-03-01',
      endDate: '2026-03-02',
      duration: 2,
      facultyId: new mongoose.Types.ObjectId().toString(),
    }),
  })
  assert.equal(createResponse.status, 201)
  assert.equal(created.faculty.toString(), user._id.toString())
  assert.equal(created.department.toString(), departmentId.toString())

  const listResponse = await request(
    `/api/fdps?facultyId=${new mongoose.Types.ObjectId()}&departmentId=${new mongoose.Types.ObjectId()}`,
    user,
  )
  assert.equal(listResponse.status, 200)
  assert.equal((await listResponse.json()).total, 1)

  const detailResponse = await request(`/api/fdps/${recordId}`, user)
  assert.equal(detailResponse.status, 200)

  const updateResponse = await request(`/api/fdps/${recordId}`, user, {
    method: 'PATCH',
    body: JSON.stringify({
      title: 'Updated FDP',
      organizer: 'Institute',
      programmeType: 'SEMINAR',
      startDate: '2026-03-01',
      endDate: '2026-03-02',
      duration: 2,
    }),
  })
  assert.equal(updateResponse.status, 200)
  assert.equal(record.title, 'Updated FDP')

  const deleteResponse = await request(`/api/fdps/${recordId}`, user, { method: 'DELETE' })
  assert.equal(deleteResponse.status, 200)
  assert.equal(record.deleted, true)
})

test('HOD access rejects FDP records from another department', async (t) => {
  const hod = makeUser(USER_ROLES.HOD, departmentId)
  const foreignRecord = makeRecord({
    _id: new mongoose.Types.ObjectId(),
    faculty: new mongoose.Types.ObjectId(),
    department: new mongoose.Types.ObjectId(),
  })
  t.mock.method(User, 'findById', () => queryMock(hod))
  t.mock.method(Fdp, 'findById', () => queryMock(foreignRecord))

  const response = await request(`/api/fdps/${foreignRecord._id}`, hod)
  assert.equal(response.status, 404)
})

test('achievement CRUD uses the common category model and scoped owner', async (t) => {
  const user = makeUser(USER_ROLES.FACULTY)
  const recordId = new mongoose.Types.ObjectId()
  const record = makeRecord({
    _id: recordId,
    faculty: user._id,
    department: departmentId,
    category: 'REVIEWER',
    achievementTitle: 'Reviewing contribution',
    organization: 'Academic Journal',
    achievementDate: new Date('2026-03-01'),
    categoryDetails: { journalConferenceName: 'Academic Journal', reviewingRole: 'Peer reviewer' },
  })
  let created

  t.mock.method(User, 'findById', () => queryMock(user))
  t.mock.method(Achievement, 'create', async (input) => {
    created = input
    return makeRecord({ ...input, _id: recordId })
  })
  t.mock.method(Achievement, 'find', () => queryMock([record]))
  t.mock.method(Achievement, 'countDocuments', async () => 1)
  t.mock.method(Achievement, 'findById', () => queryMock(record))

  const body = {
    category: 'REVIEWER',
    achievementTitle: 'Reviewed research',
    organization: 'Academic Journal',
    achievementDate: '2026-03-01',
    categoryDetails: { journalConferenceName: 'Academic Journal', reviewingRole: 'Peer reviewer' },
    facultyId: new mongoose.Types.ObjectId().toString(),
  }
  const createResponse = await request('/api/achievements', user, {
    method: 'POST',
    body: JSON.stringify(body),
  })
  assert.equal(createResponse.status, 201)
  assert.equal(created.faculty.toString(), user._id.toString())

  const listResponse = await request('/api/achievements', user)
  assert.equal(listResponse.status, 200)

  const detailResponse = await request(`/api/achievements/${recordId}`, user)
  assert.equal(detailResponse.status, 200)

  const updateResponse = await request(`/api/achievements/${recordId}`, user, {
    method: 'PATCH',
    body: JSON.stringify({ ...body, facultyId: undefined, achievementTitle: 'Updated review' }),
  })
  assert.equal(updateResponse.status, 200)
  assert.equal(record.achievementTitle, 'Updated review')

  const deleteResponse = await request(`/api/achievements/${recordId}`, user, { method: 'DELETE' })
  assert.equal(deleteResponse.status, 200)
  assert.equal(record.deleted, true)
})
