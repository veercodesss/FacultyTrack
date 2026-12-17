import 'dotenv/config'
import { z } from 'zod'

const optionalNonEmptyString = z.preprocess(
  (value) => typeof value === 'string' && value.trim() === '' ? undefined : value,
  z.string().trim().min(1).optional(),
)

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().positive().default(5000),
  CLIENT_ORIGINS: z.string().default('http://localhost:5173'),
  MONGODB_URI: optionalNonEmptyString,
  MONGODB_SERVER_SELECTION_TIMEOUT_MS: z.coerce.number().int().min(1000).max(60000).default(10000),
  JWT_SECRET: z.string().min(32).refine((value) => value !== 'replace-with-a-long-random-secret', {
    message: 'Set JWT_SECRET to a unique random value of at least 32 characters.',
  }),
  JWT_EXPIRES_IN: z.string().regex(/^[1-9]\d*(s|m|h|d)$/).default('8h'),
  INITIAL_ADMIN_EMAIL: z.string().trim().email().max(254).transform((email) => email.toLowerCase()).optional(),
  INITIAL_ADMIN_PASSWORD: z.string()
    .min(12)
    .max(72)
    .refine((password) => Buffer.byteLength(password, 'utf8') <= 72)
    .optional(),
  CLOUDINARY_CLOUD_NAME: optionalNonEmptyString,
  CLOUDINARY_API_KEY: optionalNonEmptyString,
  CLOUDINARY_API_SECRET: optionalNonEmptyString,
})

const parsedEnv = envSchema.safeParse(process.env)

if (!parsedEnv.success) {
  console.error('Invalid server environment configuration:', parsedEnv.error.flatten().fieldErrors)
  process.exit(1)
}

export const env = {
  nodeEnv: parsedEnv.data.NODE_ENV,
  port: parsedEnv.data.PORT,
  clientOrigins: parsedEnv.data.CLIENT_ORIGINS
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean),
  mongodbUri: parsedEnv.data.MONGODB_URI,
  mongodbServerSelectionTimeoutMs: parsedEnv.data.MONGODB_SERVER_SELECTION_TIMEOUT_MS,
  jwtSecret: parsedEnv.data.JWT_SECRET,
  jwtExpiresIn: parsedEnv.data.JWT_EXPIRES_IN,
  initialAdminEmail: parsedEnv.data.INITIAL_ADMIN_EMAIL,
  initialAdminPassword: parsedEnv.data.INITIAL_ADMIN_PASSWORD,
  cloudinaryCloudName: parsedEnv.data.CLOUDINARY_CLOUD_NAME,
  cloudinaryApiKey: parsedEnv.data.CLOUDINARY_API_KEY,
  cloudinaryApiSecret: parsedEnv.data.CLOUDINARY_API_SECRET,
}
