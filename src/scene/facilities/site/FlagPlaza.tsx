import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { MASTERPLAN } from '../../../config/masterplan';
import { StaticMeshBatcher } from '../../StaticMeshBatcher';

function makeIndonesiaFlagTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 170;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#DC2626';
  ctx.fillRect(0, 0, 256, 85);
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 85, 256, 85);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeBannerFlagTexture(bg: string, title: string, accent: string): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 170;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 256, 170);
  ctx.strokeStyle = accent;
  ctx.lineWidth = 10;
  ctx.strokeRect(10, 10, 236, 150);
  ctx.fillStyle = accent;
  ctx.font = 'bold 44px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(title, 128, 86);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Ceremonial Front Flag Plaza aligned strictly on the Lobby axis (X = 42, Z = 71).
 * 3 stainless flagpoles:
 * - Center: Bendera Merah Putih (TALLEST: 12.0 m)
 * - Left:   Bendera K3 (10.0 m)
 * - Right:  Bendera Perusahaan Bu Rita (10.0 m)
 */
export function SiteFlagPlaza() {
  const FP = MASTERPLAN.frontCampus.flagPlaza;
  const flagCenterRef = useRef<THREE.Group>(null);
  const flagLeftRef = useRef<THREE.Group>(null);
  const flagRightRef = useRef<THREE.Group>(null);

  const idTex = useMemo(() => makeIndonesiaFlagTexture(), []);
  const k3Tex = useMemo(() => makeBannerFlagTexture('#FFFFFF', 'K3', '#15803D'), []);
  const corpTex = useMemo(() => makeBannerFlagTexture('#0F4C81', 'BU RITA', '#FACC15'), []);

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime();
    if (flagCenterRef.current) flagCenterRef.current.rotation.y = Math.sin(t * 2.1) * 0.16;
    if (flagLeftRef.current) flagLeftRef.current.rotation.y = Math.sin(t * 2.1 + 0.8) * 0.15;
    if (flagRightRef.current) flagRightRef.current.rotation.y = Math.sin(t * 2.1 + 1.6) * 0.15;
  });

  const poles = [
    { x: -3.0, h: 10.0, flagW: 1.9, flagH: 1.25, tex: k3Tex },
    { x: 0.0, h: 12.0, flagW: 2.3, flagH: 1.5, tex: idTex }, // Merah Putih TALLEST
    { x: 3.0, h: 10.0, flagW: 1.9, flagH: 1.25, tex: corpTex },
  ];

  return (
    <group name="site-flag-plaza" position={[FP.centerX, 0, FP.centerZ]}>
      <StaticMeshBatcher name="batched-flag-plaza">
        {/* Stepped ceremonial stone planter island */}
        <mesh position={[0, 0.14, 0]}>
          <cylinderGeometry args={[FP.radius, FP.radius + 0.3, 0.28, 28]} />
          <meshStandardMaterial color="#E2E8F0" roughness={0.75} />
        </mesh>
        <mesh position={[0, 0.3, 0]}>
          <cylinderGeometry args={[FP.radius - 0.55, FP.radius - 0.55, 0.1, 24]} />
          <meshStandardMaterial color="#15803D" roughness={0.9} />
        </mesh>
        {/* 3 Brushed Stainless Flagpoles + Gold Finials */}
        {poles.map((p, idx) => (
          <group key={idx} position={[p.x, 0, 0]}>
            <mesh position={[0, 0.5, 0]}>
              <cylinderGeometry args={[0.28, 0.36, 0.45, 12]} />
              <meshStandardMaterial color="#CBD5E1" roughness={0.5} />
            </mesh>
            <mesh position={[0, p.h / 2 + 0.3, 0]}>
              <cylinderGeometry args={[0.055, 0.095, p.h, 12]} />
              <meshStandardMaterial color="#E2E8F0" metalness={0.88} roughness={0.22} />
            </mesh>
            <mesh position={[0, p.h + 0.42, 0]}>
              <sphereGeometry args={[0.14, 12, 10]} />
              <meshStandardMaterial color="#FACC15" metalness={0.85} roughness={0.2} />
            </mesh>
          </group>
        ))}
      </StaticMeshBatcher>

      {/* Dynamic waving flags */}
      <group
        ref={flagLeftRef}
        position={[poles[0].x + 0.06, poles[0].h + 0.3 - poles[0].flagH * 0.55, 0]}
        userData={{ dynamic: true }}
      >
        <mesh position={[poles[0].flagW / 2, 0, 0]}>
          <planeGeometry args={[poles[0].flagW, poles[0].flagH]} />
          <meshStandardMaterial map={poles[0].tex} side={THREE.DoubleSide} roughness={0.62} />
        </mesh>
      </group>
      <group
        ref={flagCenterRef}
        position={[poles[1].x + 0.06, poles[1].h + 0.3 - poles[1].flagH * 0.55, 0]}
        userData={{ dynamic: true }}
      >
        <mesh position={[poles[1].flagW / 2, 0, 0]}>
          <planeGeometry args={[poles[1].flagW, poles[1].flagH]} />
          <meshStandardMaterial map={poles[1].tex} side={THREE.DoubleSide} roughness={0.62} />
        </mesh>
      </group>
      <group
        ref={flagRightRef}
        position={[poles[2].x + 0.06, poles[2].h + 0.3 - poles[2].flagH * 0.55, 0]}
        userData={{ dynamic: true }}
      >
        <mesh position={[poles[2].flagW / 2, 0, 0]}>
          <planeGeometry args={[poles[2].flagW, poles[2].flagH]} />
          <meshStandardMaterial map={poles[2].tex} side={THREE.DoubleSide} roughness={0.62} />
        </mesh>
      </group>
    </group>
  );
}
