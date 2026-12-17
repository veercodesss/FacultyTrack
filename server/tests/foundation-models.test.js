import assert from 'node:assert/strict'
import mongoose from 'mongoose'
import { test } from 'node:test'
import Achievement, { ACHIEVEMENT_CATEGORIES } from '../src/models/achievement.js'
import AuditLog from '../src/models/audit-log.js'
import Department from '../src/models/department.js'
import Fdp from '../src/models/fdp.js'
import Mooc from '../src/models/mooc.js'
import User from '../src/models/user.js'

const facultyId = new mongoose.Types.ObjectId()
const departmentId = new mongoose.Types.ObjectId()
const actorId = new mongoose.Types.ObjectId()

test('department and user foundation fields validate', async () => {
  const department = new Department({
    name: 'Computer Science',
    code: 'CSE',
    description: 'Computer science and engineering',
    status: 'ACTIVE',
  })
  const user = new User({
    firstName: 'Asha',
    lastName: 'Rao',
    email: 'asha@example.edu',
    passwordHash: 'local-test-password-hash',
    role: 'FACULTY',
    department: departmentId,
    accountStatus: 'ACTIVE',
  })

  await department.validate()
  await user.validate()
  assert.equal(department.isActive, true)
  assert.equal(user.accountStatus, 'ACTIVE')
  assert.equal(user.isActive, true)
})

test('FDP validates required references and date ordering', async () => {
  const valid = new Fdp({
    faculty: facultyId,
    department: departmentId,
    title: 'Modern Teaching Practices',
    organizer: 'National Institute',
    programmeType: 'WORKSHOP',
    startDate: new Date('2026-01-10T00:00:00Z'),
    endDate: new Date('2026-01-12T00:00:00Z'),
    duration: 3,
  })
  await valid.validate()
  assert.equal(valid.duration, 3)

  const invalid = new Fdp({
    faculty: facultyId,
    department: departmentId,
    title: 'Invalid FDP',
    organizer: 'Test Institute',
    programmeType: 'OTHER',
    startDate: new Date('2026-02-12T00:00:00Z'),
    endDate: new Date('2026-02-10T00:00:00Z'),
    duration: 2,
  })
  await assert.rejects(invalid.validate(), /End date cannot be before/)
})

test('every achievement category is supported and category details are validated', async () => {
  assert.equal(ACHIEVEMENT_CATEGORIES.length, 9)

  for (const category of ACHIEVEMENT_CATEGORIES) {
    const requiredFields = {
      RESOURCE_PERSON: { topic: 'AI and education', role: 'Speaker', duration: 1 },
      REVIEWER: { journalConferenceName: 'Academic Journal', reviewingRole: 'Peer reviewer' },
      BOS: { departmentBoard: 'Computer Science', membershipRole: 'Member', tenure: '2025-2027' },
      BOE: { examinationBoardDetails: 'Semester examinations', role: 'Examiner', tenure: '2025' },
      AWARDS_AND_RECOGNITION: { awardCategory: 'Teaching excellence' },
      PUBLICATIONS: { publicationType: 'Journal article', journalConference: 'Research Journal', publisher: 'Academic Press', doiOrUrl: 'https://doi.org/10.0000/example', authorRole: 'Corresponding author' },
      PATENTS: { applicationNumber: 'IN-123456', inventors: 'Asha Rao', status: 'Filed' },
      FDP_RESOURCE_CONTRIBUTIONS: { contributionType: 'Resource person', topic: 'Teaching methods', duration: 2 },
      OTHER_ACHIEVEMENTS: { achievementCategory: 'Community engagement' },
    }

    const achievement = new Achievement({
      faculty: facultyId,
      department: departmentId,
      category,
      achievementTitle: 'Verified achievement',
      organization: 'Example Institution',
      achievementDate: new Date('2026-03-01T00:00:00Z'),
      categoryDetails: requiredFields[category],
    })
    await achievement.validate()
  }

  const incomplete = new Achievement({
    faculty: facultyId,
    department: departmentId,
    category: 'PUBLICATIONS',
    achievementTitle: 'Incomplete publication',
    organization: 'Example Institution',
    achievementDate: new Date('2026-03-01T00:00:00Z'),
    categoryDetails: { publicationType: 'Journal' },
  })
  await assert.rejects(incomplete.validate(), /journalConference/)
})

test('MOOC supports faculty and student records with student details', async () => {
  const facultyMooc = new Mooc({
    type: 'FACULTY',
    faculty: facultyId,
    department: departmentId,
    courseName: 'Advanced MERN',
    platform: 'NPTEL',
    duration: 12,
    proctored: true,
    completionDate: new Date('2026-04-15T00:00:00Z'),
  })
  await facultyMooc.validate()
  assert.equal(facultyMooc.studentDetails?.studentName, undefined)

  const studentMooc = new Mooc({
    type: 'STUDENT',
    faculty: facultyId,
    department: departmentId,
    courseName: 'Web Development',
    platform: 'COURSERA',
    duration: 8,
    proctored: false,
    completionDate: new Date('2026-04-20T00:00:00Z'),
    studentDetails: {
      studentName: 'Student One',
      registerNumber: '22CS001',
      department: departmentId,
      semester: 'VI',
      academicYear: '2025-26',
    },
  })
  await studentMooc.validate()
  assert.equal(studentMooc.studentDetails.registerNumber, '22CS001')

  const incompleteStudent = new Mooc({
    type: 'STUDENT',
    faculty: facultyId,
    department: departmentId,
    courseName: 'Incomplete record',
    platform: 'COURSERA',
    duration: 4,
    completionDate: new Date('2026-04-20T00:00:00Z'),
  })
  await assert.rejects(incompleteStudent.validate(), /studentName/)
})

test('document metadata and audit logs validate without storing file bytes', async () => {
  const fdp = new Fdp({
    faculty: facultyId,
    department: departmentId,
    title: 'Documented FDP',
    organizer: 'Training Center',
    programmeType: 'SEMINAR',
    startDate: new Date('2026-05-01T00:00:00Z'),
    endDate: new Date('2026-05-03T00:00:00Z'),
    duration: 3,
    certificate: {
      url: 'https://res.cloudinary.com/example/image/upload/certificate.pdf',
      publicId: 'facultytrack/certificate',
      resourceType: 'raw',
      deliveryType: 'authenticated',
      format: 'pdf',
      bytes: 24000,
    },
  })
  await fdp.validate()
  assert.equal(fdp.certificate.url.startsWith('https://'), true)

  const auditLog = new AuditLog({
    actor: actorId,
    action: 'CREATE',
    resourceType: 'FDP',
    resourceId: new mongoose.Types.ObjectId(),
    department: departmentId,
    metadata: { title: 'Documented FDP' },
  })
  await auditLog.validate()
  assert.equal(auditLog.timestamp instanceof Date, true)
})
