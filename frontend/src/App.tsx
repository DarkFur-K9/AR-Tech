import { Routes, Route, Navigate, Link } from 'react-router-dom';
import { ScannerPage } from './pages/ScannerPage';
import { PocSetupPage } from './pages/PocSetupPage';
import { ProtectedRoute } from './components/admin/ProtectedRoute';
import { LoginPage } from './pages/admin/LoginPage';
import { DashboardPage } from './pages/admin/DashboardPage';
import { UploadPage } from './pages/admin/UploadPage';
import { ExperiencesPage } from './pages/admin/ExperiencesPage';
import { QrPage } from './pages/admin/QrPage';

function HomePage() {
  return (
    <main style={{ fontFamily: 'system-ui, sans-serif', padding: '2rem', textAlign: 'center' }}>
      <h1>AR Photo Frame</h1>
      <p>Point your phone camera at a registered physical photograph to bring it to life.</p>
      <div style={{ display: 'flex', gap: '0.75rem', justifyContent: 'center', marginTop: '1.25rem', flexWrap: 'wrap' }}>
        <Link
          to="/scan"
          style={{
            padding: '0.75rem 1.5rem',
            background: '#111827',
            color: '#ffffff',
            borderRadius: '8px',
            textDecoration: 'none',
            fontWeight: 600,
          }}
        >
          Open AR Scanner
        </Link>
        <Link
          to="/admin/login"
          style={{
            padding: '0.75rem 1.5rem',
            background: '#e2e8f0',
            color: '#0f172a',
            borderRadius: '8px',
            textDecoration: 'none',
            fontWeight: 600,
          }}
        >
          Admin Panel
        </Link>
      </div>
    </main>
  );
}

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<HomePage />} />
      <Route path="/scan" element={<ScannerPage />} />
      <Route path="/poc-setup" element={<PocSetupPage />} />

      <Route path="/admin/login" element={<LoginPage />} />
      <Route element={<ProtectedRoute />}>
        <Route path="/admin/dashboard" element={<DashboardPage />} />
        <Route path="/admin/upload" element={<UploadPage />} />
        <Route path="/admin/experiences" element={<ExperiencesPage />} />
        <Route path="/admin/qr" element={<QrPage />} />
      </Route>

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
