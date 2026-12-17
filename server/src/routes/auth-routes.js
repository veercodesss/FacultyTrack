import { Router } from 'express'
import { rateLimit } from 'express-rate-limit'
import {
  getCurrentUser,
  login,
  logout,
  updateCurrentUser,
} from '../controllers/auth-controller.js'
import { authenticate } from '../middleware/authenticate.js'
import { requireDatabase } from '../middleware/require-database.js'
import { validateBody } from '../validators/request-validation.js'
import { loginSchema, updateProfileSchema } from '../validators/auth-schemas.js'

const authRoutes = Router()
const loginRateLimit = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: {
    error: {
      code: 'LOGIN_RATE_LIMITED',
      message: 'Too many sign-in attempts. Try again later.',
    },
  },
})

authRoutes.post('/login', loginRateLimit, requireDatabase, validateBody(loginSchema), login)
authRoutes.post('/logout', logout)
authRoutes.get('/me', requireDatabase, authenticate, getCurrentUser)
authRoutes.patch('/me', requireDatabase, authenticate, validateBody(updateProfileSchema), updateCurrentUser)

export default authRoutes
