import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import QRCode from 'qrcode';

export function QrPage() {
  const defaultUrl =
    (import.meta.env.VITE_PUBLIC_SCAN_URL as string | undefined) ||
    `${window.location.origin}/scan`;

  const [scanUrl, setScanUrl] = useState(defaultUrl);
  const [dataUrl, setDataUrl] = useState<string>('');

  useEffect(() => {
    if (!scanUrl.trim()) {
      setDataUrl('');
      return;
    }
    QRCode.toDataURL(scanUrl.trim(), {
      width: 512,
      margin: 2,
      color: { dark: '#0f172a', light: '#ffffff' },
    })
      .then(setDataUrl)
      .catch(() => setDataUrl(''));
  }, [scanUrl]);

  return (
    <main style={{ fontFamily: 'system-ui, sans-serif', maxWidth: '640px', margin: '0 auto', padding: '2rem 1.25rem' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem' }}>
        <h1 style={{ margin: 0 }}>Printable QR Sticker</h1>
        <Link to="/admin/dashboard" style={{ color: '#2563eb', textDecoration: 'none', fontWeight: 600 }}>
          ← Dashboard
        </Link>
      </div>

      <p style={{ color: '#475569', lineHeight: 1.5 }}>
        This QR code redirects customers strictly to your scanner website. It does{' '}
        <strong>not</strong> contain any target ID or video URL — one generic QR
        sticker works for all photo frames.
      </p>

      <div style={{ display: 'grid', gap: '1rem', background: '#fff', padding: '1.5rem', borderRadius: '12px', border: '1px solid #e2e8f0' }}>
        <label style={{ display: 'grid', gap: '0.35rem', fontSize: '0.9rem', fontWeight: 600 }}>
          Scanner Website URL
          <input
            type="url"
            value={scanUrl}
            onChange={(e) => setScanUrl(e.target.value)}
            style={{ padding: '0.6rem 0.75rem', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '0.95rem' }}
          />
        </label>

        {dataUrl && (
          <div style={{ textAlign: 'center', padding: '1rem', background: '#f8fafc', borderRadius: '10px' }}>
            <img src={dataUrl} alt="Scanner QR Code" style={{ width: '240px', height: '240px' }} />
            <div style={{ marginTop: '0.75rem', fontSize: '0.85rem', color: '#475569' }}>
              Scan to bring your photo to life
            </div>
            <a
              href={dataUrl}
              download="ar-photo-frame-qr.png"
              style={{
                display: 'inline-block',
                marginTop: '1rem',
                padding: '0.65rem 1.25rem',
                borderRadius: '8px',
                background: '#111827',
                color: '#ffffff',
                textDecoration: 'none',
                fontWeight: 600,
              }}
            >
              Download Printable PNG
            </a>
          </div>
        )}
      </div>
    </main>
  );
}
