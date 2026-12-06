import { useCallback, useEffect, useRef, useState } from 'react';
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

export function ScannerPage() {
  const [mindFileUrl, setMindFileUrl] = useState<string | null>(null);
  const [targets, setTargets] = useState<CatalogueTarget[]>([]);
  const [trackingState, setTrackingState] = useState<TrackingState>('initializing');
  const [errorMessage, setErrorMessage] = useState<string | undefined>();

  const scannerRef = useRef<ARScannerHandle | null>(null);
  const videoCacheRef = useRef<Map<string, string>>(new Map());

  const handleStateChange = useCallback(
    (state: TrackingState, message?: string) => {
      setTrackingState(state);
      setErrorMessage(message);
    },
    []
  );

  const resolveVideoUrl = useCallback(async (targetCode: string): Promise<string> => {
    const cached = videoCacheRef.current.get(targetCode);
    if (cached) return cached;

    const res = await apiFetch<TargetVideoResponse>(
      `/api/v1/scanner/targets/${encodeURIComponent(targetCode)}/video`
    );
    videoCacheRef.current.set(targetCode, res.videoUrl);
    return res.videoUrl;
  }, []);

  const loadAndStart = useCallback(async () => {
    setErrorMessage(undefined);
    setTrackingState('initializing');

    try {
      const cat = await apiFetch<CatalogueResponse>('/api/v1/scanner/catalogue');
      if (!cat.mindFileUrl || cat.targets.length === 0) {
        setTrackingState('error');
        setErrorMessage('No active photographs are available to scan right now.');
        return;
      }
      videoCacheRef.current.clear();
      setMindFileUrl(cat.mindFileUrl);
      setTargets(cat.targets);
    } catch (err) {
      setTrackingState('error');
      setErrorMessage(
        err instanceof Error ? err.message : 'Unable to start AR scanner.'
      );
    }
  }, []);

  useEffect(() => {
    void loadAndStart();
  }, [loadAndStart]);

  return (
    <>
      {trackingState !== 'error' && mindFileUrl && targets.length > 0 && (
        <ARScannerCanvas
          ref={scannerRef}
          mindFileUrl={mindFileUrl}
          targets={targets}
          resolveVideoUrl={resolveVideoUrl}
          onStateChange={handleStateChange}
        />
      )}
      <ScannerOverlay
        trackingState={trackingState}
        errorMessage={errorMessage}
        onRetry={() => void loadAndStart()}
      />
    </>
  );
}
