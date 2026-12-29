import { useMemo, useState } from 'react';
import type { ThreeEvent } from '@react-three/fiber';
import * as THREE from 'three';
import { FIVE_S_CONFIG } from '../../config/fiveS';
import { useBakeryStore } from '../../store';
import type { FiveSViolationSeed } from '../../types';
import { getLabelTexture } from '../facilities/sceneTextures';

function ViolationVisual({
  seed,
  found,
  hovered,
}: {
  seed: FiveSViolationSeed;
  found: boolean;
  hovered: boolean;
}) {
  const emissive = hovered && !found ? '#F59E0B' : '#000000';
  const emissiveIntensity = hovered && !found ? 0.35 : 0;

  switch (seed.visualType) {
    case 'tool_out_of_board':
      return (
        <group rotation={[0, 0.6, 0]}>
          <mesh position={[0, -0.24, 0]} rotation={[0, 0, Math.PI / 2]}>
            <cylinderGeometry args={[0.022, 0.022, 1.1, 8]} />
            <meshStandardMaterial color="#EAB308" emissive={emissive} emissiveIntensity={emissiveIntensity} />
          </mesh>
          <mesh position={[0.56, -0.23, 0]}>
            <boxGeometry args={[0.14, 0.08, 0.34]} />
            <meshStandardMaterial color="#CA8A04" emissive={emissive} emissiveIntensity={emissiveIntensity} />
          </mesh>
        </group>
      );

    case 'pallet_outside_tape':
      return (
        <group rotation={[0, 0.25, 0]}>
          <mesh position={[0, -0.17, 0]}>
            <boxGeometry args={[1.1, 0.14, 1.0]} />
            <meshStandardMaterial color="#A16207" roughness={0.85} emissive={emissive} emissiveIntensity={emissiveIntensity} />
          </mesh>
          <mesh position={[-0.18, 0.08, 0.1]}>
            <boxGeometry args={[0.52, 0.34, 0.62]} />
            <meshStandardMaterial color="#F3DFC1" roughness={0.8} emissive={emissive} emissiveIntensity={emissiveIntensity} />
          </mesh>
          <mesh position={[0.25, 0.04, -0.15]}>
            <boxGeometry args={[0.45, 0.28, 0.5]} />
            <meshStandardMaterial color="#E7D1B1" roughness={0.8} emissive={emissive} emissiveIntensity={emissiveIntensity} />
          </mesh>
        </group>
      );

    case 'airlock_door_open':
      return (
        <group>
          <mesh position={[0.18, -0.94, 0.22]} rotation={[0, -0.4, 0]}>
            <boxGeometry args={[0.24, 0.1, 0.12]} />
            <meshStandardMaterial color="#B45309" roughness={0.75} emissive={emissive} emissiveIntensity={emissiveIntensity} />
          </mesh>
          <mesh position={[0.45, -0.78, 0.25]}>
            <coneGeometry args={[0.14, 0.38, 4]} />
            <meshStandardMaterial color="#FACC15" emissive={emissive} emissiveIntensity={emissiveIntensity} />
          </mesh>
        </group>
      );

    case 'worker_no_hairnet':
      return (
        <group position={[0, -1.65, 0]}>
          <mesh position={[0, 0.92, 0]}>
            <boxGeometry args={[0.42, 0.6, 0.24]} />
            <meshStandardMaterial color="#F8FAFC" roughness={0.6} emissive={emissive} emissiveIntensity={emissiveIntensity} />
          </mesh>
          <mesh position={[-0.1, 0.34, 0]}>
            <boxGeometry args={[0.15, 0.68, 0.16]} />
            <meshStandardMaterial color="#E2E8F0" roughness={0.6} />
          </mesh>
          <mesh position={[0.1, 0.34, 0]}>
            <boxGeometry args={[0.15, 0.68, 0.16]} />
            <meshStandardMaterial color="#E2E8F0" roughness={0.6} />
          </mesh>
          <mesh position={[0, 1.44, 0]}>
            <sphereGeometry args={[0.17, 10, 10]} />
            <meshStandardMaterial color="#E7BC98" roughness={0.7} emissive={emissive} emissiveIntensity={emissiveIntensity} />
          </mesh>
          <mesh position={[0, 1.52, -0.02]}>
            <sphereGeometry args={[0.175, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.55]} />
            <meshStandardMaterial color="#1E1B18" roughness={0.85} />
          </mesh>
        </group>
      );

    case 'ilt_over_product':
      return (
        <group>
          <mesh position={[0, 0.35, 0]}>
            <cylinderGeometry args={[0.01, 0.01, 0.7, 6]} />
            <meshStandardMaterial color="#64748B" />
          </mesh>
          <mesh>
            <boxGeometry args={[0.72, 0.28, 0.18]} />
            <meshStandardMaterial color="#CBD5E1" metalness={0.7} roughness={0.3} emissive={emissive} emissiveIntensity={emissiveIntensity} />
          </mesh>
          <mesh position={[0, 0, 0.095]}>
            <boxGeometry args={[0.62, 0.14, 0.02]} />
            <meshStandardMaterial color="#93C5FD" emissive="#3B82F6" emissiveIntensity={2.0} />
          </mesh>
        </group>
      );

    case 'unlabeled_container':
      return (
        <group>
          <mesh position={[0, -0.45, 0]}>
            <cylinderGeometry args={[0.26, 0.22, 0.5, 12]} />
            <meshStandardMaterial color="#F1F5F9" transparent opacity={0.86} roughness={0.35} emissive={emissive} emissiveIntensity={emissiveIntensity} />
          </mesh>
          <mesh position={[0, -0.2, 0]}>
            <cylinderGeometry args={[0.27, 0.27, 0.05, 12]} />
            <meshStandardMaterial color="#CBD5E1" roughness={0.45} />
          </mesh>
          <mesh position={[0, -0.44, 0.24]} rotation={[0, 0, -0.18]}>
            <planeGeometry args={[0.18, 0.1]} />
            <meshBasicMaterial color="#FFFFFF" />
          </mesh>
        </group>
      );

    case 'blocked_apar':
      return (
        <group position={[0, -0.6, 0]}>
          <mesh position={[0, 0.72, 0]}>
            <boxGeometry args={[0.75, 0.06, 0.52]} />
            <meshStandardMaterial color="#CBD5E1" metalness={0.8} roughness={0.3} emissive={emissive} emissiveIntensity={emissiveIntensity} />
          </mesh>
          <mesh position={[0, 0.28, 0]}>
            <boxGeometry args={[0.75, 0.06, 0.52]} />
            <meshStandardMaterial color="#CBD5E1" metalness={0.8} roughness={0.3} />
          </mesh>
          {[[-0.34, -0.22], [0.34, -0.22], [-0.34, 0.22], [0.34, 0.22]].map(([lx, lz], i) => (
            <mesh key={i} position={[lx, 0.42, lz]}>
              <cylinderGeometry args={[0.02, 0.02, 0.84, 6]} />
              <meshStandardMaterial color="#94A3B8" metalness={0.8} roughness={0.3} />
            </mesh>
          ))}
        </group>
      );

    case 'spill_on_floor':
      return (
        <group>
          <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.04, 0]}>
            <circleGeometry args={[0.58, 14]} />
            <meshStandardMaterial
              color="#BAE6FD"
              transparent
              opacity={0.78}
              roughness={0.08}
              metalness={0.15}
              depthWrite={false}
              emissive={emissive}
              emissiveIntensity={emissiveIntensity}
            />
          </mesh>
          <mesh position={[0.28, -0.02, 0.14]} scale={[1.3, 0.25, 1.1]}>
            <sphereGeometry args={[0.22, 8, 6]} />
            <meshStandardMaterial color="#F8FAFC" roughness={0.95} />
          </mesh>
        </group>
      );
  }
}

