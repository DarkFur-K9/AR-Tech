import { useCallback, useEffect, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import {
  ARScannerCanvas,
  type ARScannerHandle,
  type TrackingState,
} from '../components/ar/ARScannerCanvas';
import { ScannerOverlay } from '../components/ar/ScannerOverlay';
import {
  apiFetch,
  type CatalogueResponse,
  type CatalogueTarget,
  type TargetVideoResponse,
} from '../services/apiClient';

interface PocLocationState {
  mindFileUrl?: string;
  videoUrl?: string;
  photoAspectRatio?: number;
}

export function ScannerPage() {
  const location = useLocation();
  const pocState = (location.state as PocLocationState | null) ?? null;

  const [mindFileUrl, setMindFileUrl] = useState<string | null>(
    () => pocState?.mindFileUrl || null
  );
  const [targets, setTargets] = useState<CatalogueTarget[]>(() =>
    pocState?.mindFileUrl
      ? [
          {
            targetIndex: 0,
            targetCode: 'POC001',
            experienceId: 'poc',
            aspectRatio: pocState.photoAspectRatio || 4 / 3,
          },
        ]
      : []
  );

  const [hasStarted, setHasStarted] = useState(false);
  const [trackingState, setTrackingState] = useState<TrackingState>('initializing');
  const [errorMessage, setErrorMessage] = useState<string | undefined>();
  const [isMuted, setIsMuted] = useState(false);
  const [isBuffering, setIsBuffering] = useState(false);
  const [showUnrecognizedHint, setShowUnrecognizedHint] = useState(false);

  const scannerRef = useRef<ARScannerHandle | null>(null);
  const videoCacheRef = useRef<Map<string, string>>(new Map());

  useEffect(() => {
    if (!hasStarted || trackingState !== 'scanning') {
      setShowUnrecognizedHint(false);
      return;
    }
    const timer = window.setTimeout(() => {
      setShowUnrecognizedHint(true);
    }, 8000);
    return () => window.clearTimeout(timer);
  }, [hasStarted, trackingState]);

  const handleStateChange = useCallback(
    (state: TrackingState, message?: string) => {
      setTrackingState(state);
      setErrorMessage(message);
    },
    []
  );

  const resolveVideoUrl = useCallback(
    async (targetCode: string): Promise<string> => {
      if (targetCode === 'POC001' && pocState?.videoUrl) {
        return pocState.videoUrl;
      }
      const cached = videoCacheRef.current.get(targetCode);
      if (cached) return cached;

      const res = await apiFetch<TargetVideoResponse>(
        `/api/v1/scanner/targets/${encodeURIComponent(targetCode)}/video`
      );
      videoCacheRef.current.set(targetCode, res.videoUrl);
      return res.videoUrl;
    },
    [pocState?.videoUrl]
  );

  const handleStart = useCallback(async () => {
    setErrorMessage(undefined);

    // Unlock Web Audio API synchronously on user tap
    try {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        const ctx = new AudioCtx();
        void ctx.resume();
      }
    } catch {
      // Non-fatal
    }

    if (pocState?.mindFileUrl) {
      setHasStarted(true);
      return;
    }

    try {
      setTrackingState('initializing');
      const cat = await apiFetch<CatalogueResponse>('/api/v1/scanner/catalogue');
      if (!cat.mindFileUrl || cat.targets.length === 0) {
        setTrackingState('error');
        setErrorMessage(
          'No published AR photographs yet. Please publish at least one experience in /admin.'
        );
        setHasStarted(true);
        return;
      }
      videoCacheRef.current.clear();
      setMindFileUrl(cat.mindFileUrl);
      setTargets(cat.targets);
      setHasStarted(true);
    } catch (err) {
      setTrackingState('error');
      setErrorMessage(
        err instanceof Error ? err.message : 'Unable to load AR target catalogue.'
      );
      setHasStarted(true);
    }
  }, [pocState?.mindFileUrl]);

  const handleStop = useCallback(() => {
    scannerRef.current?.stop();
    setHasStarted(false);
    setTrackingState('initializing');
    setErrorMessage(undefined);
  }, []);

  const handleReplay = useCallback(() => {
    scannerRef.current?.replay();
  }, []);

  const handleToggleMute = useCallback(() => {
    setIsMuted((prev) => {
      const next = !prev;
      scannerRef.current?.setMuted(next);
      return next;
    });
  }, []);

  return (
    <>
      {hasStarted && trackingState !== 'error' && mindFileUrl && targets.length > 0 && (
        <ARScannerCanvas
          ref={scannerRef}
          mindFileUrl={mindFileUrl}
          targets={targets}
          resolveVideoUrl={resolveVideoUrl}
          initialMuted={isMuted}
          onStateChange={handleStateChange}
          onBufferingChange={setIsBuffering}
        />
      )}
      <ScannerOverlay
        hasStarted={hasStarted}
        trackingState={trackingState}
        isMuted={isMuted}
        isBuffering={isBuffering}
        showUnrecognizedHint={showUnrecognizedHint}
        errorMessage={errorMessage}
        onStart={() => void handleStart()}
        onStop={handleStop}
        onReplay={handleReplay}
        onToggleMute={handleToggleMute}
      />
    </>
  );
}
