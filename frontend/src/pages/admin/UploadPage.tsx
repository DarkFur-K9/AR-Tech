import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { apiFetch, type ExperienceItem } from '../../services/apiClient';

export function UploadPage() {
  const [name, setName] = useState('');
  const [referenceCode, setReferenceCode] = useState('');
  const [photoFile, setPhotoFile] = useState<File | null>(null);
  const [videoFile, setVideoFile] = useState<File | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [created, setCreated] = useState<ExperienceItem | null>(null);

  const handleUpload = async (e: FormEvent) => {
    e.preventDefault();
    if (!photoFile || !videoFile) {
      setError('Please select both a photograph and a video.');
      return;
    }
    setError(null);
    setSubmitting(true);

    try {
      const formData = new FormData();
      formData.append('name', name);
      if (referenceCode.trim()) formData.append('reference_code', referenceCode.trim());
      formData.append('photo', photoFile);
      formData.append('video', videoFile);
      formData.append('publish_immediately', 'false');

      const res = await apiFetch<ExperienceItem>(
        '/api/v1/admin/experiences',
        { method: 'POST', body: formData },
        true
      );
      setCreated(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Upload failed');
    } finally {
      setSubmitting(false);
    }
  };

  const handlePublish = async () => {
    if (!created) return;
    setPublishing(true);
    setError(null);
    try {
      await apiFetch(`/api/v1/admin/experiences/${created.id}/publish`, { method: 'POST' }, true);
      setCreated({ ...created, status: 'active' });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Publish failed');
    } finally {
      setPublishing(false);
    }
  };

  return (
    <main style={{ fontFamily: 'system-ui, sans-serif', maxWidth: '720px', margin: '0 auto', padding: '2rem 1.25rem' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem' }}>
        <h1 style={{ margin: 0 }}>Add New AR Photo</h1>
        <Link to="/admin/dashboard" style={{ color: '#2563eb', textDecoration: 'none', fontWeight: 600 }}>
          ← Dashboard
        </Link>
      </div>

      {!created ? (
        <form onSubmit={(e) => void handleUpload(e)} style={{ display: 'grid', gap: '1.1rem', background: '#fff', padding: '1.5rem', borderRadius: '12px', border: '1px solid #e2e8f0' }}>
          <label style={labelStyle}>
            <span>Experience Name *</span>
            <input
              type="text"
              required
              placeholder="e.g., Wedding Memory"
              value={name}
              onChange={(e) => setName(e.target.value)}
              style={inputStyle}
            />
          </label>

          <label style={labelStyle}>
            <span>Reference / Order Note (optional)</span>
            <input
              type="text"
              placeholder="e.g., Frame #104"
              value={referenceCode}
              onChange={(e) => setReferenceCode(e.target.value)}
              style={inputStyle}
            />
          </label>

          <label style={labelStyle}>
            <span>Photograph (JPG, JPEG, PNG, HEIC) *</span>
            <input
              type="file"
              required
              accept=".jpg,.jpeg,.png,.heic,image/jpeg,image/png,image/heic"
              onChange={(e) => setPhotoFile(e.target.files?.[0] ?? null)}
            />
          </label>

          <label style={labelStyle}>
            <span>Associated Video (MP4, MOV) *</span>
            <input
              type="file"
              required
              accept=".mp4,.mov,video/mp4,video/quicktime"
              onChange={(e) => setVideoFile(e.target.files?.[0] ?? null)}
            />
          </label>

          {error && <p style={{ color: '#dc2626', margin: 0 }}>{error}</p>}

          <button
            type="submit"
            disabled={submitting}
            style={{
              padding: '0.8rem 1.25rem',
              borderRadius: '8px',
              border: 'none',
              background: '#111827',
              color: '#ffffff',
              fontWeight: 600,
              cursor: 'pointer',
            }}
          >
            {submitting ? 'Uploading & Processing Media (this may take a moment)...' : 'Upload & Preview'}
          </button>
        </form>
      ) : (
        <div style={{ display: 'grid', gap: '1.25rem', background: '#fff', padding: '1.5rem', borderRadius: '12px', border: '1px solid #e2e8f0' }}>
          <div>
            <span style={{ fontSize: '0.85rem', color: '#64748b' }}>Target ID: <strong>{created.target_code}</strong></span>
            <h2 style={{ margin: '0.25rem 0' }}>{created.name}</h2>
            <span>Status: <strong>{created.status.toUpperCase()}</strong></span>
          </div>

          {created.duplicate_flagged && (
            <div style={{ padding: '0.85rem', borderRadius: '8px', background: '#fef2f2', border: '1px solid #fecaca', color: '#991b1b' }}>
              <strong>Duplicate Photo Warning:</strong> This photograph looks very similar to existing target(s):{' '}
              {created.duplicate_conflicts?.join(', ') || 'existing target'}. Publishing identical photos for different customers can cause ambiguity.
            </div>
          )}

          {created.low_detail_flagged && (
            <div style={{ padding: '0.85rem', borderRadius: '8px', background: '#fffbeb', border: '1px solid #fde68a', color: '#92400e' }}>
              <strong>Low Detail Warning:</strong> This photograph has low visual texture/detail, which may reduce AR tracking stability.
            </div>
          )}

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: '1rem' }}>
            {created.photo_url && (
              <div>
                <div style={{ fontWeight: 600, marginBottom: '0.4rem' }}>Processed Target Photo</div>
                <img src={created.photo_url} alt={created.name} style={{ width: '100%', borderRadius: '8px', border: '1px solid #e2e8f0' }} />
              </div>
            )}
            {created.video_url && (
              <div>
                <div style={{ fontWeight: 600, marginBottom: '0.4rem' }}>Processed Video Preview</div>
                <video src={created.video_url} controls playsInline style={{ width: '100%', borderRadius: '8px', background: '#000' }} />
              </div>
            )}
          </div>

          {error && <p style={{ color: '#dc2626', margin: 0 }}>{error}</p>}

          <div style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap' }}>
            {created.status !== 'active' ? (
              <button
                type="button"
                disabled={publishing}
                onClick={() => void handlePublish()}
                style={{
                  padding: '0.75rem 1.35rem',
                  borderRadius: '8px',
                  border: 'none',
                  background: '#16a34a',
                  color: '#ffffff',
                  fontWeight: 600,
                  cursor: 'pointer',
                }}
              >
                {publishing ? 'Compiling AR Catalogue & Publishing...' : 'Register Target & Publish'}
              </button>
            ) : (
              <span style={{ padding: '0.75rem 1.25rem', borderRadius: '8px', background: '#dcfce7', color: '#166534', fontWeight: 600 }}>
                Published &amp; Recognizable in Scanner
              </span>
            )}
            <Link to="/admin/experiences" style={{ padding: '0.75rem 1.25rem', borderRadius: '8px', border: '1px solid #cbd5e1', color: '#0f172a', textDecoration: 'none', fontWeight: 600 }}>
              View All Experiences
            </Link>
          </div>
        </div>
      )}
    </main>
  );
}

const labelStyle: React.CSSProperties = { display: 'grid', gap: '0.35rem', fontSize: '0.9rem', fontWeight: 500 };
const inputStyle: React.CSSProperties = { padding: '0.6rem 0.75rem', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '0.95rem' };
