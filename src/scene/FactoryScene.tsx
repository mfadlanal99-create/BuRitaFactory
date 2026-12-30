import { Component, Suspense, type ReactNode, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { type LightingMode, usePerfStore } from '../perfStore';
import { MASTERPLAN } from '../config/masterplan';
import { useBakeryStore } from '../store';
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
    sky: '#BDD1E6',
    fogNear: 240,
    fogFar: 520,
    exposure: 1.06,
    hemiSky: '#BAE6FD',
    hemiGround: '#525E70',
    hemiIntensity: 0.82,
    sunPos: [82, 42, 74],
    sunColor: '#FFE0B5',
    sunIntensity: 2.55,
    fillPos: [-48, 36, -42],
    fillColor: '#BFDBFE',
    fillIntensity: 0.46,
  },
  day: {
    sky: '#CFE2F5',
    fogNear: 240,
    fogFar: 520,
    exposure: 1.04,
    hemiSky: '#E0F2FE',
    hemiGround: '#64748B',
    hemiIntensity: 0.88,
    sunPos: [76, 62, 56],
    sunColor: '#FFF9EE',
    sunIntensity: 2.45,
    fillPos: [-46, 38, -40],
    fillColor: '#DBEAFE',
    fillIntensity: 0.48,
  },
  night: {
    sky: '#0B1324',
    fogNear: 220,
    fogFar: 480,
    exposure: 1.08,
    hemiSky: '#94A3B8',
    hemiGround: '#1E293B',
    hemiIntensity: 0.65,
    sunPos: [64, 50, 50],
    sunColor: '#93C5FD',
    sunIntensity: 0.72,
    fillPos: [-36, 34, -34],
    fillColor: '#60A5FA',
    fillIntensity: 0.24,
  },
};

/**
 * Lightweight Procedural Architectural Sky Dome (1 sphere, 0 PMREM/IBL overhead).
 */
function ArchitecturalSkyDome({ lightingMode }: { lightingMode: LightingMode }) {
  const skyMat = useMemo(() => {
    const topHex =
      lightingMode === 'night' ? '#070D1A' : lightingMode === 'dusk' ? '#4F81B8' : '#3B82C4';
    const midHex =
      lightingMode === 'night' ? '#111E36' : lightingMode === 'dusk' ? '#A7C4E0' : '#A9D0F5';
    const botHex =
      lightingMode === 'night' ? '#1E293B' : lightingMode === 'dusk' ? '#F3DEC5' : '#E8F2FC';
    return new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      uniforms: {
        topColor: { value: new THREE.Color(topHex) },
        midColor: { value: new THREE.Color(midHex) },
        botColor: { value: new THREE.Color(botHex) },
      },
      vertexShader: `
        varying vec3 vWorldPosition;
        void main() {
          vec4 worldPosition = modelMatrix * vec4(position, 1.0);
          vWorldPosition = worldPosition.xyz;
          gl_Position = projectionMatrix * viewMatrix * worldPosition;
        }
      `,
      fragmentShader: `
        uniform vec3 topColor;
        uniform vec3 midColor;
        uniform vec3 botColor;
        varying vec3 vWorldPosition;
        void main() {
          float h = normalize(vWorldPosition + vec3(0.0, 20.0, 0.0)).y;
          vec3 col = mix(botColor, midColor, smoothstep(0.0, 0.24, max(h, 0.0)));
          col = mix(col, topColor, smoothstep(0.22, 0.78, max(h, 0.0)));
          gl_FragColor = vec4(col, 1.0);
        }
      `,
    });
  }, [lightingMode]);

  useEffect(() => {
    return () => {
      skyMat.dispose();
    };
  }, [skyMat]);

  return (
    <mesh position={[33, 0, 30]} material={skyMat} renderOrder={-10}>
      <sphereGeometry args={[320, 24, 16]} />
    </mesh>
  );
}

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
      dirRef.current.target.position.set(38, 0, 30);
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
      {/* Night-shift clean interior production-floor illumination (below 6.0m/6.5m cleanroom ceilings) */}
      {lightingMode === 'night' && (
        <>
          <pointLight
            position={[32, 5.4, 22]}
            color="#FFF7ED"
            intensity={36}
            distance={75}
            decay={1.4}
            castShadow={false}
          />
          <pointLight
            position={[64, 5.8, 22]}
            color="#F8FAFC"
            intensity={36}
            distance={75}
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

/**
 * Interactive "Drop to Walk" ground target picker:
 * Mounted ONLY when dropToWalkMode is active. Hovering shows a crisp glowing cyan reticle
 * anywhere inside or outside the 170x140 m campus; clicking drops the user straight into Walk Mode there!
 */
function DropToWalkOverlay() {
  const dropToWalkMode = useBakeryStore((s) => s.dropToWalkMode);
  const dropWalkAt = useBakeryStore((s) => s.dropWalkAt);
  const setDropToWalkMode = useBakeryStore((s) => s.setDropToWalkMode);
  const reticleRef = useRef<THREE.Group>(null);
  const C = MASTERPLAN.campus;

  useEffect(() => {
    if (!dropToWalkMode) return;
    const prevCursor = document.body.style.cursor;
    document.body.style.cursor = 'crosshair';
    const onKey = (e: KeyboardEvent) => {
      if (e.code === 'Escape') setDropToWalkMode(false);
    };
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.cursor = prevCursor;
      window.removeEventListener('keydown', onKey);
    };
  }, [dropToWalkMode, setDropToWalkMode]);

  if (!dropToWalkMode) return null;

  return (
    <group name="drop-to-walk-overlay">
      <mesh
        rotation={[-Math.PI / 2, 0, 0]}
        position={[C.centerX, 0.08, C.centerZ]}
        onPointerMove={(e) => {
          e.stopPropagation();
          if (reticleRef.current) {
            reticleRef.current.visible = true;
            reticleRef.current.position.set(e.point.x, 0.14, e.point.z);
          }
        }}
        onPointerOut={() => {
          if (reticleRef.current) reticleRef.current.visible = false;
        }}
        onClick={(e) => {
          e.stopPropagation();
          const cx = Math.max(C.minX + 1.5, Math.min(C.maxX - 1.5, e.point.x));
          const cz = Math.max(C.minZ + 1.5, Math.min(C.maxZ - 1.5, e.point.z));
          dropWalkAt(cx, cz);
        }}
      >
        <planeGeometry args={[C.width - 2, C.depth - 2]} />
        <meshBasicMaterial transparent opacity={0} depthWrite={false} />
      </mesh>
      <group ref={reticleRef} visible={false}>
        <mesh rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[0.55, 0.85, 28]} />
          <meshBasicMaterial color="#0EA5E9" side={THREE.DoubleSide} transparent opacity={0.92} />
        </mesh>
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.02, 0]}>
          <circleGeometry args={[0.2, 16]} />
          <meshBasicMaterial color="#38BDF8" side={THREE.DoubleSide} />
        </mesh>
      </group>
    </group>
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
          camera={{ position: [32, 38, 72], fov: 42, near: 0.2, far: 480 }}
          onCreated={({ gl }) => {
            glRef.current = gl;
            gl.shadowMap.enabled = false;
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

          <ArchitecturalSkyDome lightingMode={lightingMode} />
          <PerfStatsProbe glRef={glRef} />
          <FactoryLights lightingMode={lightingMode} glRef={glRef} />

          <Suspense fallback={null}>
            <DeferredSceneContent onReady={handleSceneReady} />
          </Suspense>

          <DropToWalkOverlay />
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
