import Achievement from '../models/achievement.js'
import Department from '../models/department.js'
import Fdp from '../models/fdp.js'
import Mooc from '../models/mooc.js'
import User from '../models/user.js'
import { ACHIEVEMENT_CATEGORY_VALUES } from '../constants/achievement-categories.js'
import { USER_ROLES } from '../constants/roles.js'
import { getContributionScope } from '../utils/contribution-scope.js'

function populateRecent(query, extraPath) {
  let populated = query
    .populate('faculty', 'firstName lastName email')
    .populate('department', 'name code')
  if (extraPath) populated = populated.populate(extraPath, 'name code')
  return populated
}

function toRecent(record, type, title, date) {
  return {
    id: record._id.toString(),
    type,
    title,
    date,
    faculty: record.faculty,
    department: record.department,
  }
}

async function getDepartmentStatistics() {
  const [departments, users, fdpRows, achievementRows, moocRows] = await Promise.all([
    Department.find({ isActive: true }).select('name code').sort({ name: 1 }),
    User.aggregate([
      { $match: { isActive: true, department: { $ne: null } } },
      {
        $group: {
          _id: '$department',
          faculty: { $sum: { $cond: [{ $eq: ['$role', USER_ROLES.FACULTY] }, 1, 0] } },
          hods: { $sum: { $cond: [{ $eq: ['$role', USER_ROLES.HOD] }, 1, 0] } },
        },
      },
    ]),
    Fdp.aggregate([{ $group: { _id: '$department', count: { $sum: 1 } } }]),
    Achievement.aggregate([{ $group: { _id: '$department', count: { $sum: 1 } } }]),
    Mooc.aggregate([
      {
        $group: {
          _id: '$department',
          facultyMoocs: { $sum: { $cond: [{ $eq: ['$type', 'FACULTY'] }, 1, 0] } },
          studentMoocs: { $sum: { $cond: [{ $eq: ['$type', 'STUDENT'] }, 1, 0] } },
        },
      },
    ]),
  ])
  const stats = new Map()
  for (const department of departments) {
    stats.set(department._id.toString(), {
      department,
      faculty: 0,
      hods: 0,
      fdps: 0,
      achievements: 0,
      facultyMoocs: 0,
      studentMoocs: 0,
    })
  }
  for (const row of users) {
    const item = stats.get(row._id.toString())
    if (item) Object.assign(item, { faculty: row.faculty, hods: row.hods })
  }
  for (const row of fdpRows) {
    const item = stats.get(row._id.toString())
    if (item) item.fdps = row.count
  }
  for (const row of achievementRows) {
    const item = stats.get(row._id.toString())
    if (item) item.achievements = row.count
  }
  for (const row of moocRows) {
    const item = stats.get(row._id.toString())
    if (item) Object.assign(item, {
      facultyMoocs: row.facultyMoocs,
      studentMoocs: row.studentMoocs,
    })
  }
  return [...stats.values()]
}

export async function getDashboardData(user) {
  const scope = getContributionScope(user)
  const admin = user.role === USER_ROLES.ADMIN
  const departmentId = scope.department
  const [facultyCount, hodCount, departmentCount, fdps, achievements, facultyMoocs, studentMoocs, categoryCounts, fdpRecent, achievementRecent, moocRecent, departmentStats] = await Promise.all([
    admin || user.role === USER_ROLES.HOD
      ? User.countDocuments({ ...(departmentId ? { department: departmentId } : {}), role: USER_ROLES.FACULTY, isActive: true })
      : Promise.resolve(1),
    admin
      ? User.countDocuments({ role: USER_ROLES.HOD, isActive: true })
      : Promise.resolve(0),
    admin
      ? Department.countDocuments({ isActive: true })
      : Promise.resolve(user.role === USER_ROLES.HOD ? 1 : 0),
    Fdp.countDocuments(scope),
    Achievement.countDocuments(scope),
    Mooc.countDocuments({ ...scope, type: 'FACULTY' }),
    Mooc.countDocuments({ ...scope, type: 'STUDENT' }),
    Achievement.aggregate([
      { $match: scope },
      { $group: { _id: '$category', count: { $sum: 1 } } },
      { $sort: { _id: 1 } },
    ]),
    populateRecent(Fdp.find(scope), null)
      .sort({ startDate: -1 })
      .limit(10),
    populateRecent(Achievement.find(scope), null)
      .sort({ achievementDate: -1 })
      .limit(10),
    populateRecent(Mooc.find(scope), 'studentDetails.department')
      .sort({ completionDate: -1 })
      .limit(10),
    admin ? getDepartmentStatistics() : Promise.resolve([]),
  ])

  const recentContributions = [
    ...fdpRecent.map((record) => toRecent(record, 'FDP', record.title, record.startDate)),
    ...achievementRecent.map((record) => toRecent(record, 'ACHIEVEMENT', record.achievementTitle, record.achievementDate)),
    ...moocRecent.map((record) => toRecent(
      record,
      record.type === 'STUDENT' ? 'STUDENT_MOOC' : 'FACULTY_MOOC',
      record.type === 'STUDENT'
        ? `${record.studentDetails.studentName} · ${record.courseName}`
        : record.courseName,
      record.completionDate,
    )),
  ].sort((a, b) => new Date(b.date) - new Date(a.date)).slice(0, 10)

  const categoriesByValue = new Map(categoryCounts.map((item) => [item._id, item.count]))
  return {
    counts: {
      departments: departmentCount,
      faculty: facultyCount,
      hods: hodCount,
      fdps,
      achievements,
      facultyMoocs,
      studentMoocs,
    },
    achievementCategoryCounts: ACHIEVEMENT_CATEGORY_VALUES.map((category) => ({
      _id: category,
      count: categoriesByValue.get(category) ?? 0,
    })),
    recentContributions,
    departmentStats,
  }
}
