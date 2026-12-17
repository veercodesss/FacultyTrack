import { Router } from 'express'
import { getHealth, getReadiness } from '../controllers/health-controller.js'

const healthRoutes = Router()

healthRoutes.get('/', getHealth)
healthRoutes.get('/ready', getReadiness)

export default healthRoutes
