import { Component, Suspense, type ReactNode, useCallback, useEffect, useRef, useState } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { type LightingMode, usePerfStore } from '../perfStore';
import { Building } from './Building';
import { CameraRig } from './CameraRig';
import { FacilitiesLayer } from './facilities/FacilitiesLayer';
import { FiveSLayer } from './fiveS/FiveSLayer';
import { FlowsLayer } from './flows/FlowsLayer';
import { HaccpBadges } from './HaccpBadges';
import { MachinesLayer } from './machines/MachinesLayer';
import { InstancedProducts } from './products/InstancedProducts';
import { Workers } from './Workers';
import { Zones } from './Zones';

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

class SceneErrorBoundary extends Component<{ children: ReactNode }, ErrorBoundaryState> {
  state: ErrorBoundaryState = { hasError: false, message: '' };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { hasError: true, message: error.message || 'Gagal memuat scene 3D.' };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div
          style={{
            width: '100%',
            height: '100%',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            background: '#E8EEF4',
            color: '#1E293B',
            padding: '24px',
            textAlign: 'center',
          }}
        >
          <h2 style={{ fontSize: '18px', fontWeight: 700, marginBottom: '8px' }}>
            Tampilan 3D Tidak Tersedia
          </h2>
          <p style={{ fontSize: '14px', color: '#475569', maxWidth: '420px' }}>
            Terjadi kendala WebGL saat merender simulasi pabrik. Muat ulang halaman atau pastikan
            akselerasi grafis browser aktif.
          </p>
          <code style={{ fontSize: '12px', color: '#B91C1C', marginTop: '12px' }}>
            {this.state.message}
          </code>
        </div>
      );
    }
    return this.props.children;
  }
}

function PerfStatsProbe({
  glRef,
}: {
  glRef: React.RefObject<THREE.WebGLRenderer | null>;
}) {
  const framesRef = useRef(0);
  const lastTimeRef = useRef(0);
  const lastCallsRef = useRef(0);
  const lastTrisRef = useRef(0);

  useEffect(() => {
    lastTimeRef.current = performance.now();
    const renderer = glRef.current;
    if (renderer) {
      renderer.info.autoReset = false;
    }
    return () => {
      if (renderer) {
        renderer.info.autoReset = true;
      }
    };
  }, [glRef]);

  useFrame(({ gl }) => {
    const frameCalls = gl.info.render.calls;
    const frameTris = gl.info.render.triangles;
    if (frameCalls > 0) {
      lastCallsRef.current = frameCalls;
      lastTrisRef.current = frameTris;
    }
    gl.info.reset();

    framesRef.current += 1;
    const now = performance.now();
    const elapsed = now - lastTimeRef.current;
    if (elapsed >= 500) {
      const fps = Math.round((framesRef.current * 1000) / elapsed);
      usePerfStore.getState().setPerfStats({
        fps,
        calls: lastCallsRef.current,
        triangles: lastTrisRef.current,
      });
      framesRef.current = 0;
      lastTimeRef.current = now;
    }
  });

  return null;
}

interface LightingPreset {
  sky: string;
  fogNear: number;
  fogFar: number;
  exposure: number;
  hemiSky: string;
  hemiGround: string;
  hemiIntensity: number;
  sunPos: [number, number, number];
  sunColor: string;
  sunIntensity: number;
  fillPos: [number, number, number];
  fillColor: string;
  fillIntensity: number;
}

const LIGHTING_PRESETS: Record<LightingMode, LightingPreset> = {
  dusk: {
    sky: '#C7D6E8',
    fogNear: 160,
    fogFar: 320,
    exposure: 1.04,
    hemiSky: '#93C5FD',
    hemiGround: '#475569',
    hemiIntensity: 0.96,
    sunPos: [56, 26, 48],
    sunColor: '#FFD9A8',
    sunIntensity: 2.35,
    fillPos: [-26, 24, -24],
    fillColor: '#BFDBFE',
    fillIntensity: 0.42,
  },
  day: {
    sky: '#DCE7F3',
    fogNear: 160,
    fogFar: 320,
    exposure: 1.02,
    hemiSky: '#EFF6FF',
    hemiGround: '#94A3B8',
    hemiIntensity: 1.02,
    sunPos: [48, 42, 34],
    sunColor: '#FFF7ED',
    sunIntensity: 2.3,
    fillPos: [-24, 28, -26],
    fillColor: '#DBEAFE',
    fillIntensity: 0.44,
  },
  night: {
    sky: '#0F172A',
    fogNear: 150,
    fogFar: 310,
    exposure: 1.06,
    hemiSky: '#CBD5E1',
    hemiGround: '#1E293B',
    hemiIntensity: 0.74,
    sunPos: [44, 38, 36],
    sunColor: '#93C5FD',
    sunIntensity: 0.68,
    fillPos: [-24, 26, -24],
    fillColor: '#60A5FA',
    fillIntensity: 0.22,
  },
};

