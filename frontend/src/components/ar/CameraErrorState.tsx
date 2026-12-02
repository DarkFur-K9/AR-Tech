interface CameraErrorStateProps {
  errorMessage?: string;
  onRetry: () => void;
}

export function CameraErrorState({ errorMessage, onRetry }: CameraErrorStateProps) {
  const lower = (errorMessage || '').toLowerCase();
  const isPermissionError =
    lower.includes('permission') ||
    lower.includes('notallowederror') ||
    lower.includes('denied');
  const isInsecureContext =
    typeof window !== 'undefined' && !window.isSecureContext;

  let title = 'Unable to Start AR Scanner';
  let hint = errorMessage || 'Please check your camera and try again.';

  if (isInsecureContext) {
    title = 'HTTPS Required for Camera';
    hint =
      'Mobile browsers require a secure HTTPS connection to access the camera. Open this page over https://.';
  } else if (isPermissionError) {
    title = 'Camera Access Denied';
    hint =
      'Please allow camera permission in your browser settings (tap the lock/site-settings icon in the address bar), then tap Try Again.';
  }

  return (
    <div
      style={{
        pointerEvents: 'auto',
        alignSelf: 'center',
        maxWidth: '360px',
        background: 'rgba(15, 23, 42, 0.94)',
        color: '#f8fafc',
        padding: '1.35rem',
        borderRadius: '14px',
        textAlign: 'center',
        border: '1px solid rgba(255,255,255,0.12)',
      }}
    >
      <p style={{ margin: '0 0 0.5rem', fontWeight: 700, fontSize: '1.05rem' }}>
        {title}
      </p>
      <p style={{ margin: '0 0 1.1rem', fontSize: '0.88rem', color: '#cbd5e1', lineHeight: 1.45 }}>
        {hint}
      </p>
      <button
        type="button"
        onClick={onRetry}
        style={{
          padding: '0.65rem 1.35rem',
          borderRadius: '8px',
          border: 'none',
          background: '#3b82f6',
          color: '#ffffff',
          cursor: 'pointer',
          fontWeight: 600,
        }}
      >
        Try Again
      </button>
    </div>
  );
}
