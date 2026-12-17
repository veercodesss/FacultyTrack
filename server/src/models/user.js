import bcrypt from 'bcrypt'
import mongoose from 'mongoose'
import { USER_ROLE_VALUES, USER_ROLES } from '../constants/roles.js'

const userSchema = new mongoose.Schema({
  firstName: {
    type: String,
    required: true,
    trim: true,
    maxlength: 80,
  },
  lastName: {
    type: String,
    required: true,
    trim: true,
    maxlength: 80,
  },
  email: {
    type: String,
    required: true,
    trim: true,
    lowercase: true,
    maxlength: 254,
    unique: true,
  },
  passwordHash: {
    type: String,
    required: true,
    select: false,
  },
  role: {
    type: String,
    enum: USER_ROLE_VALUES,
    required: true,
    immutable: true,
  },
  department: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Department',
    default: null,
    required() {
      return this.role !== USER_ROLES.ADMIN
    },
    validate: {
      validator(value) {
        return this.role === USER_ROLES.ADMIN ? value == null : value != null
      },
      message: 'Only administrators may be unassigned to a department.',
    },
  },
  isActive: {
    type: Boolean,
    default: true,
  },
  accountStatus: {
    type: String,
    enum: ['ACTIVE', 'INACTIVE'],
    default: 'ACTIVE',
  },
  tokenVersion: {
    type: Number,
    default: 0,
    select: false,
  },
}, {
  timestamps: true,
  toJSON: {
    transform(_document, result) {
      delete result.passwordHash
      delete result.__v
      return result
    },
  },
})

userSchema.index({ role: 1, department: 1, isActive: 1 })

userSchema.pre('validate', function synchronizeAccountStatus() {
  if (this.accountStatus === 'ACTIVE') this.isActive = true
  if (this.accountStatus === 'INACTIVE') this.isActive = false
  if (this.isActive === false) this.accountStatus = 'INACTIVE'
  if (this.isActive === true && !this.accountStatus) this.accountStatus = 'ACTIVE'
})

userSchema.methods.verifyPassword = function verifyPassword(password) {
  return bcrypt.compare(password, this.passwordHash)
}

const User = mongoose.model('User', userSchema)

export default User
