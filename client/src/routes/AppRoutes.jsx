import { Navigate, Outlet, Route, Routes } from 'react-router-dom'
import LoginPage from '../auth/login-page.jsx'
import RequireRole from './RequireRole.jsx'
import FacultyHome from '../faculty/faculty-home.jsx'
import HodHome from '../hod/hod-home.jsx'
import AdminHome from '../admin/admin-home.jsx'
import FdpPage from '../pages/fdp-page.jsx'
import AchievementsPage from '../pages/achievements-page.jsx'
import FacultyMoocPage from '../pages/faculty-mooc-page.jsx'
import StudentMoocPage from '../pages/student-mooc-page.jsx'
import AuthenticatedLayout from '../layouts/AuthenticatedLayout.jsx'
import ReportsPage from '../pages/reports-page.jsx'

function ProtectedWorkspace() {
  return (
    <RequireRole allowedRoles={['FACULTY', 'HOD', 'ADMIN']}>
      <AuthenticatedLayout><Outlet /></AuthenticatedLayout>
    </RequireRole>
  )
}

function AppRoutes({ homePage }) {
  return (
    <Routes>
      <Route path="/" element={homePage} />
      <Route path="/login" element={<LoginPage />} />
      <Route
        path="/faculty"
        element={(
          <RequireRole allowedRoles={['FACULTY']}>
            <AuthenticatedLayout><FacultyHome /></AuthenticatedLayout>
          </RequireRole>
        )}
      />
      <Route
        path="/hod"
        element={(
          <RequireRole allowedRoles={['HOD']}>
            <AuthenticatedLayout><HodHome /></AuthenticatedLayout>
          </RequireRole>
        )}
      />
      <Route
        path="/admin"
        element={(
          <RequireRole allowedRoles={['ADMIN']}>
            <AuthenticatedLayout><AdminHome /></AuthenticatedLayout>
          </RequireRole>
        )}
      />
      <Route element={<ProtectedWorkspace />}>
        <Route path="/contributions/fdps" element={<FdpPage />} />
        <Route path="/contributions/achievements" element={<AchievementsPage />} />
        <Route path="/contributions/moocs/faculty" element={<FacultyMoocPage />} />
        <Route path="/contributions/moocs/students" element={<StudentMoocPage />} />
        <Route path="/reports" element={<ReportsPage />} />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  )
}

export default AppRoutes
