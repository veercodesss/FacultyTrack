import mongoose from 'mongoose'

export const documentReferenceSchema = new mongoose.Schema({
  url: {
    type: String,
    required: true,
    trim: true,
  },
  publicId: {
    type: String,
    trim: true,
    default: '',
  },
  resourceType: {
    type: String,
    trim: true,
    enum: ['image', 'raw', 'video'],
    default: 'raw',
  },
  deliveryType: {
    type: String,
    enum: ['authenticated'],
    default: 'authenticated',
  },
  format: {
    type: String,
    trim: true,
    maxlength: 20,
    default: '',
  },
  bytes: {
    type: Number,
    min: 0,
  },
  uploadedAt: {
    type: Date,
    default: Date.now,
  },
}, {
  _id: false,
})
