import { listAchievementRecords } from '../services/achievement-service.js'
import { listFdpRecords } from '../services/fdp-service.js'
import { listMoocRecords } from '../services/mooc-service.js'

function stripDocumentUrl(record) {
  const result = record.toObject()
  delete result.__v
  const documentField = result.certificate ? 'certificate' : 'supportingDocument'
  if (result[documentField]) {
    result[documentField] = {
      available: true,
      format: result[documentField].format,
      bytes: result[documentField].bytes,
      uploadedAt: result[documentField].uploadedAt,
    }
  }
  return result
}

function serializeRows(rows, type) {
  return rows.map((record) => ({
    recordType: type === 'MOOC'
      ? record.type === 'STUDENT' ? 'STUDENT_MOOC' : 'FACULTY_MOOC'
      : type,
    ...stripDocumentUrl(record),
  }))
}

export async function getReport(req, res) {
  const { type, ...filters } = req.validatedQuery
  const fdpFilters = {
    q: filters.q,
    facultyId: filters.facultyId,
    departmentId: filters.departmentId,
    programmeType: filters.programmeType,
    startDateFrom: filters.dateFrom,
    startDateTo: filters.dateTo,
    page: filters.page,
    limit: filters.limit,
  }
  const achievementFilters = {
    q: filters.q,
    facultyId: filters.facultyId,
    departmentId: filters.departmentId,
    category: filters.category,
    dateFrom: filters.dateFrom,
    dateTo: filters.dateTo,
    page: filters.page,
    limit: filters.limit,
  }
  const moocBaseFilters = {
    q: filters.q,
    facultyId: filters.facultyId,
    departmentId: filters.departmentId,
    platform: filters.platform,
    courseName: filters.courseName,
    studentName: filters.studentName,
    usn: filters.usn,
    semester: filters.semester,
    studentDepartmentId: filters.studentDepartmentId,
    dateFrom: filters.dateFrom,
    dateTo: filters.dateTo,
    page: filters.page,
    limit: filters.limit,
  }

  const requests = type === 'FDP'
    ? [listFdpRecords(req.user, fdpFilters)]
    : type === 'ACHIEVEMENT'
      ? [listAchievementRecords(req.user, achievementFilters)]
      : type === 'FACULTY_MOOC'
        ? [listMoocRecords(req.user, { ...moocBaseFilters, type: 'FACULTY' })]
        : type === 'STUDENT_MOOC'
          ? [listMoocRecords(req.user, { ...moocBaseFilters, type: 'STUDENT' })]
          : [
            listFdpRecords(req.user, fdpFilters),
            listAchievementRecords(req.user, achievementFilters),
            listMoocRecords(req.user, moocBaseFilters),
          ]
  const results = await Promise.all(requests)
  const types = type === 'COMBINED'
    ? ['FDP', 'ACHIEVEMENT', 'MOOC']
    : [type]
  const records = results.flatMap((result, index) => (
    serializeRows(result.records, types[index])
  ))
  const total = results.reduce((sum, result) => sum + result.total, 0)

  res.status(200).json({
    reportType: type,
    generatedAt: new Date().toISOString(),
    total,
    page: filters.page,
    limit: filters.limit,
    records: records.sort((a, b) => {
      const dateA = a.completionDate ?? a.achievementDate ?? a.startDate ?? 0
      const dateB = b.completionDate ?? b.achievementDate ?? b.startDate ?? 0
      return new Date(dateB) - new Date(dateA)
    }),
  })
}
