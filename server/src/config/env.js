import 'dotenv/config'
import { z } from 'zod'

const envSchema = z.object({
  PORT: z.coerce.number().int().positive().default(5000),
  CLIENT_ORIGINS: z.string().default('http://localhost:5173'),
})

const parsedEnv = envSchema.safeParse(process.env)

if (!parsedEnv.success) {
  console.error('Invalid server environment configuration:', parsedEnv.error.flatten().fieldErrors)
  process.exit(1)
}

export const env = {
  port: parsedEnv.data.PORT,
  clientOrigins: parsedEnv.data.CLIENT_ORIGINS
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean),
}
