import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { apiFetch, setAdminToken, type DashboardStats } from '../../services/apiClient';

export function DashboardPage() {
  const navigate = useNavigate();
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    apiFetch<DashboardStats>('/api/v1/admin/dashboard', {}, true)
      .then(setStats)
      .catch((err) => setError(err instanceof Error ? err.message : 'Failed to load dashboard'));
  }, []);

  const handleLogout = async () => {
    await apiFetch('/api/v1/admin/auth/logout', { method: 'POST' }, true).catch(() => undefined);
    setAdminToken(null);
    navigate('/admin/login', { replace: true });
  };

  return (
    <main style={{ fontFamily: 'system-ui, sans-serif', maxWidth: '900px', margin: '0 auto', padding: '2rem 1.25rem' }}>
      <header style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '1rem', marginBottom: '2rem' }}>
        <div>
          <h1 style={{ margin: 0 }}>AR Photo Frame Admin</h1>
          <p style={{ margin: '0.25rem 0 0', color: '#64748b' }}>Manage registered photographs, videos, and active targets</p>
        </div>
        <div style={{ display: 'flex', gap: '0.75rem', alignItems: 'center' }}>
          <Link to="/scan" style={secondaryBtn}>Open Scanner</Link>
          <button type="button" onClick={() => void handleLogout()} style={secondaryBtn}>Logout</button>
        </div>
      </header>

      {error && <p style={{ color: '#dc2626' }}>{error}</p>}

      {stats && (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))', gap: '1rem', marginBottom: '2rem' }}>
          <StatCard label="Registered Photos" value={stats.total_photos} />
          <StatCard label="Active Experiences" value={stats.active_experiences} accent="#16a34a" />
          <StatCard label="Inactive Experiences" value={stats.inactive_experiences} accent="#64748b" />
          <StatCard label="Drafts" value={stats.draft_experiences} accent="#d97706" />
          <StatCard label="Flagged Warnings" value={stats.warning_experiences} accent="#dc2626" />
        </div>
      )}

      <div style={{ display: 'flex', gap: '1rem', flexWrap: 'wrap' }}>
        <Link to="/admin/upload" style={primaryBtn}>
          + Add New AR Photo
        </Link>
        <Link to="/admin/experiences" style={secondaryBtn}>
          Manage All Experiences
        </Link>
        <Link to="/admin/qr" style={secondaryBtn}>
          QR Sticker Generator
        </Link>
      </div>
    </main>
  );
}

function StatCard({ label, value, accent = '#0f172a' }: { label: string; value: number; accent?: string }) {
  return (
    <div style={{ padding: '1.25rem', borderRadius: '12px', border: '1px solid #e2e8f0', background: '#ffffff' }}>
      <div style={{ fontSize: '0.85rem', color: '#64748b' }}>{label}</div>
      <div style={{ fontSize: '2rem', fontWeight: 700, color: accent, marginTop: '0.35rem' }}>{value}</div>
    </div>
  );
}

const primaryBtn: React.CSSProperties = {
  padding: '0.75rem 1.35rem',
  borderRadius: '8px',
  background: '#111827',
  color: '#ffffff',
  textDecoration: 'none',
  fontWeight: 600,
};

const secondaryBtn: React.CSSProperties = {
  padding: '0.65rem 1.15rem',
  borderRadius: '8px',
  border: '1px solid #cbd5e1',
  background: '#ffffff',
  color: '#0f172a',
  textDecoration: 'none',
  fontWeight: 600,
  cursor: 'pointer',
};
