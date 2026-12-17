import mongoose from 'mongoose'

const auditLogSchema = new mongoose.Schema({
  actor: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
    index: true,
  },
  action: {
    type: String,
    required: true,
    trim: true,
    maxlength: 100,
  },
  resourceType: {
    type: String,
    required: true,
    trim: true,
    maxlength: 100,
  },
  resourceId: {
    type: mongoose.Schema.Types.ObjectId,
    required: true,
  },
  department: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Department',
    default: null,
  },
  timestamp: {
    type: Date,
    required: true,
    default: Date.now,
  },
  metadata: {
    type: mongoose.Schema.Types.Mixed,
    default: {},
  },
}, {
  timestamps: false,
  toJSON: {
    transform(_document, result) {
      delete result.__v
      return result
    },
  },
})

auditLogSchema.index({ department: 1, timestamp: -1 })
auditLogSchema.index({ actor: 1, timestamp: -1 })
auditLogSchema.index({ resourceType: 1, resourceId: 1 })

const AuditLog = mongoose.model('AuditLog', auditLogSchema)

export default AuditLog
