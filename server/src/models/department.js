import mongoose from 'mongoose'

const departmentSchema = new mongoose.Schema({
  name: {
    type: String,
    required: true,
    trim: true,
    maxlength: 120,
    unique: true,
  },
  code: {
    type: String,
    required: true,
    trim: true,
    uppercase: true,
    maxlength: 20,
    unique: true,
  },
  description: {
    type: String,
    trim: true,
    maxlength: 500,
    default: '',
  },
  status: {
    type: String,
    enum: ['ACTIVE', 'INACTIVE'],
    default: 'ACTIVE',
  },
  isActive: {
    type: Boolean,
    default: true,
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

departmentSchema.pre('validate', function synchronizeStatus() {
  if (this.status === 'ACTIVE') this.isActive = true
  if (this.status === 'INACTIVE') this.isActive = false
  if (this.isActive === false) this.status = 'INACTIVE'
  if (this.isActive === true && !this.status) this.status = 'ACTIVE'
})

const Department = mongoose.model('Department', departmentSchema)

export default Department
