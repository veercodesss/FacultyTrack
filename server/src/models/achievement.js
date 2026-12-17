import mongoose from 'mongoose'
import {
  ACHIEVEMENT_CATEGORY_DETAILS,
  ACHIEVEMENT_CATEGORY_VALUES,
} from '../constants/achievement-categories.js'
import { documentReferenceSchema } from './document-reference.js'

export const ACHIEVEMENT_CATEGORIES = ACHIEVEMENT_CATEGORY_VALUES

const achievementSchema = new mongoose.Schema({
  faculty: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
    index: true,
  },
  department: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Department',
    required: true,
    index: true,
  },
  category: {
    type: String,
    required: true,
    enum: ACHIEVEMENT_CATEGORIES,
  },
  achievementTitle: {
    type: String,
    required: true,
    trim: true,
    maxlength: 300,
  },
  description: {
    type: String,
    trim: true,
    maxlength: 3000,
    default: '',
  },
  organization: {
    type: String,
    required: true,
    trim: true,
    maxlength: 200,
  },
  achievementDate: {
    type: Date,
    required: true,
  },
  categoryDetails: {
    type: mongoose.Schema.Types.Mixed,
    default: {},
  },
  supportingDocument: {
    type: documentReferenceSchema,
    default: undefined,
  },
}, {
  timestamps: true,
  toJSON: {
    transform(_document, result) {
      delete result.__v
      return result
    },
  },
})

achievementSchema.pre('validate', function validateCategoryDetails() {
  if (!this.categoryDetails || typeof this.categoryDetails !== 'object' || Array.isArray(this.categoryDetails)) {
    this.invalidate('categoryDetails', 'Category-specific details must be an object.')
    return
  }

  const details = ACHIEVEMENT_CATEGORY_DETAILS[this.category]
  if (!details) {
    this.invalidate('category', 'Choose a supported achievement category.')
    return
  }

  const unknownFields = Object.keys(this.categoryDetails).filter((field) => !details.fields.includes(field))
  if (unknownFields.length > 0) {
    this.invalidate('categoryDetails', `Unsupported category detail: ${unknownFields[0]}.`)
    return
  }

  for (const field of details.required) {
    if (
      this.categoryDetails[field] === undefined
      || this.categoryDetails[field] === null
      || String(this.categoryDetails[field]).trim() === ''
    ) {
      this.invalidate('categoryDetails', `${field} is required for ${this.category}.`)
    }
  }

  for (const field of details.fields) {
    const value = this.categoryDetails[field]
    if (value === undefined || value === null || value === '') continue
    if (field === 'duration') {
      if (!Number.isFinite(Number(value)) || Number(value) <= 0) {
        this.invalidate('categoryDetails', `${field} must be a positive number.`)
      }
    } else if (field === 'grantDate') {
      if (Number.isNaN(new Date(value).getTime())) {
        this.invalidate('categoryDetails.grantDate', 'Grant date must be a valid date.')
      }
    } else if (typeof value !== 'string' || value.trim() === '') {
      this.invalidate('categoryDetails', `${field} must be non-empty text.`)
    }
  }

  if (
    this.category === 'PATENTS'
    && this.categoryDetails.grantDate
    && new Date(this.categoryDetails.grantDate) < new Date(this.achievementDate)
  ) {
    this.invalidate('categoryDetails.grantDate', 'Grant date cannot be before filing date.')
  }
})

achievementSchema.index({ department: 1, faculty: 1, category: 1, achievementDate: -1 })

const Achievement = mongoose.model('Achievement', achievementSchema)

export default Achievement
