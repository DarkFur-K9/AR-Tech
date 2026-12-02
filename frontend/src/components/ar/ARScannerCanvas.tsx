import { useEffect, useImperativeHandle, useRef, forwardRef } from 'react';
import * as THREE from 'three';
import { MindARThree } from 'mind-ar/dist/mindar-image-three.prod.js';
import type { CatalogueTarget } from '../../services/apiClient';

export type TrackingState = 'initializing' | 'scanning' | 'tracking' | 'lost' | 'error';

export interface ARScannerHandle {
  replay: () => void;
  stop: () => void;
  setMuted: (muted: boolean) => void;
}

interface ARScannerCanvasProps {
  mindFileUrl: string;
  targets: CatalogueTarget[];
  resolveVideoUrl: (targetCode: string) => Promise<string>;
  initialMuted?: boolean;
  onStateChange: (state: TrackingState, errorMessage?: string) => void;
  onBufferingChange?: (buffering: boolean) => void;
}

const LOST_DEBOUNCE_MS = 300;

export const ARScannerCanvas = forwardRef<ARScannerHandle, ARScannerCanvasProps>(
  function ARScannerCanvas(
    { mindFileUrl, targets, resolveVideoUrl, initialMuted = false, onStateChange, onBufferingChange },
    ref
  ) {
    const containerRef = useRef<HTMLDivElement | null>(null);
    const videoRef = useRef<HTMLVideoElement | null>(null);
    const mindarRef = useRef<MindARThree | null>(null);
    const lostTimerRef = useRef<number | null>(null);
    const activeTargetRef = useRef<string | null>(null);

    useImperativeHandle(ref, () => ({
      replay: () => {
        const video = videoRef.current;
        if (!video) return;
        video.currentTime = 0;
        void video.play().catch(() => undefined);
      },
      stop: () => {
        if (lostTimerRef.current !== null) {
          window.clearTimeout(lostTimerRef.current);
          lostTimerRef.current = null;
        }
        activeTargetRef.current = null;
        if (videoRef.current) {
          videoRef.current.pause();
          videoRef.current.currentTime = 0;
        }
        try {
          mindarRef.current?.stop();
        } catch {
          // Ignore teardown errors
        }
      },
      setMuted: (muted: boolean) => {
        if (videoRef.current) {
          videoRef.current.muted = muted;
        }
      },
    }));

    useEffect(() => {
      const container = containerRef.current;
      if (!container || targets.length === 0) return;

      let isDisposed = false;
      let mindarThree: MindARThree | null = null;
      const planesByCode = new Map<string, THREE.Mesh>();

      const video = document.createElement('video');
      video.crossOrigin = 'anonymous';
      video.playsInline = true;
      video.setAttribute('playsinline', '');
      video.setAttribute('webkit-playsinline', '');
      video.preload = 'auto';
      video.muted = initialMuted;
      video.loop = true;
      videoRef.current = video;

      const startAR = async () => {
        try {
          onStateChange('initializing');

          mindarThree = new MindARThree({
            container,
            imageTargetSrc: mindFileUrl,
            uiLoading: 'no',
            uiScanning: 'no',
            uiError: 'no',
            filterMinCF: 0.0001,
            filterBeta: 0.001,
          });
          mindarRef.current = mindarThree;

          const { renderer, scene, camera } = mindarThree;
          renderer.outputEncoding = THREE.sRGBEncoding;

          const texture = new THREE.VideoTexture(video);
          texture.encoding = THREE.sRGBEncoding;
          texture.minFilter = THREE.LinearFilter;
          texture.magFilter = THREE.LinearFilter;

          const sharedMaterial = new THREE.MeshBasicMaterial({
            map: texture,
            side: THREE.FrontSide,
          });

          for (const target of targets) {
            const safeAspect = target.aspectRatio > 0 ? target.aspectRatio : 4 / 3;
            const geometry = new THREE.PlaneGeometry(1, 1 / safeAspect);
            const plane = new THREE.Mesh(geometry, sharedMaterial);
            plane.visible = false;
            planesByCode.set(target.targetCode, plane);

            const anchor = mindarThree.addAnchor(target.targetIndex);
            anchor.group.add(plane);

            anchor.onTargetFound = () => {
              if (isDisposed) return;
              if (lostTimerRef.current !== null) {
                window.clearTimeout(lostTimerRef.current);
                lostTimerRef.current = null;
              }

              const prevCode = activeTargetRef.current;
              const isSwitching = prevCode !== target.targetCode;
              if (isSwitching) {
                if (prevCode) {
                  const prevPlane = planesByCode.get(prevCode);
                  if (prevPlane) prevPlane.visible = false;
                }
                video.pause();
                activeTargetRef.current = target.targetCode;
              }

              plane.visible = true;
              onStateChange('tracking');
              onBufferingChange?.(true);

              void resolveVideoUrl(target.targetCode)
                .then((url) => {
                  if (isDisposed || activeTargetRef.current !== target.targetCode) return;
                  if (video.src !== url) {
                    video.src = url;
                    video.load();
                  }
                  return video.play().catch(() => {
                    video.muted = true;
                    return video.play().catch(() => undefined);
                  });
                })
                .catch((err) => {
                  if (isDisposed) return;
                  onStateChange(
                    'error',
                    err instanceof Error ? err.message : 'Failed to load associated video.'
                  );
                })
                .finally(() => {
                  if (!isDisposed) onBufferingChange?.(false);
                });
            };

            anchor.onTargetLost = () => {
              if (isDisposed || activeTargetRef.current !== target.targetCode) return;
              if (lostTimerRef.current !== null) {
                window.clearTimeout(lostTimerRef.current);
              }
              lostTimerRef.current = window.setTimeout(() => {
                if (isDisposed || activeTargetRef.current !== target.targetCode) return;
                video.pause();
                plane.visible = false;
                onStateChange('lost');
              }, LOST_DEBOUNCE_MS);
            };
          }

          await mindarThree.start();
          if (isDisposed) {
            mindarThree.stop();
            return;
          }

          onStateChange('scanning');

          renderer.setAnimationLoop(() => {
            renderer.render(scene, camera);
          });
        } catch (err) {
          if (isDisposed) return;
          const message =
            err instanceof Error
              ? err.message
              : 'Unable to access camera or load AR targets.';
          onStateChange('error', message);
        }
      };

      void startAR();

      return () => {
        isDisposed = true;
        activeTargetRef.current = null;
        if (lostTimerRef.current !== null) {
          window.clearTimeout(lostTimerRef.current);
          lostTimerRef.current = null;
        }
        video.pause();
        video.src = '';
        videoRef.current = null;

        if (mindarThree) {
          try {
            mindarThree.renderer.setAnimationLoop(null);
            mindarThree.stop();
          } catch {
            // Ignore cleanup errors
          }
        }
        mindarRef.current = null;
      };
    }, [mindFileUrl, targets, resolveVideoUrl, initialMuted, onStateChange, onBufferingChange]);

    return (
      <div
        ref={containerRef}
        style={{
          position: 'fixed',
          inset: 0,
          width: '100vw',
          height: '100vh',
          overflow: 'hidden',
          backgroundColor: '#000',
        }}
      />
    );
  }
);
