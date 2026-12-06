import { useEffect, useImperativeHandle, useRef, forwardRef } from 'react';
import * as THREE from 'three';
import { MindARThree } from 'mind-ar/dist/mindar-image-three.prod.js';
import type { CatalogueTarget } from '../../services/apiClient';

export type TrackingState = 'initializing' | 'scanning' | 'tracking' | 'lost' | 'error';

export interface ARScannerHandle {
  stop: () => void;
}

interface ARScannerCanvasProps {
  mindFileUrl: string;
  targets: CatalogueTarget[];
  resolveVideoUrl: (targetCode: string) => Promise<string>;
  onStateChange: (state: TrackingState, errorMessage?: string) => void;
}

const FADE_IN_MS = 500;
const FADE_OUT_MS = 500;
const AUDIO_FADE_MS = 400;
const LOST_DEBOUNCE_MS = 180;

interface TargetVisual {
  plane: THREE.Mesh;
  material: THREE.MeshBasicMaterial;
  currentOpacity: number;
  targetOpacity: number;
}

export const ARScannerCanvas = forwardRef<ARScannerHandle, ARScannerCanvasProps>(
  function ARScannerCanvas(
    { mindFileUrl, targets, resolveVideoUrl, onStateChange },
    ref
  ) {
    const containerRef = useRef<HTMLDivElement | null>(null);
    const videoRef = useRef<HTMLVideoElement | null>(null);
    const mindarRef = useRef<MindARThree | null>(null);
    const lostTimerRef = useRef<number | null>(null);
    const activeTargetRef = useRef<string | null>(null);
    const loadedTargetRef = useRef<string | null>(null);
    const autoplayMutedFallbackRef = useRef<boolean>(false);

    useImperativeHandle(ref, () => ({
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
    }));

    useEffect(() => {
      const container = containerRef.current;
      if (!container || targets.length === 0) return;

      let isDisposed = false;
      let mindarThree: MindARThree | null = null;
      const visualsByCode = new Map<string, TargetVisual>();

      const video = document.createElement('video');
      video.crossOrigin = 'anonymous';
      video.playsInline = true;
      video.setAttribute('playsinline', '');
      video.setAttribute('webkit-playsinline', '');
      video.preload = 'auto';
      video.muted = false;
      video.volume = 0;
      video.loop = true;
      videoRef.current = video;

      // If browser blocked unmuted autoplay on initial recognition, unlock audio on first user tap anywhere
      const unlockAudioOnTap = () => {
        if (autoplayMutedFallbackRef.current && videoRef.current) {
          videoRef.current.muted = false;
          autoplayMutedFallbackRef.current = false;
        }
      };
      window.addEventListener('pointerdown', unlockAudioOnTap, { passive: true });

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

          for (const target of targets) {
            const safeAspect = target.aspectRatio > 0 ? target.aspectRatio : 4 / 3;
            const geometry = new THREE.PlaneGeometry(1, 1 / safeAspect);
            const material = new THREE.MeshBasicMaterial({
              map: texture,
              side: THREE.FrontSide,
              transparent: true,
              opacity: 0,
              depthWrite: false,
            });
            const plane = new THREE.Mesh(geometry, material);
            plane.visible = false;

            const visual: TargetVisual = {
              plane,
              material,
              currentOpacity: 0,
              targetOpacity: 0,
            };
            visualsByCode.set(target.targetCode, visual);

            const anchor = mindarThree.addAnchor(target.targetIndex);
            anchor.group.add(plane);

            anchor.onTargetFound = () => {
              if (isDisposed) return;
              if (lostTimerRef.current !== null) {
                window.clearTimeout(lostTimerRef.current);
                lostTimerRef.current = null;
              }

              const prevCode = activeTargetRef.current;
              if (prevCode && prevCode !== target.targetCode) {
                const prevVisual = visualsByCode.get(prevCode);
                if (prevVisual) {
                  prevVisual.targetOpacity = 0;
                  prevVisual.currentOpacity = 0;
                  prevVisual.material.opacity = 0;
                  prevVisual.plane.visible = false;
                }
                video.pause();
              }

              activeTargetRef.current = target.targetCode;
              visual.plane.visible = true;
              visual.targetOpacity = 1;
              onStateChange('tracking');

              // Re-recognition of the same target resumes smoothly without reloading video.src
              if (loadedTargetRef.current === target.targetCode && video.src) {
                void video.play().catch(() => {
                  autoplayMutedFallbackRef.current = true;
                  video.muted = true;
                  void video.play().catch(() => undefined);
                });
                return;
              }

              void resolveVideoUrl(target.targetCode)
                .then((url) => {
                  if (isDisposed || activeTargetRef.current !== target.targetCode) return;
                  if (video.src !== url) {
                    video.src = url;
                    video.load();
                  }
                  loadedTargetRef.current = target.targetCode;
                  return video.play().catch(() => {
                    autoplayMutedFallbackRef.current = true;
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
                });
            };

            anchor.onTargetLost = () => {
              if (isDisposed || activeTargetRef.current !== target.targetCode) return;
              if (lostTimerRef.current !== null) {
                window.clearTimeout(lostTimerRef.current);
              }
              lostTimerRef.current = window.setTimeout(() => {
                if (isDisposed || activeTargetRef.current !== target.targetCode) return;
                visual.targetOpacity = 0;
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

          let lastTime = performance.now();
          renderer.setAnimationLoop(() => {
            const now = performance.now();
            const dt = Math.min(100, now - lastTime);
            lastTime = now;

            // Smooth 500ms visual fade-in/fade-out and 400ms audio fade
            const activeCode = activeTargetRef.current;
            for (const [code, v] of visualsByCode.entries()) {
              if (v.currentOpacity !== v.targetOpacity) {
                const duration = v.targetOpacity > v.currentOpacity ? FADE_IN_MS : FADE_OUT_MS;
                const step = dt / duration;
                if (v.targetOpacity > v.currentOpacity) {
                  v.currentOpacity = Math.min(1, v.currentOpacity + step);
                } else {
                  v.currentOpacity = Math.max(0, v.currentOpacity - step);
                }
                v.material.opacity = v.currentOpacity;

                if (v.currentOpacity <= 0.001 && v.targetOpacity === 0) {
                  v.plane.visible = false;
                  if (code === activeCode && !video.paused) {
                    video.pause();
                  }
                }
              }
            }

            if (activeCode) {
              const activeVisual = visualsByCode.get(activeCode);
              if (activeVisual) {
                const targetVol = activeVisual.targetOpacity > 0 ? 1 : 0;
                const audioStep = dt / AUDIO_FADE_MS;
                try {
                  if (targetVol > video.volume) {
                    video.volume = Math.min(1, video.volume + audioStep);
                  } else if (targetVol < video.volume) {
                    video.volume = Math.max(0, video.volume - audioStep);
                  }
                } catch {
                  // Ignore on platforms where volume is read-only (e.g. iOS Safari)
                }
              }
            }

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
        window.removeEventListener('pointerdown', unlockAudioOnTap);
        activeTargetRef.current = null;
        loadedTargetRef.current = null;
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
    }, [mindFileUrl, targets, resolveVideoUrl, onStateChange]);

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
