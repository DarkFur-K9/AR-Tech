import { useEffect, useState } from 'react';
import { Navigate, Outlet } from 'react-router-dom';
import { apiFetch, getAdminToken } from '../../services/apiClient';

export function ProtectedRoute() {
  const [status, setStatus] = useState<'checking' | 'ok' | 'unauthorized'>('checking');

  useEffect(() => {
    const token = getAdminToken();
    if (!token) {
      setStatus('unauthorized');
      return;
    }
    apiFetch('/api/v1/admin/auth/me', {}, true)
      .then(() => setStatus('ok'))
      .catch(() => setStatus('unauthorized'));
  }, []);

  if (status === 'checking') {
    return (
      <div style={{ fontFamily: 'system-ui, sans-serif', padding: '3rem', textAlign: 'center' }}>
        Checking admin session...
      </div>
    );
  }

  if (status === 'unauthorized') {
    return <Navigate to="/admin/login" replace />;
  }

  return <Outlet />;
}
