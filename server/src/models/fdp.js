import mongoose from 'mongoose'
import { documentReferenceSchema } from './document-reference.js'

const fdpSchema = new mongoose.Schema({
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
  title: {
    type: String,
    required: true,
    trim: true,
    maxlength: 300,
  },
  organizer: {
    type: String,
    required: true,
    trim: true,
    maxlength: 200,
  },
  programmeType: {
    type: String,
    required: true,
    trim: true,
    enum: [
      'WORKSHOP',
      'SEMINAR',
      'CONFERENCE',
      'TRAINING_PROGRAMME',
      'FACULTY_DEVELOPMENT_PROGRAMME',
      'OTHER',
    ],
  },
  startDate: {
    type: Date,
    required: true,
  },
  endDate: {
    type: Date,
    required: true,
  },
  duration: {
    type: Number,
    required: true,
    min: 1,
    validate: {
      validator: Number.isInteger,
      message: 'Duration must be a whole number of days.',
    },
  },
  certificate: {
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

fdpSchema.pre('validate', function validateDates() {
  if (this.startDate && this.endDate && this.endDate < this.startDate) {
    this.invalidate('endDate', 'End date cannot be before the start date.')
  }
})

fdpSchema.index({ department: 1, faculty: 1, startDate: -1 })

const Fdp = mongoose.model('FDP', fdpSchema)

export default Fdp
