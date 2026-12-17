import { getDashboardData } from '../services/dashboard-service.js'

export async function getDashboard(req, res) {
  const dashboard = await getDashboardData(req.user)
  res.status(200).json(dashboard)
}
