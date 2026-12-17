import { v2 as cloudinary } from 'cloudinary'
import { env } from './env.js'

const configured = Boolean(
  env.cloudinaryCloudName
  && env.cloudinaryApiKey
  && env.cloudinaryApiSecret,
)

if (configured) {
  cloudinary.config({
    cloud_name: env.cloudinaryCloudName,
    api_key: env.cloudinaryApiKey,
    api_secret: env.cloudinaryApiSecret,
    secure: true,
  })
}

export function isCloudinaryConfigured() {
  return configured
}

export default cloudinary
