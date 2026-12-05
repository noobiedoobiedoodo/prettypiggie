'use client';

import React, { Component, useCallback, useEffect, useRef, useState } from 'react';
import { Canvas } from '@react-three/fiber';
import * as THREE from 'three';
import { CharacterParameters } from '../character/CharacterParameters';
import { ARKitBlendshapeMap } from '../character/MorphController';
import { PiggieCharacter } from '../character/PiggieCharacter';
import { PiggieStyleExtras } from '../character/StyleExtras';
import { getMakeupPreset } from '../makeup/MakeupPresets';
import { renderPrettyPiggie2DFallback } from './CanvasFallback';

export interface LayeredPiggieSnapshots {
  fullDataUrl: string;
  backdropDataUrl: string;
  characterDataUrl: string;
}

export interface CharacterStageHandle {
  captureSnapshotDataUrl: () => string | null;
  captureLayeredSnapshots: () => LayeredPiggieSnapshots | null;
  activeRenderer: 'webgl' | 'canvas2d';
}

interface CharacterRendererProps {
  params: CharacterParameters;
  extras?: PiggieStyleExtras;
  revealTriggerKey?: number;
  capturedBlendshapes?: ARKitBlendshapeMap | null;
  blendshapesRef?: React.RefObject<ARKitBlendshapeMap | null>;
  supportsWebGL: boolean;
  forceCanvas2D?: boolean;
  dpr?: [number, number];
  prefersReducedMotion?: boolean;
  stageHandleRef?: React.MutableRefObject<CharacterStageHandle | null>;
  onFallbackActivated?: (reason: string) => void;
}

class WebGLStageErrorBoundary extends Component<
  { onError: () => void; children: React.ReactNode },
  { hasError: boolean }
> {
  constructor(props: { onError: () => void; children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError(): { hasError: boolean } {
    return { hasError: true };
  }

  componentDidCatch() {
    this.props.onError();
  }

  render() {
    if (this.state.hasError) return null;
    return this.props.children;
  }
}

function disposeSceneResources(scene: THREE.Scene) {
  scene.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (mesh.geometry) {
      mesh.geometry.dispose();
    }
    const mat = mesh.material;
    if (Array.isArray(mat)) {
      for (const m of mat) m.dispose();
    } else if (mat) {
      mat.dispose();
    }
  });
}

