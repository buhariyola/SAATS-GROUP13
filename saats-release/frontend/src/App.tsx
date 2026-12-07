import { Navigate, Route, Routes } from 'react-router-dom';
import AppShell from './components/layout/AppShell';
import { RequireAuth, RequireRole, RoleHome } from './lib/guards';
import { Login, Register, ForgotPassword, ResetPassword } from './pages/auth/AuthPages';
import StudentDashboard from './pages/student/Dashboard';
import StudentRecords from './pages/student/Records';
import StudentAssignments from './pages/student/Assignments';
import StudentScan from './pages/student/Scan';
import StudentTranscript from './pages/student/Transcript';
import CourseHub from './pages/staff/CourseHub';
import Reviews from './pages/staff/Reviews';
import Invigilator from './pages/staff/Invigilator';
import AdminPanel from './pages/admin/AdminPanel';
import About from './pages/About';
import NotFound from './pages/NotFound';

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<Login />} />
      <Route path="/register" element={<Register />} />
      <Route path="/forgot-password" element={<ForgotPassword />} />
      <Route path="/reset-password" element={<ResetPassword />} />
      <Route path="/about" element={<About />} />

      <Route
        element={
          <RequireAuth>
            <AppShell />
          </RequireAuth>
        }
      >
        <Route index element={<RoleHome />} />
        <Route path="dashboard" element={<RequireRole roles={['student']}><StudentDashboard /></RequireRole>} />
        <Route path="records" element={<RequireRole roles={['student']}><StudentRecords /></RequireRole>} />
        <Route path="assignments" element={<RequireRole roles={['student']}><StudentAssignments /></RequireRole>} />
        <Route path="scan" element={<RequireRole roles={['student']}><StudentScan /></RequireRole>} />
        <Route path="transcript" element={<RequireRole roles={['student']}><StudentTranscript /></RequireRole>} />
        <Route path="courses" element={<RequireRole roles={['lecturer', 'admin']}><CourseHub /></RequireRole>} />
        <Route path="reviews" element={<RequireRole roles={['lecturer', 'admin']}><Reviews /></RequireRole>} />
        <Route path="invigilator" element={<RequireRole roles={['invigilator', 'admin']}><Invigilator /></RequireRole>} />
        <Route path="admin" element={<RequireRole roles={['admin']}><AdminPanel /></RequireRole>} />
      </Route>

      <Route path="*" element={<NotFound />} />
    </Routes>
  );
}
