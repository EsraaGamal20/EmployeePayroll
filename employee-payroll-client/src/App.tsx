import { Navigate, Route, Routes } from 'react-router'
import { LoginPage } from './auth/LoginPage.tsx'
import { RequireAuth } from './auth/RequireAuth.tsx'
import { Layout } from './components/Layout.tsx'
import { NotFoundPage } from './components/NotFoundPage.tsx'
import { EmployeeCreatePage } from './employees/EmployeeCreatePage.tsx'
import { EmployeeEditPage } from './employees/EmployeeEditPage.tsx'
import { EmployeeListPage } from './employees/EmployeeListPage.tsx'
import { PayslipPage } from './payroll/PayslipPage.tsx'

function App() {
  return (
    <Routes>
      {/* Outside the layout, which would treat the redirect as a navigation and move focus past the header. */}
      <Route path="/" element={<Navigate to="/employees" replace />} />
      <Route path="login" element={<LoginPage />} />
      {/* Around the layout too, so nothing of the app shows before login. */}
      <Route element={<RequireAuth />}>
        <Route element={<Layout />}>
          <Route path="employees" element={<EmployeeListPage />} />
          <Route path="employees/new" element={<EmployeeCreatePage />} />
          <Route path="employees/:id/edit" element={<EmployeeEditPage />} />
          <Route path="employees/:id/payslip" element={<PayslipPage />} />
          <Route path="*" element={<NotFoundPage />} />
        </Route>
      </Route>
    </Routes>
  )
}

export default App
