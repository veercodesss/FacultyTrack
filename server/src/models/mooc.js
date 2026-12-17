import mongoose from 'mongoose'
import { MOOC_PLATFORMS, MOOC_SEMESTERS, MOOC_TYPES } from '../constants/mooc.js'
import { documentReferenceSchema } from './document-reference.js'

const moocSchema = new mongoose.Schema({
  type: {
    type: String,
    enum: MOOC_TYPES,
    required: true,
  },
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
  courseName: {
    type: String,
    required: true,
    trim: true,
    maxlength: 300,
  },
  platform: {
    type: String,
    required: true,
    trim: true,
    enum: MOOC_PLATFORMS,
  },
  otherPlatform: {
    type: String,
    trim: true,
    maxlength: 120,
  },
  duration: {
    type: Number,
    required: true,
    min: 0.1,
    max: 10000,
  },
  proctored: {
    type: Boolean,
    default: false,
  },
  completionDate: {
    type: Date,
    required: true,
  },
  certificate: {
    type: documentReferenceSchema,
    default: undefined,
  },
  studentDetails: {
    studentName: {
      type: String,
      trim: true,
      maxlength: 160,
    },
    registerNumber: {
      type: String,
      trim: true,
      maxlength: 80,
      uppercase: true,
    },
    department: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Department',
    },
    semester: {
      type: String,
      trim: true,
      enum: MOOC_SEMESTERS,
    },
    academicYear: {
      type: String,
      trim: true,
      maxlength: 20,
    },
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

moocSchema.pre('validate', function validateStudentDetails() {
  if (this.type !== 'STUDENT') {
    this.studentDetails = undefined
  } else {
    for (const field of ['studentName', 'registerNumber', 'department', 'semester']) {
      if (!this.studentDetails?.[field]) {
        this.invalidate(`studentDetails.${field}`, `${field} is required for student MOOC records.`)
      }
    }
  }
  if (this.platform === 'OTHER' && !this.otherPlatform?.trim()) {
    this.invalidate('otherPlatform', 'Specify the platform name when selecting Other.')
  }
})

moocSchema.index({ department: 1, faculty: 1, type: 1, completionDate: -1 })
moocSchema.index({ 'studentDetails.department': 1, type: 1, completionDate: -1 })
moocSchema.index({ type: 1, platform: 1, completionDate: -1 })

const Mooc = mongoose.model('MOOC', moocSchema)

export default Mooc
