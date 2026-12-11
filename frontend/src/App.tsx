import { Navigate, Route, Routes } from 'react-router-dom'
import LoginPage from '@/pages/LoginPage'
import DashboardPage from '@/pages/DashboardPage'
import EmployeesPage from '@/features/employees/EmployeesPage'
import EmployeeDetailPage from '@/features/employees/EmployeeDetailPage'
import PositionsPage from '@/features/positions/PositionsPage'
import ContractsPage from '@/features/contracts/ContractsPage'
import SalarySlipsPage from '@/features/salarySlips/SalarySlipsPage'
import AttendancePage from '@/features/attendance/AttendancePage'
import UsersPage from '@/features/settings/UsersPage'
import SettingsPage from '@/features/settings/SettingsPage'
import { ProtectedRoute } from '@/components/ProtectedRoute'
import AppLayout from '@/components/layout/AppLayout'

export const App = () => {
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />

      <Route element={<ProtectedRoute />}>
        <Route element={<AppLayout />}>
          <Route index element={<Navigate to="/dashboard" replace />} />
          <Route path="/dashboard" element={<DashboardPage />} />
          <Route path="/employees" element={<EmployeesPage />} />
          <Route path="/employees/:id" element={<EmployeeDetailPage />} />
          <Route path="/positions" element={<PositionsPage />} />
          <Route path="/contracts" element={<ContractsPage />} />
          <Route path="/salary-slips" element={<SalarySlipsPage />} />
          <Route path="/attendance" element={<AttendancePage />} />
          <Route path="/settings/users" element={<UsersPage />} />
          <Route path="/settings" element={<SettingsPage />} />
        </Route>
      </Route>

      <Route path="*" element={<Navigate to="/dashboard" replace />} />
    </Routes>
  )
}

export default App