function ViolationItem({ seed }: { seed: FiveSViolationSeed }) {
  const violationGameActive = useBakeryStore((s) => s.violationGameActive);
  const foundViolationIds = useBakeryStore((s) => s.foundViolationIds);
  const markViolationFound = useBakeryStore((s) => s.markViolationFound);
  const [hovered, setHovered] = useState(false);

  const found = foundViolationIds.includes(seed.id);

  const checkTex = useMemo(
    () =>
      getLabelTexture('✓ DITEMUKAN', undefined, {
        bg: '#15803D',
        fg: '#FFFFFF',
        border: '#86EFAC',
        width: 280,
        height: 76,
        fontSize: 32,
        radius: 14,
      }),
    []
  );

  const handleClick = (e: ThreeEvent<MouseEvent>) => {
    if (!violationGameActive || found) return;
    e.stopPropagation();
    markViolationFound(seed.id);
  };

  return (
    <group
      position={seed.position}
      onClick={handleClick}
      onPointerOver={(e) => {
        if (!violationGameActive || found) return;
        e.stopPropagation();
        setHovered(true);
        document.body.style.cursor = 'pointer';
      }}
      onPointerOut={() => {
        setHovered(false);
        document.body.style.cursor = 'auto';
      }}
    >
      {violationGameActive && !found && (
        <mesh visible={false}>
          <sphereGeometry args={[0.85, 8, 8]} />
          <meshBasicMaterial />
        </mesh>
      )}

      <ViolationVisual seed={seed} found={found} hovered={hovered} />

      {found && (
        <mesh position={[0, seed.visualType === 'spill_on_floor' ? 0.8 : 0.95, 0]}>
          <planeGeometry args={[1.3, 0.35]} />
          <meshBasicMaterial map={checkTex} transparent side={THREE.DoubleSide} />
        </mesh>
      )}
    </group>
  );
}

export function ViolationSeeds() {
  const violationGameActive = useBakeryStore((s) => s.violationGameActive);
  const foundViolationIds = useBakeryStore((s) => s.foundViolationIds);

  if (!violationGameActive && foundViolationIds.length === 0) return null;

  return (
    <group name="five-s-violation-seeds">
      {FIVE_S_CONFIG.violationSeeds.map((seed) => (
        <ViolationItem key={seed.id} seed={seed} />
      ))}
    </group>
  );
}
