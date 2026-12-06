import type { TrackingState } from './ARScannerCanvas';
import { CameraErrorState } from './CameraErrorState';

interface ScannerOverlayProps {
  trackingState: TrackingState;
  errorMessage?: string;
  onRetry: () => void;
}

export function ScannerOverlay({
  trackingState,
  errorMessage,
  onRetry,
}: ScannerOverlayProps) {
  const showScanLine =
    trackingState === 'initializing' ||
    trackingState === 'scanning' ||
    trackingState === 'lost';

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        pointerEvents: 'none',
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'center',
        alignItems: 'center',
        fontFamily: 'system-ui, sans-serif',
        zIndex: 10,
      }}
    >
      <style>{`
        @keyframes arScanSweep {
          0% {
            transform: translateY(12vh);
            opacity: 0.75;
          }
          50% {
            transform: translateY(84vh);
            opacity: 1;
          }
          100% {
            transform: translateY(12vh);
            opacity: 0.75;
          }
        }
      `}</style>

      {showScanLine && (
        <div
          style={{
            position: 'fixed',
            top: 0,
            left: '6vw',
            right: '6vw',
            height: '3px',
            borderRadius: '999px',
            background:
              'linear-gradient(90deg, rgba(56,189,248,0) 0%, rgba(56,189,248,0.95) 20%, rgba(255,255,255,1) 50%, rgba(56,189,248,0.95) 80%, rgba(56,189,248,0) 100%)',
            boxShadow: '0 0 18px 3px rgba(56, 189, 248, 0.65)',
            animation: 'arScanSweep 3.2s ease-in-out infinite',
          }}
        />
      )}

      {trackingState === 'error' && (
        <CameraErrorState errorMessage={errorMessage} onRetry={onRetry} />
      )}
    </div>
  );
}