function FactoryLights({
  lightingMode,
  glRef,
}: {
  lightingMode: LightingMode;
  glRef: React.RefObject<THREE.WebGLRenderer | null>;
}) {
  const dirRef = useRef<THREE.DirectionalLight>(null);
  const preset = LIGHTING_PRESETS[lightingMode];

  useEffect(() => {
    const renderer = glRef.current;
    if (renderer) {
      renderer.shadowMap.enabled = false;
      renderer.toneMappingExposure = preset.exposure;
    }
  }, [glRef, preset.exposure]);

  useEffect(() => {
    if (dirRef.current) {
      dirRef.current.target.position.set(30, 0, 22);
      dirRef.current.target.updateMatrixWorld();
    }
  }, [lightingMode]);

  return (
    <>
      <hemisphereLight args={[preset.hemiSky, preset.hemiGround, preset.hemiIntensity]} />
      <directionalLight
        key={`sun-${lightingMode}`}
        ref={dirRef}
        position={preset.sunPos}
        intensity={preset.sunIntensity}
        color={preset.sunColor}
        castShadow={false}
      />
      {/* Opposite cool fill light so shadows stay sculpted and legible */}
      <directionalLight
        position={preset.fillPos}
        intensity={preset.fillIntensity}
        color={preset.fillColor}
      />
      {/* Night-shift clean interior production-floor illumination (below 3.5m cleanroom ceiling) */}
      {lightingMode === 'night' && (
        <>
          <pointLight
            position={[18, 3.1, 18]}
            color="#FFF7ED"
            intensity={24}
            distance={55}
            decay={1.4}
            castShadow={false}
          />
          <pointLight
            position={[46, 3.1, 18]}
            color="#F8FAFC"
            intensity={24}
            distance={55}
            decay={1.4}
            castShadow={false}
          />
        </>
      )}
    </>
  );
}

function DeferredSceneContent({ onReady }: { onReady: () => void }) {
  const [stage, setStage] = useState(0);

  useEffect(() => {
    const id = requestAnimationFrame(() => {
      setStage(1);
      onReady();
    });
    return () => cancelAnimationFrame(id);
  }, [onReady]);

  return (
    <>
      <Building />
      <Zones />
      <MachinesLayer />
      <InstancedProducts />
      <HaccpBadges />
      <Workers />
      {stage >= 1 && (
        <>
          <FacilitiesLayer />
          <FiveSLayer />
          <FlowsLayer />
        </>
      )}
    </>
  );
}

export function FactoryScene() {
  const [contextLost, setContextLost] = useState(false);
  const [sceneReady, setSceneReady] = useState(false);
  const glRef = useRef<THREE.WebGLRenderer | null>(null);
  const lightingMode = usePerfStore((s) => s.lightingMode);
  const preset = LIGHTING_PRESETS[lightingMode];
  const handleSceneReady = useCallback(() => setSceneReady(true), []);

  if (contextLost) {
    return (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          background: '#E8EEF4',
          color: '#1E293B',
          fontSize: '14px',
          fontWeight: 600,
        }}
      >
        Konteks WebGL terputus. Silakan muat ulang halaman.
      </div>
    );
  }

  return (
    <SceneErrorBoundary>
      <div style={{ width: '100%', height: '100%', position: 'relative' }}>
        <Canvas
          shadows={false}
          dpr={1}
          gl={{
            antialias: true,
            powerPreference: 'high-performance',
            toneMapping: THREE.ACESFilmicToneMapping,
            toneMappingExposure: preset.exposure,
          }}
          camera={{ position: [32, 38, 72], fov: 42, near: 0.2, far: 420 }}
          onCreated={({ gl }) => {
            glRef.current = gl;
            gl.info.autoReset = false;
            const canvas = gl.domElement;
            const handleLost = (e: Event) => {
              e.preventDefault();
              setContextLost(true);
            };
            canvas.addEventListener('webglcontextlost', handleLost, false);
          }}
        >
          <color attach="background" args={[preset.sky]} />
          <fog attach="fog" args={[preset.sky, preset.fogNear, preset.fogFar]} />

          <PerfStatsProbe glRef={glRef} />
          <FactoryLights lightingMode={lightingMode} glRef={glRef} />

          <Suspense fallback={null}>
            <DeferredSceneContent onReady={handleSceneReady} />
          </Suspense>

          <CameraRig />
        </Canvas>
        {!sceneReady && (
          <div
            style={{
              position: 'absolute',
              inset: 0,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              background: 'rgba(220, 231, 243, 0.85)',
              color: '#1E293B',
              fontSize: '14px',
              fontWeight: 600,
              pointerEvents: 'none',
              zIndex: 5,
            }}
          >
            Memuat Pabrik 3D...
          </div>
        )}
      </div>
    </SceneErrorBoundary>
  );
}