export function CharacterRenderer({
  params,
  extras,
  revealTriggerKey = 0,
  capturedBlendshapes,
  blendshapesRef,
  supportsWebGL,
  forceCanvas2D = false,
  dpr = [1, 1.5],
  prefersReducedMotion = false,
  stageHandleRef,
  onFallbackActivated,
}: CharacterRendererProps) {
  const [contextLost, setContextLost] = useState(false);
  const use2DFallback = !supportsWebGL || forceCanvas2D || contextLost;

  const glCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const fallbackCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const sceneCleanupRef = useRef<(() => void) | null>(null);
  const revealStartMsRef = useRef<number>(0);

  const makeup = getMakeupPreset(params.collectionId);

  // Trigger a 1.1s Magic Glitter Reveal Flash whenever selfie transforms or user taps Surprise Me
  useEffect(() => {
    if (revealTriggerKey > 0 && !prefersReducedMotion) {
      revealStartMsRef.current = performance.now();
    }
  }, [revealTriggerKey, prefersReducedMotion]);

  // 60fps Live Animated Glossy Fashion-Doll Loop (blinking, breathing, ear wiggle, sparkles, magic flash)
  useEffect(() => {
    if (!use2DFallback || !fallbackCanvasRef.current) return;
    const canvas = fallbackCanvasRef.current;

    if (prefersReducedMotion) {
      renderPrettyPiggie2DFallback(canvas, params, 768, extras, {
        timeSec: 0,
        blinkAmount: 0,
        revealFlash: 0,
      });
      return;
    }

    let rafId = 0;
    const startMs = performance.now();

    const frame = (nowMs: number) => {
      if (!document.hidden) {
        const elapsedSec = (nowMs - startMs) / 1000;
        // Natural blink cycle every ~3.8 seconds lasting ~180ms
        const cycle = elapsedSec % 3.8;
        let blinkAmount = 0;
        if (cycle > 3.55 && cycle < 3.74) {
          blinkAmount = Math.sin(((cycle - 3.55) / 0.19) * Math.PI);
        }

        let revealFlash = 0;
        if (revealStartMsRef.current > 0) {
          const dtReveal = (nowMs - revealStartMsRef.current) / 1050;
          if (dtReveal >= 0 && dtReveal < 1) {
            revealFlash = Math.pow(1 - dtReveal, 1.8);
          } else if (dtReveal >= 1) {
            revealStartMsRef.current = 0;
          }
        }

        renderPrettyPiggie2DFallback(canvas, params, 768, extras, {
          timeSec: elapsedSec,
          blinkAmount,
          revealFlash,
        });
      }
      rafId = requestAnimationFrame(frame);
    };

    rafId = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(rafId);
  }, [use2DFallback, params, extras, prefersReducedMotion]);

  const captureSnapshotDataUrl = useCallback((): string | null => {
    try {
      if (use2DFallback) {
        // Render dedicated crisp 1024x1024 eyes-wide-open portrait for HD magazine poster export
        const offscreen = document.createElement('canvas');
        renderPrettyPiggie2DFallback(offscreen, params, 1024, extras, {
          timeSec: 0.5,
          blinkAmount: 0,
          revealFlash: 0,
        });
        return offscreen.toDataURL('image/png');
      }
      if (glCanvasRef.current) {
        return glCanvasRef.current.toDataURL('image/png');
      }
      const offscreen = document.createElement('canvas');
      renderPrettyPiggie2DFallback(offscreen, params, 1024, extras, {
        timeSec: 0.5,
        blinkAmount: 0,
        revealFlash: 0,
      });
      return offscreen.toDataURL('image/png');
    } catch {
      return null;
    }
  }, [use2DFallback, params, extras]);

  const captureLayeredSnapshots = useCallback((): LayeredPiggieSnapshots | null => {
    try {
      const staticAnim = { timeSec: 0.5, blinkAmount: 0, revealFlash: 0 };
      const fullCanvas = document.createElement('canvas');
      renderPrettyPiggie2DFallback(fullCanvas, params, 1024, extras, staticAnim, 'full');

      const backdropCanvas = document.createElement('canvas');
      renderPrettyPiggie2DFallback(
        backdropCanvas,
        params,
        1024,
        extras,
        staticAnim,
        'backdrop-only'
      );

      const charCanvas = document.createElement('canvas');
      renderPrettyPiggie2DFallback(
        charCanvas,
        params,
        1024,
        extras,
        staticAnim,
        'character-only'
      );

      return {
        fullDataUrl: fullCanvas.toDataURL('image/png'),
        backdropDataUrl: backdropCanvas.toDataURL('image/png'),
        characterDataUrl: charCanvas.toDataURL('image/png'),
      };
    } catch {
      return null;
    }
  }, [params, extras]);

  useEffect(() => {
    if (!stageHandleRef) return;
    stageHandleRef.current = {
      captureSnapshotDataUrl,
      captureLayeredSnapshots,
      activeRenderer: use2DFallback ? 'canvas2d' : 'webgl',
    };
    return () => {
      if (stageHandleRef.current) {
        stageHandleRef.current = null;
      }
    };
  }, [stageHandleRef, captureSnapshotDataUrl, captureLayeredSnapshots, use2DFallback]);

  // Release WebGL listeners & GPU scene resources on unmount
  useEffect(() => {
    return () => {
      sceneCleanupRef.current?.();
      sceneCleanupRef.current = null;
      glCanvasRef.current = null;
    };
  }, []);

  if (use2DFallback) {
    return (
      <div
        className="relative flex h-full w-full items-center justify-center overflow-hidden"
        style={{
          background: `linear-gradient(180deg, ${makeup.backdropTopHex} 0%, ${makeup.backdropBottomHex} 100%)`,
        }}
      >
        <canvas
          ref={fallbackCanvasRef}
          aria-label="Pretty Piggie live animated glossy fashion doll"
          className="h-full w-full object-contain"
        />
      </div>
    );
  }

  return (
    <div
      className="relative h-full w-full overflow-hidden"
      style={{
        background: `linear-gradient(180deg, ${makeup.backdropTopHex} 0%, ${makeup.backdropBottomHex} 100%)`,
      }}
    >
      <WebGLStageErrorBoundary
        onError={() => {
          setContextLost(true);
          onFallbackActivated?.('webgl-init-error');
        }}
      >
        <Canvas
          dpr={dpr}
          gl={{
            antialias: true,
            alpha: true,
            preserveDrawingBuffer: true,
            powerPreference: 'high-performance',
          }}
          camera={{ position: [0, 0.14, 3.88], fov: 38, near: 0.1, far: 25 }}
          onCreated={({ gl, scene }) => {
            sceneCleanupRef.current?.();
            const domEl = gl.domElement;
            glCanvasRef.current = domEl;

            const onLost = (ev: Event) => {
              ev.preventDefault();
              setContextLost(true);
              onFallbackActivated?.('webglcontextlost');
            };
            const onRestored = () => {
              setContextLost(false);
            };

            domEl.addEventListener('webglcontextlost', onLost, false);
            domEl.addEventListener('webglcontextrestored', onRestored, false);

            sceneCleanupRef.current = () => {
              domEl.removeEventListener('webglcontextlost', onLost, false);
              domEl.removeEventListener('webglcontextrestored', onRestored, false);
              disposeSceneResources(scene);
            };
          }}
        >
          {/* Warm 4-Point Studio Beauty Lighting */}
          <ambientLight intensity={1.25} color="#FFF8FA" />
          <directionalLight
            position={[2.4, 3.2, 4.2]}
            intensity={1.45}
            color="#FFFDFB"
          />
          <pointLight
            position={[-2.6, 1.8, 2.5]}
            intensity={1.15}
            color="#FFD8E8"
          />
          <pointLight
            position={[2.2, -1.2, 2.2]}
            intensity={0.85}
            color="#FCE2CC"
          />
          <pointLight
            position={[0, 2.4, -2.2]}
            intensity={1.35}
            color="#FFF0F6"
          />

          <PiggieCharacter
            params={params}
            capturedBlendshapes={capturedBlendshapes}
            blendshapesRef={blendshapesRef}
            prefersReducedMotion={prefersReducedMotion}
          />
        </Canvas>
      </WebGLStageErrorBoundary>
    </div>
  );
}
