import { Routes, Route, Navigate } from 'react-router-dom';
import { ScannerPage } from './pages/ScannerPage';
import { ProtectedRoute } from './components/admin/ProtectedRoute';
import { LoginPage } from './pages/admin/LoginPage';
import { DashboardPage } from './pages/admin/DashboardPage';
import { UploadPage } from './pages/admin/UploadPage';
import { ExperiencesPage } from './pages/admin/ExperiencesPage';
import { QrPage } from './pages/admin/QrPage';

export default function App() {
  return (
    <Routes>
      {/* Customer-facing AR Scanner only */}
      <Route path="/" element={<ScannerPage />} />
      <Route path="/scan" element={<ScannerPage />} />

      {/* Separate, protected Admin Panel */}
      <Route path="/admin/login" element={<LoginPage />} />
      <Route element={<ProtectedRoute />}>
        <Route path="/admin" element={<Navigate to="/admin/dashboard" replace />} />
        <Route path="/admin/dashboard" element={<DashboardPage />} />
        <Route path="/admin/upload" element={<UploadPage />} />
        <Route path="/admin/experiences" element={<ExperiencesPage />} />
        <Route path="/admin/qr" element={<QrPage />} />
      </Route>

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
