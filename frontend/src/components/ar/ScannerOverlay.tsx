import type { TrackingState } from './ARScannerCanvas';
import { CameraErrorState } from './CameraErrorState';

interface ScannerOverlayProps {
  hasStarted: boolean;
  trackingState: TrackingState;
  isMuted: boolean;
  isBuffering?: boolean;
  showUnrecognizedHint?: boolean;
  errorMessage?: string;
  onStart: () => void;
  onStop: () => void;
  onReplay: () => void;
  onToggleMute: () => void;
}

const STATUS_LABELS: Record<TrackingState, string> = {
  initializing: 'Starting camera & AR engine...',
  scanning: 'Point camera at the printed photograph',
  tracking: 'Photo recognised — playing memory',
  lost: 'Paused — point camera back at the photo',
  error: 'Scanner error',
};

export function ScannerOverlay({
  hasStarted,
  trackingState,
  isMuted,
  isBuffering = false,
  showUnrecognizedHint = false,
  errorMessage,
  onStart,
  onStop,
  onReplay,
  onToggleMute,
}: ScannerOverlayProps) {
  if (!hasStarted) {
    return (
      <div
        style={{
          position: 'fixed',
          inset: 0,
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          padding: '2rem',
          background: 'linear-gradient(180deg, #0f172a 0%, #020617 100%)',
          color: '#f8fafc',
          textAlign: 'center',
          fontFamily: 'system-ui, sans-serif',
          zIndex: 20,
        }}
      >
        <div style={{ maxWidth: '380px' }}>
          <h1 style={{ fontSize: '1.75rem', marginBottom: '0.75rem' }}>
            AR Photo Frame
          </h1>
          <p style={{ color: '#cbd5e1', lineHeight: 1.5, marginBottom: '1.5rem' }}>
            Tap below to open your camera and enable audio. Point your phone at
            your printed photograph to watch its memory come alive.
          </p>
          <button
            type="button"
            onClick={onStart}
            style={{
              width: '100%',
              padding: '0.95rem 1.5rem',
              fontSize: '1.05rem',
              fontWeight: 600,
              borderRadius: '12px',
              border: 'none',
              background: '#3b82f6',
              color: '#ffffff',
              cursor: 'pointer',
            }}
          >
            Start Scanning
          </button>
          <p style={{ marginTop: '1.25rem', fontSize: '0.85rem', color: '#94a3b8' }}>
            Testing Phase 1 PoC?{' '}
            <a href="/poc-setup" style={{ color: '#60a5fa' }}>
              Compile a test photo &amp; video here
            </a>
          </p>
        </div>
      </div>
    );
  }

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        pointerEvents: 'none',
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'space-between',
        padding: '1.25rem',
        fontFamily: 'system-ui, sans-serif',
        zIndex: 10,
      }}
    >
      {/* Top Status Pill */}
      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '0.5rem' }}>
        <div
          style={{
            padding: '0.5rem 1rem',
            borderRadius: '999px',
            background:
              trackingState === 'tracking'
                ? 'rgba(22, 163, 74, 0.85)'
                : trackingState === 'error'
                  ? 'rgba(220, 38, 38, 0.9)'
                  : 'rgba(15, 23, 42, 0.78)',
            color: '#ffffff',
            fontSize: '0.875rem',
            fontWeight: 500,
            backdropFilter: 'blur(6px)',
          }}
        >
          {isBuffering && trackingState === 'tracking'
            ? 'Loading memory video...'
            : STATUS_LABELS[trackingState]}
        </div>

        {showUnrecognizedHint && trackingState === 'scanning' && (
          <div
            style={{
              maxWidth: '320px',
              textAlign: 'center',
              padding: '0.45rem 0.85rem',
              borderRadius: '10px',
              background: 'rgba(15, 23, 42, 0.78)',
              color: '#e2e8f0',
              fontSize: '0.8rem',
              backdropFilter: 'blur(6px)',
            }}
          >
            Not recognised yet — hold steady, avoid glare/reflections, and frame the entire photo.
          </div>
        )}
      </div>

      {/* Center Scanning Reticle when not actively tracking */}
      {(trackingState === 'scanning' || trackingState === 'lost') && (
        <div
          style={{
            alignSelf: 'center',
            width: 'min(68vw, 280px)',
            aspectRatio: '4 / 3',
            border: '2px dashed rgba(255, 255, 255, 0.6)',
            borderRadius: '16px',
          }}
        />
      )}

      {/* Error Card */}
      {trackingState === 'error' && (
        <CameraErrorState errorMessage={errorMessage} onRetry={onStop} />
      )}

      {/* Bottom Controls */}
      <div
        style={{
          pointerEvents: 'auto',
          display: 'flex',
          justifyContent: 'center',
          gap: '0.75rem',
        }}
      >
        <button type="button" onClick={onToggleMute} style={controlBtnStyle}>
          {isMuted ? 'Unmute' : 'Mute'}
        </button>
        <button type="button" onClick={onReplay} style={controlBtnStyle}>
          Replay
        </button>
        <button
          type="button"
          onClick={onStop}
          style={{ ...controlBtnStyle, background: 'rgba(220, 38, 38, 0.85)' }}
        >
          Stop
        </button>
      </div>
    </div>
  );
}

const controlBtnStyle: React.CSSProperties = {
  padding: '0.65rem 1.15rem',
  borderRadius: '999px',
  border: '1px solid rgba(255,255,255,0.2)',
  background: 'rgba(15, 23, 42, 0.82)',
  color: '#ffffff',
  fontSize: '0.9rem',
  fontWeight: 600,
  cursor: 'pointer',
  backdropFilter: 'blur(6px)',
};
