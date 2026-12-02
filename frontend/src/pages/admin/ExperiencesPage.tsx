import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { apiFetch, type ExperienceItem } from '../../services/apiClient';

export function ExperiencesPage() {
  const [items, setItems] = useState<ExperienceItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [previewItem, setPreviewItem] = useState<ExperienceItem | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadExperiences = async () => {
    setLoading(true);
    try {
      const res = await apiFetch<{ items: ExperienceItem[] }>('/api/v1/admin/experiences', {}, true);
      setItems(res.items);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load experiences');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadExperiences();
  }, []);

  const handleToggleStatus = async (item: ExperienceItem) => {
    setBusyId(item.id);
    setError(null);
    try {
      const action = item.status === 'active' ? 'deactivate' : 'publish';
      await apiFetch(`/api/v1/admin/experiences/${item.id}/${action}`, { method: 'POST' }, true);
      await loadExperiences();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Status update failed');
    } finally {
      setBusyId(null);
    }
  };

  const handlePreview = async (id: string) => {
    setError(null);
    try {
      const full = await apiFetch<ExperienceItem>(`/api/v1/admin/experiences/${id}`, {}, true);
      setPreviewItem(full);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Preview failed');
    }
  };

  const handleReplaceVideo = async (id: string, file: File | null) => {
    if (!file) return;
    setBusyId(id);
    setError(null);
    try {
      const formData = new FormData();
      formData.append('video', file);
      await apiFetch(`/api/v1/admin/experiences/${id}/video`, { method: 'PUT', body: formData }, true);
      await loadExperiences();
      if (previewItem?.id === id) {
        await handlePreview(id);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Video replacement failed');
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (item: ExperienceItem) => {
    if (!window.confirm(`Delete "${item.name}" (${item.target_code})? This cannot be undone.`)) {
      return;
    }
    setBusyId(item.id);
    setError(null);
    try {
      await apiFetch(`/api/v1/admin/experiences/${item.id}`, { method: 'DELETE' }, true);
      if (previewItem?.id === item.id) setPreviewItem(null);
      await loadExperiences();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Delete failed');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <main style={{ fontFamily: 'system-ui, sans-serif', maxWidth: '1000px', margin: '0 auto', padding: '2rem 1.25rem' }}>
      <header style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '1rem', marginBottom: '1.5rem' }}>
        <h1 style={{ margin: 0 }}>AR Experiences</h1>
        <div style={{ display: 'flex', gap: '0.75rem' }}>
          <Link to="/admin/upload" style={{ padding: '0.6rem 1.1rem', borderRadius: '8px', background: '#111827', color: '#fff', textDecoration: 'none', fontWeight: 600 }}>
            + Add New
          </Link>
          <Link to="/admin/dashboard" style={{ padding: '0.6rem 1.1rem', borderRadius: '8px', border: '1px solid #cbd5e1', color: '#0f172a', textDecoration: 'none', fontWeight: 600 }}>
            Dashboard
          </Link>
        </div>
      </header>

      {error && <p style={{ color: '#dc2626' }}>{error}</p>}

      {loading ? (
        <p>Loading experiences...</p>
      ) : items.length === 0 ? (
        <p style={{ color: '#64748b' }}>No AR experiences yet. Click "+ Add New" to upload your first photo and video.</p>
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))', gap: '1rem' }}>
          {items.map((item) => (
            <div key={item.id} style={{ border: '1px solid #e2e8f0', borderRadius: '12px', overflow: 'hidden', background: '#fff', display: 'flex', flexDirection: 'column' }}>
              {item.thumbnail_url && (
                <img src={item.thumbnail_url} alt={item.name} style={{ width: '100%', height: '180px', objectFit: 'cover', background: '#f1f5f9' }} />
              )}
              <div style={{ padding: '1rem', display: 'grid', gap: '0.5rem', flex: 1 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <code style={{ fontSize: '0.8rem', color: '#475569' }}>{item.target_code}</code>
                  <span style={{
                    fontSize: '0.75rem',
                    fontWeight: 700,
                    padding: '0.2rem 0.55rem',
                    borderRadius: '999px',
                    background: item.status === 'active' ? '#dcfce7' : '#f1f5f9',
                    color: item.status === 'active' ? '#166534' : '#475569',
                  }}>
                    {item.status.toUpperCase()}
                  </span>
                </div>
                <strong style={{ fontSize: '1.05rem' }}>{item.name}</strong>
                {(item.duplicate_flagged || item.low_detail_flagged) && (
                  <div style={{ fontSize: '0.8rem', color: '#b45309' }}>
                    {item.duplicate_flagged ? 'Duplicate warning ' : ''}
                    {item.low_detail_flagged ? 'Low-detail warning' : ''}
                  </div>
                )}
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem', marginTop: '0.5rem' }}>
                  <button type="button" onClick={() => void handlePreview(item.id)} style={smallBtn}>
                    Preview
                  </button>
                  <button
                    type="button"
                    disabled={busyId === item.id}
                    onClick={() => void handleToggleStatus(item)}
                    style={{
                      ...smallBtn,
                      background: item.status === 'active' ? '#f59e0b' : '#16a34a',
                      color: '#fff',
                      borderColor: 'transparent',
                    }}
                  >
                    {busyId === item.id ? 'Updating...' : item.status === 'active' ? 'Deactivate' : 'Publish'}
                  </button>
                  <label style={{ ...smallBtn, cursor: 'pointer' }}>
                    Replace Video
                    <input
                      type="file"
                      accept=".mp4,.mov,video/mp4,video/quicktime"
                      style={{ display: 'none' }}
                      onChange={(e) => void handleReplaceVideo(item.id, e.target.files?.[0] ?? null)}
                    />
                  </label>
                  <button
                    type="button"
                    disabled={busyId === item.id}
                    onClick={() => void handleDelete(item)}
                    style={{ ...smallBtn, color: '#dc2626', borderColor: '#fecaca' }}
                  >
                    Delete
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {previewItem && (
        <div
          onClick={() => setPreviewItem(null)}
          style={{ position: 'fixed', inset: 0, background: 'rgba(15, 23, 42, 0.7)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '1.5rem', zIndex: 50 }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{ background: '#fff', borderRadius: '12px', maxWidth: '720px', width: '100%', padding: '1.5rem', display: 'grid', gap: '1rem' }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <h2 style={{ margin: 0 }}>{previewItem.name} ({previewItem.target_code})</h2>
              <button type="button" onClick={() => setPreviewItem(null)} style={smallBtn}>Close</button>
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '1rem' }}>
              {previewItem.photo_url && <img src={previewItem.photo_url} alt={previewItem.name} style={{ width: '100%', borderRadius: '8px' }} />}
              {previewItem.video_url && <video src={previewItem.video_url} controls playsInline style={{ width: '100%', borderRadius: '8px', background: '#000' }} />}
            </div>
          </div>
        </div>
      )}
    </main>
  );
}

const smallBtn: React.CSSProperties = {
  padding: '0.35rem 0.65rem',
  fontSize: '0.8rem',
  fontWeight: 600,
  borderRadius: '6px',
  border: '1px solid #cbd5e1',
  background: '#fff',
  color: '#0f172a',
  cursor: 'pointer',
};
