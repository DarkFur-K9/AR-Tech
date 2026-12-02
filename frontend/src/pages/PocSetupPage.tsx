import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Compiler } from 'mind-ar/dist/mindar-image.prod.js';

export function PocSetupPage() {
  const navigate = useNavigate();
  const [photoFile, setPhotoFile] = useState<File | null>(null);
  const [videoFile, setVideoFile] = useState<File | null>(null);
  const [progress, setProgress] = useState<number>(0);
  const [isCompiling, setIsCompiling] = useState(false);
  const [compiledUrl, setCompiledUrl] = useState<string | null>(null);
  const [aspectRatio, setAspectRatio] = useState<number>(4 / 3);
  const [error, setError] = useState<string | null>(null);

  const handleCompile = async () => {
    if (!photoFile) {
      setError('Please select a photograph (JPG or PNG).');
      return;
    }
    setError(null);
    setIsCompiling(true);
    setProgress(0);

    try {
      const imgUrl = URL.createObjectURL(photoFile);
      const img = await new Promise<HTMLImageElement>((resolve, reject) => {
        const el = new Image();
        el.onload = () => resolve(el);
        el.onerror = () => reject(new Error('Failed to load image.'));
        el.src = imgUrl;
      });

      const computedAspect = img.naturalWidth / img.naturalHeight;
      setAspectRatio(computedAspect);

      const compiler = new Compiler();
      await compiler.compileImageTargets([img], (p) => {
        setProgress(Math.round(p));
      });
      const exported = compiler.exportData();
      const buffer = new Uint8Array(exported).buffer;
      const mindBlob = new Blob([buffer], { type: 'application/octet-stream' });
      const mindUrl = URL.createObjectURL(mindBlob);
      setCompiledUrl(mindUrl);
      URL.revokeObjectURL(imgUrl);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Compilation failed.');
    } finally {
      setIsCompiling(false);
    }
  };

  const handleLaunchScanner = () => {
    if (!compiledUrl || !videoFile) return;
    const videoUrl = URL.createObjectURL(videoFile);
    navigate('/scan', {
      state: {
        mindFileUrl: compiledUrl,
        videoUrl,
        photoAspectRatio: aspectRatio,
      },
    });
  };

  return (
    <main
      style={{
        fontFamily: 'system-ui, sans-serif',
        maxWidth: '520px',
        margin: '2rem auto',
        padding: '1.5rem',
      }}
    >
      <h1>Phase 1 PoC — Quick Target Compiler</h1>
      <p style={{ color: '#475569', lineHeight: 1.5 }}>
        Select a photograph (print it out or display it on another screen) and an
        MP4 video to test Phase 1 tracking immediately in your browser.
      </p>

      <div style={{ marginTop: '1.25rem', display: 'grid', gap: '1rem' }}>
        <label style={{ display: 'grid', gap: '0.35rem' }}>
          <strong>1. Photograph (JPG / PNG)</strong>
          <input
            type="file"
            accept="image/jpeg,image/png"
            onChange={(e) => {
              setPhotoFile(e.target.files?.[0] ?? null);
              setCompiledUrl(null);
            }}
          />
        </label>

        <label style={{ display: 'grid', gap: '0.35rem' }}>
          <strong>2. Associated Video (MP4)</strong>
          <input
            type="file"
            accept="video/mp4,video/quicktime"
            onChange={(e) => setVideoFile(e.target.files?.[0] ?? null)}
          />
        </label>

        {error && (
          <p style={{ color: '#dc2626', margin: 0, fontSize: '0.9rem' }}>{error}</p>
        )}

        <button
          type="button"
          disabled={!photoFile || isCompiling}
          onClick={() => void handleCompile()}
          style={{
            padding: '0.75rem 1.25rem',
            borderRadius: '8px',
            border: 'none',
            background: '#111827',
            color: '#fff',
            fontWeight: 600,
            cursor: 'pointer',
          }}
        >
          {isCompiling ? `Compiling target... ${progress}%` : 'Compile Photo Target (.mind)'}
        </button>

        {compiledUrl && (
          <div
            style={{
              padding: '1rem',
              borderRadius: '8px',
              background: '#f0fdf4',
              border: '1px solid #bbf7d0',
              display: 'grid',
              gap: '0.75rem',
            }}
          >
            <div>
              <strong>Target ready!</strong> Aspect ratio:{' '}
              <code>{aspectRatio.toFixed(4)}</code>
            </div>
            <div style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap' }}>
              <a
                href={compiledUrl}
                download="test_target.mind"
                style={{
                  padding: '0.55rem 1rem',
                  borderRadius: '6px',
                  background: '#e2e8f0',
                  color: '#0f172a',
                  textDecoration: 'none',
                  fontWeight: 600,
                }}
              >
                Download test_target.mind
              </a>
              <button
                type="button"
                disabled={!videoFile}
                onClick={handleLaunchScanner}
                style={{
                  padding: '0.55rem 1rem',
                  borderRadius: '6px',
                  border: 'none',
                  background: videoFile ? '#2563eb' : '#94a3b8',
                  color: '#fff',
                  fontWeight: 600,
                  cursor: videoFile ? 'pointer' : 'not-allowed',
                }}
              >
                Test in Scanner Now
              </button>
            </div>
          </div>
        )}
      </div>
    </main>
  );
}
