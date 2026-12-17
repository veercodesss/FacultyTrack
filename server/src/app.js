import cors from 'cors'
import cookieParser from 'cookie-parser'
import express from 'express'
import { rateLimit } from 'express-rate-limit'
import helmet from 'helmet'
import { env } from './config/env.js'
import authRoutes from './routes/auth-routes.js'
import departmentRoutes from './routes/department-routes.js'
import { errorHandler, notFoundHandler } from './middleware/error-handler.js'
import { enforceTrustedOrigin } from './middleware/enforce-trusted-origin.js'
import healthRoutes from './routes/health-routes.js'
import fdpRoutes from './routes/fdp-routes.js'
import achievementRoutes from './routes/achievement-routes.js'
import moocRoutes from './routes/mooc-routes.js'
import dashboardRoutes from './routes/dashboard-routes.js'
import reportRoutes from './routes/report-routes.js'
import userRoutes from './routes/user-routes.js'
import { ApiError } from './utils/api-error.js'

const app = express()

app.disable('x-powered-by')
app.use(helmet())
app.use(cors({
  origin(origin, callback) {
    if (!origin || env.clientOrigins.includes(origin)) {
      callback(null, true)
      return
    }

    callback(new ApiError(403, 'UNTRUSTED_ORIGIN', 'Requests from this origin are not allowed.'))
  },
  credentials: true,
}))
app.use(cookieParser())
app.use(express.json({ limit: '100kb' }))
app.use(enforceTrustedOrigin)
app.use('/api', (_req, res, next) => {
  res.set('Cache-Control', 'no-store')
  next()
})
app.use(rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 100,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
}))

app.use('/api/health', healthRoutes)
app.use('/api/auth', authRoutes)
app.use('/api/users', userRoutes)
app.use('/api/departments', departmentRoutes)
app.use('/api/fdps', fdpRoutes)
app.use('/api/achievements', achievementRoutes)
app.use('/api/moocs', moocRoutes)
app.use('/api/dashboard', dashboardRoutes)
app.use('/api/reports', reportRoutes)

app.use(notFoundHandler)
app.use(errorHandler)

export default app
