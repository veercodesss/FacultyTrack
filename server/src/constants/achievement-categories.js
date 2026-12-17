export const ACHIEVEMENT_CATEGORY_DETAILS = Object.freeze({
  RESOURCE_PERSON: {
    label: 'Resource Person',
    required: ['topic', 'role', 'duration'],
    fields: ['topic', 'role', 'duration'],
  },
  REVIEWER: {
    label: 'Reviewer',
    required: ['journalConferenceName', 'reviewingRole'],
    fields: ['journalConferenceName', 'reviewingRole'],
  },
  BOS: {
    label: 'Board of Studies',
    required: ['departmentBoard', 'membershipRole', 'tenure'],
    fields: ['departmentBoard', 'membershipRole', 'tenure'],
  },
  BOE: {
    label: 'Board of Examiners',
    required: ['examinationBoardDetails', 'role', 'tenure'],
    fields: ['examinationBoardDetails', 'role', 'tenure'],
  },
  AWARDS_AND_RECOGNITION: {
    label: 'Awards and Recognition',
    required: ['awardCategory'],
    fields: ['awardCategory'],
  },
  PUBLICATIONS: {
    label: 'Publications',
    required: ['publicationType', 'journalConference', 'publisher', 'doiOrUrl', 'authorRole'],
    fields: ['publicationType', 'journalConference', 'publisher', 'doiOrUrl', 'authorRole'],
  },
  PATENTS: {
    label: 'Patents',
    required: ['applicationNumber', 'inventors', 'status'],
    fields: ['applicationNumber', 'inventors', 'status', 'grantDate'],
  },
  FDP_RESOURCE_CONTRIBUTIONS: {
    label: 'FDP Resource Contributions',
    required: ['contributionType', 'topic', 'duration'],
    fields: ['contributionType', 'topic', 'duration'],
  },
  OTHER_ACHIEVEMENTS: {
    label: 'Other Achievements',
    required: ['achievementCategory'],
    fields: ['achievementCategory'],
  },
})

export const ACHIEVEMENT_CATEGORY_VALUES = Object.freeze(
  Object.keys(ACHIEVEMENT_CATEGORY_DETAILS),
)

export const ACHIEVEMENT_CATEGORY_DATE_FIELDS = Object.freeze({
  PATENTS: ['grantDate'],
})
