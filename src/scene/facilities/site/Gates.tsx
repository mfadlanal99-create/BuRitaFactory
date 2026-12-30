import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import type * as THREE from 'three';
import { MASTERPLAN } from '../../../config/masterplan';
import { evalFgTruckState, evalRmTruckState, getVisualTruckTime } from '../../../sim/logistics';
import { useBakeryStore } from '../../../store';
import { StaticMeshBatcher } from '../../StaticMeshBatcher';
import { getLabelTexture } from '../sceneTextures';

/**
 * Dual Segregated International Campus Gates (112 m apart):
 * 1. West Logistics Gate (X = -52, Z = 30.5 IN / 37.5 OUT):
 *    Architectural steel-truss portal canopy with recessed downlights, stone-clad pillars,
 *    glass-walled Logistics Security Guardhouse with AC & bollards, Driver Lounge with pitched roof & awning,
 *    Tire-Wash Trough, and live animated striped IN/OUT barrier arms with counterweight housings.
 * 2. South Main Staff & Visitor Gate (X = 42, Z = 100):
 *    Corporate cantilevered canopy archway with stone/brick-clad monumental pillars, recessed downlights,
 *    glass-walled Main Security Guardhouse, stainless pedestrian turnstile portal, and striped staff lane barriers.
 *    100% truck-free!
 */
export function SiteGates() {
  const showLabels = useBakeryStore((s) => s.layers.labels);
  const entryBoomRef = useRef<THREE.Group>(null);
  const exitBoomRef = useRef<THREE.Group>(null);

  const L = MASTERPLAN.logistics;
  const FC = MASTERPLAN.frontCampus;

  const logGateTex = useMemo(
    () =>
      getLabelTexture('GERBANG LOGISTIK & TRUK', 'KHUSUS RM / FG · WAJIB TIMBANG 60 T', {
        bg: '#0F172A',
        fg: '#FACC15',
        subFg: '#E2E8F0',
        border: '#FACC15',
        width: 512,
        height: 96,
        fontSize: 28,
        subFontSize: 17,
      }),
    []
  );

  const driverLoungeTex = useMemo(
    () =>
      getLabelTexture('LOUNGE & TOILET SOPIR', 'SOPIR DILARANG MASUK PRODUKSI', {
        bg: '#1E293B',
        fg: '#F8FAFC',
        subFg: '#FDE047',
        width: 360,
        height: 80,
        fontSize: 22,
        subFontSize: 15,
      }),
    []
  );

  const mainGateTex = useMemo(
    () =>
      getLabelTexture('PABRIK ROTI & BAKPAO BU RITA', 'GERBANG UTAMA STAF & TAMU · BEBAS TRUK', {
        bg: '#0F4C81',
        fg: '#FFFFFF',
        subFg: '#FDE047',
        border: '#38BDF8',
        width: 640,
        height: 112,
        fontSize: 32,
        subFontSize: 18,
      }),
    []
  );

  useFrame(() => {
    const t = getVisualTruckTime();
    const rm = evalRmTruckState(t);
    const fg = evalFgTruckState(t);
    const entryRatio = Math.max(rm.entryGateOpenRatio, fg.entryGateOpenRatio);
    const exitRatio = Math.max(rm.exitGateOpenRatio, fg.exitGateOpenRatio);
    // Entry arm extends along -Z: positive rotation.x lifts arm UPWARD (+Y)
    // Exit arm extends along +Z: negative rotation.x lifts arm UPWARD (+Y)
    if (entryBoomRef.current) {
      entryBoomRef.current.rotation.x = entryRatio * (Math.PI * 0.44);
    }
    if (exitBoomRef.current) {
      exitBoomRef.current.rotation.x = -exitRatio * (Math.PI * 0.44);
    }
  });

  const dlW = L.driverLounge.width;
  const dlD = L.driverLounge.depth;

  return (
    <group name="site-gates">
      <StaticMeshBatcher name="batched-site-gates">
        {/* ================= 1. WEST LOGISTICS GATE (X = -52) ================= */}
        <group position={L.gatehousePos}>
          {/* Raised Concrete Curbed Security Island */}
          <mesh position={[0, 0.14, 0]} receiveShadow>
            <boxGeometry args={[6.4, 0.28, 2.8]} />
            <meshStandardMaterial color="#94A3B8" roughness={0.82} />
          </mesh>
          {/* Yellow/Black Island Nose Safety Bollards */}
          {[-2.9, 2.9].map((bx, bi) =>
            [-0.9, 0.9].map((bz, bzi) => (
              <mesh key={`boll-${bi}-${bzi}`} position={[bx, 0.58, bz]}>
                <cylinderGeometry args={[0.075, 0.075, 0.9, 8]} />
                <meshStandardMaterial color="#FACC15" metalness={0.35} roughness={0.38} />
              </mesh>
            ))
          )}

          {/* Glass-Walled Logistics Security Guardhouse */}
          {/* Brick/Stone-clad lower wainscot base */}
          <mesh position={[0, 0.78, 0]} castShadow receiveShadow>
            <boxGeometry args={[3.9, 1.05, 2.2]} />
            <meshStandardMaterial color="#64748B" roughness={0.78} />
          </mesh>
          <mesh position={[0, 1.32, 0]}>
            <boxGeometry args={[4.02, 0.08, 2.32]} />
            <meshStandardMaterial color="#CBD5E1" roughness={0.6} />
          </mesh>
          {/* Wrap-around tinted security observation glass */}
          <mesh position={[0, 2.02, 0]}>
            <boxGeometry args={[3.78, 1.32, 2.08]} />
            <meshStandardMaterial
              color="#38BDF8"
              transparent
              opacity={0.44}
              roughness={0.1}
              metalness={0.3}
              depthWrite={false}
            />
          </mesh>
          {/* Dark aluminum corner & window mullions */}
          {[
            [-1.92, -1.06],
            [1.92, -1.06],
            [-1.92, 1.06],
            [1.92, 1.06],
            [0, -1.06],
            [0, 1.06],
          ].map(([mx, mz], mi) => (
            <mesh key={`gm-${mi}`} position={[mx, 2.02, mz]}>
              <boxGeometry args={[0.1, 1.36, 0.1]} />
              <meshStandardMaterial color="#1E293B" metalness={0.65} roughness={0.32} />
            </mesh>
          ))}
          {/* Overhanging cantilevered guardhouse roof with fascia */}
          <mesh position={[0, 2.78, 0]} castShadow>
            <boxGeometry args={[4.8, 0.22, 3.0]} />
            <meshStandardMaterial color="#1E293B" metalness={0.5} roughness={0.36} />
          </mesh>
          <mesh position={[0, 2.92, 0]}>
            <boxGeometry args={[4.5, 0.12, 2.7]} />
            <meshStandardMaterial color="#334155" metalness={0.5} roughness={0.4} />
          </mesh>
          {/* Interior Security Desk & Dual CCTV Monitors visible through wrap-around glass */}
          <mesh position={[0, 1.38, -0.45]}>
            <boxGeometry args={[2.4, 0.08, 0.65]} />
            <meshStandardMaterial color="#CBD5E1" roughness={0.5} />
          </mesh>
          {[-0.42, 0.42].map((mx, mi) => (
            <mesh key={`mon-w-${mi}`} position={[mx, 1.72, -0.58]}>
              <boxGeometry args={[0.52, 0.34, 0.05]} />
              <meshStandardMaterial
                color="#0F172A"
                emissive="#0284C7"
                emissiveIntensity={0.65}
              />
            </mesh>
          ))}
          {/* Horizontal Aluminum Sun-Shading Louver Brow around Guardhouse Eaves */}
          <mesh position={[0, 2.66, 0]}>
            <boxGeometry args={[4.4, 0.06, 2.65]} />
            <meshStandardMaterial color="#CBD5E1" metalness={0.65} roughness={0.3} />
          </mesh>
          {/* CCTV Pole & Red/Green Lane Traffic Signal mounted on West Guardhouse corner */}
          <group position={[-2.15, 0, -1.2]}>
            <mesh position={[0, 2.1, 0]}>
              <cylinderGeometry args={[0.045, 0.055, 4.2, 8]} />
              <meshStandardMaterial color="#334155" metalness={0.7} roughness={0.32} />
            </mesh>
            <mesh position={[-0.18, 4.1, 0]} rotation={[0.25, 0, 0.2]}>
              <boxGeometry args={[0.32, 0.16, 0.18]} />
              <meshStandardMaterial color="#F8FAFC" roughness={0.35} />
            </mesh>
            {/* Traffic signal housing (Red/Green) */}
            <mesh position={[0, 2.85, -0.18]}>
              <boxGeometry args={[0.22, 0.54, 0.2]} />
              <meshStandardMaterial color="#0F172A" roughness={0.4} />
            </mesh>
            <mesh position={[-0.12, 2.98, -0.18]} rotation={[0, 0, Math.PI / 2]}>
              <cylinderGeometry args={[0.07, 0.07, 0.04, 10]} />
              <meshStandardMaterial color="#EF4444" emissive="#EF4444" emissiveIntensity={1.4} toneMapped={false} />
            </mesh>
            <mesh position={[-0.12, 2.72, -0.18]} rotation={[0, 0, Math.PI / 2]}>
              <cylinderGeometry args={[0.07, 0.07, 0.04, 10]} />
              <meshStandardMaterial color="#22C55E" emissive="#22C55E" emissiveIntensity={1.8} toneMapped={false} />
            </mesh>
          </group>
          {/* Motorized Slatted Sliding Security Gate (parked open along North Logistics Fence track) */}
          <group position={[-1.8, 0, -9.8]}>
            <mesh position={[0, 0.03, 0]}>
              <boxGeometry args={[0.14, 0.06, 6.2]} />
              <meshStandardMaterial color="#475569" metalness={0.75} roughness={0.35} />
            </mesh>
            <mesh position={[0, 1.15, 0]}>
              <boxGeometry args={[0.1, 2.1, 5.8]} />
              <meshStandardMaterial color="#1E293B" metalness={0.72} roughness={0.35} transparent opacity={0.82} />
            </mesh>
          </group>

          {/* Architectural Steel-Truss Logistics Portal Canopy (spanning IN & OUT lanes Z = -7..+7) */}
          {/* Stone/Brick-clad Gate Pillar Plinths & Twin Steel H-Columns */}
          {[-6.5, 6.5].map((pz, pi) => (
            <group key={`lpil-${pi}`} position={[-1.8, 0, pz]}>
              {/* Stone-clad base pier */}
              <mesh position={[0, 1.1, 0]} castShadow receiveShadow>
                <boxGeometry args={[1.15, 2.2, 1.15]} />
                <meshStandardMaterial color="#57534E" roughness={0.82} />
              </mesh>
              <mesh position={[0, 2.24, 0]}>
                <boxGeometry args={[1.28, 0.12, 1.28]} />
                <meshStandardMaterial color="#CBD5E1" roughness={0.62} />
              </mesh>
              {/* Paired steel portal columns rising to truss */}
              <mesh position={[-0.28, 4.05, 0]}>
                <boxGeometry args={[0.24, 3.6, 0.34]} />
                <meshStandardMaterial color="#334155" metalness={0.68} roughness={0.34} />
              </mesh>
              <mesh position={[0.28, 4.05, 0]}>
                <boxGeometry args={[0.24, 3.6, 0.34]} />
                <meshStandardMaterial color="#334155" metalness={0.68} roughness={0.34} />
              </mesh>
            </group>
          ))}

          {/* Overhead Cantilever Truss Canopy Roof & Fascia (4.4 m deep along X, 14.4 m wide along Z) */}
          <mesh position={[-1.8, 5.75, 0]} castShadow>
            <boxGeometry args={[4.4, 0.78, 14.4]} />
            <meshStandardMaterial color="#0F172A" metalness={0.55} roughness={0.36} />
          </mesh>
          {/* High-visibility yellow safety fascia trim stripe */}
          <mesh position={[-1.8, 5.4, 0]}>
            <boxGeometry args={[4.48, 0.1, 14.48]} />
            <meshStandardMaterial color="#FACC15" roughness={0.4} />
          </mesh>
          {/* Exposed steel truss chords & diagonal struts along front/back canopy faces */}
          {[-4.2, -1.4, 1.4, 4.2].map((tz, ti) => (
            <mesh key={`ltruss-${ti}`} position={[-1.8, 5.2, tz]} rotation={[0.55, 0, 0]}>
              <boxGeometry args={[3.8, 0.12, 0.12]} />
              <meshStandardMaterial color="#64748B" metalness={0.7} roughness={0.32} />
            </mesh>
          ))}
          {/* Recessed LED Canopy Downlights over IN & OUT Truck Lanes */}
          {[-3.5, 3.5].map((lz, li) =>
            [-2.9, -0.7].map((lx, lxi) => (
              <mesh key={`ldn-${li}-${lxi}`} position={[lx, 5.34, lz]}>
                <cylinderGeometry args={[0.18, 0.18, 0.04, 10]} />
                <meshStandardMaterial
                  color="#FEF9C3"
                  emissive="#FEF3C7"
                  emissiveIntensity={1.8}
                  toneMapped={false}
                />
              </mesh>
            ))
          )}
        </group>

        {/* Disinfectant Tire-Wash Trough on Logistics IN Lane (X = -48.5, Z = 30.5) */}
        <group position={[-48.5, 0, L.entryLaneZ]}>
          <mesh position={[0, 0.015, 0]}>
            <boxGeometry args={[3.6, 0.03, 3.8]} />
            <meshStandardMaterial color="#0284C7" roughness={0.22} metalness={0.25} />
          </mesh>
          {/* Concrete wheel-wash side curbs */}
          {[-1.98, 1.98].map((cz, ci) => (
            <mesh key={ci} position={[0, 0.1, cz]}>
              <boxGeometry args={[3.8, 0.2, 0.22]} />
              <meshStandardMaterial color="#64748B" roughness={0.8} />
            </mesh>
          ))}
        </group>

        {/* Driver Lounge & Restroom Building (X: -49.5..-42.5, Z: 41..46) */}
        <group
          position={[
            L.driverLounge.x + dlW / 2,
            0,
            L.driverLounge.z + dlD / 2,
          ]}
        >
          {/* Concrete plinth foundation */}
          <mesh position={[0, 0.22, 0]} receiveShadow>
            <boxGeometry args={[dlW + 0.3, 0.44, dlD + 0.3]} />
            <meshStandardMaterial color="#475569" roughness={0.82} />
          </mesh>
          {/* Main masonry walls */}
          <mesh position={[0, 1.65, 0]} castShadow receiveShadow>
            <boxGeometry args={[dlW, 2.55, dlD]} />
            <meshStandardMaterial color="#E2E8F0" roughness={0.55} />
          </mesh>
          {/* Pitched Gable Corrugated Roof with Overhanging Eaves */}
          <mesh position={[0, 3.24, -dlD * 0.26]} rotation={[-0.24, 0, 0]} castShadow>
            <boxGeometry args={[dlW + 0.9, 0.14, dlD * 0.62]} />
            <meshStandardMaterial color="#334155" metalness={0.48} roughness={0.42} />
          </mesh>
          <mesh position={[0, 3.24, dlD * 0.26]} rotation={[0.24, 0, 0]} castShadow>
            <boxGeometry args={[dlW + 0.9, 0.14, dlD * 0.62]} />
            <meshStandardMaterial color="#334155" metalness={0.48} roughness={0.42} />
          </mesh>
          {/* Ridge cap */}
          <mesh position={[0, 3.64, 0]}>
            <boxGeometry args={[dlW + 0.94, 0.12, 0.28]} />
            <meshStandardMaterial color="#1E293B" metalness={0.55} roughness={0.38} />
          </mesh>
          {/* Recessed Aluminum-Framed Windows on South & North Faces */}
          {[-1.8, 1.8].map((wx, wi) => (
            <group key={`dlw-${wi}`} position={[wx, 1.72, dlD / 2 + 0.03]}>
              <mesh>
                <boxGeometry args={[1.4, 1.05, 0.08]} />
                <meshStandardMaterial color="#1E293B" metalness={0.6} roughness={0.35} />
              </mesh>
              <mesh position={[0, 0, 0.03]}>
                <boxGeometry args={[1.24, 0.88, 0.04]} />
                <meshStandardMaterial
                  color="#38BDF8"
                  transparent
                  opacity={0.48}
                  roughness={0.12}
                  depthWrite={false}
                />
              </mesh>
              {/* Window sill */}
              <mesh position={[0, -0.56, 0.07]}>
                <boxGeometry args={[1.52, 0.08, 0.18]} />
                <meshStandardMaterial color="#94A3B8" roughness={0.6} />
              </mesh>
            </group>
          ))}
          {/* Entrance Door with Glass Vision Panel & Cantilevered Metal Awning */}
          <group position={[0, 0, dlD / 2 + 0.03]}>
            <mesh position={[0, 1.32, 0]}>
              <boxGeometry args={[1.05, 2.1, 0.08]} />
              <meshStandardMaterial color="#334155" metalness={0.45} roughness={0.4} />
            </mesh>
            <mesh position={[0, 1.72, 0.04]}>
              <boxGeometry args={[0.56, 0.68, 0.03]} />
              <meshStandardMaterial
                color="#BAE6FD"
                transparent
                opacity={0.5}
                roughness={0.1}
                depthWrite={false}
              />
            </mesh>
            {/* Sloped metal entrance awning */}
            <mesh position={[0, 2.55, 0.56]} rotation={[0.2, 0, 0]}>
              <boxGeometry args={[1.85, 0.08, 1.15]} />
              <meshStandardMaterial color="#0F4C81" metalness={0.5} roughness={0.38} />
            </mesh>
          </group>
        </group>

        {/* ================= 2. SOUTH MAIN STAFF & VISITOR GATE (X = 42, Z = 100) ================= */}
        <group position={[FC.mainGateX, 0, FC.mainGateZ]}>
          {/* Monumental Brick/Stone-Clad Gate Pillars (spanning 24 m: X=30..54) */}
          {[-12.2, 12.2].map((px, pi) => (
            <group key={`mpil-${pi}`} position={[px, 0, 0]}>
              {/* Wide stone plinth base */}
              <mesh position={[0, 0.55, 0]} receiveShadow>
                <boxGeometry args={[1.65, 1.1, 2.2]} />
                <meshStandardMaterial color="#44403C" roughness={0.85} />
              </mesh>
              {/* Main architectural stone/brick pillar shaft */}
              <mesh position={[0, 3.3, 0]} castShadow receiveShadow>
                <boxGeometry args={[1.35, 4.6, 1.8]} />
                <meshStandardMaterial color="#78716C" roughness={0.8} />
              </mesh>
              {/* Corporate navy accent reveal strip */}
              <mesh position={[0, 3.3, 0.92]}>
                <boxGeometry args={[0.36, 4.4, 0.08]} />
                <meshStandardMaterial color="#0F4C81" roughness={0.38} metalness={0.28} />
              </mesh>
              {/* Chamfered concrete pillar capital */}
              <mesh position={[0, 5.65, 0]}>
                <boxGeometry args={[1.55, 0.18, 2.0]} />
                <meshStandardMaterial color="#CBD5E1" roughness={0.6} />
              </mesh>
            </group>
          ))}

          {/* Architectural Cantilevered Corporate Portal Canopy Roof (26.4 m x 5.2 m) */}
          <mesh position={[0, 6.08, -0.3]} castShadow>
            <boxGeometry args={[26.4, 0.92, 5.2]} />
            <meshStandardMaterial color="#0F4C81" roughness={0.36} metalness={0.32} />
          </mesh>
          {/* Upper standing-seam dark slate roof cap */}
          <mesh position={[0, 6.62, -0.3]}>
            <boxGeometry args={[25.8, 0.18, 4.8]} />
            <meshStandardMaterial color="#1E293B" metalness={0.55} roughness={0.38} />
          </mesh>
          {/* Sky-blue architectural soffit accent edge */}
          <mesh position={[0, 5.62, 2.32]}>
            <boxGeometry args={[26.45, 0.1, 0.08]} />
            <meshStandardMaterial color="#38BDF8" roughness={0.28} metalness={0.35} />
          </mesh>
          {/* Recessed warm LED downlights across the 24 m canopy soffit */}
          {[-9, -5.5, -2.5, 2.5, 5.5, 9].map((lx, li) => (
            <mesh key={`mdn-${li}`} position={[lx, 5.6, -0.3]}>
              <cylinderGeometry args={[0.2, 0.2, 0.04, 10]} />
              <meshStandardMaterial
                color="#FEF9C3"
                emissive="#FEF3C7"
                emissiveIntensity={1.7}
                toneMapped={false}
              />
            </mesh>
          ))}

          {/* Central Glass-Walled Main Security Guardhouse on Curbed Island */}
          <group position={[0, 0, -1.1]}>
            {/* Curbed concrete island */}
            <mesh position={[0, 0.14, 0]} receiveShadow>
              <boxGeometry args={[4.4, 0.28, 6.4]} />
              <meshStandardMaterial color="#94A3B8" roughness={0.82} />
            </mesh>
            {/* Stone/brick lower wainscot */}
            <mesh position={[0, 0.8, 0]} castShadow receiveShadow>
              <boxGeometry args={[3.4, 1.08, 4.4]} />
              <meshStandardMaterial color="#57534E" roughness={0.8} />
            </mesh>
            <mesh position={[0, 1.36, 0]}>
              <boxGeometry args={[3.52, 0.08, 4.52]} />
              <meshStandardMaterial color="#CBD5E1" roughness={0.58} />
            </mesh>
            {/* Wrap-around curtain-wall tinted glazing */}
            <mesh position={[0, 2.15, 0]}>
              <boxGeometry args={[3.28, 1.48, 4.28]} />
              <meshStandardMaterial
                color="#38BDF8"
                transparent
                opacity={0.44}
                roughness={0.1}
                metalness={0.32}
                depthWrite={false}
              />
            </mesh>
            {/* Aluminum corner & mid mullions */}
            {[
              [-1.66, -2.16],
              [1.66, -2.16],
              [-1.66, 2.16],
              [1.66, 2.16],
              [-1.66, 0],
              [1.66, 0],
            ].map(([mx, mz], mi) => (
              <mesh key={`mgm-${mi}`} position={[mx, 2.15, mz]}>
                <boxGeometry args={[0.1, 1.52, 0.1]} />
                <meshStandardMaterial color="#1E293B" metalness={0.65} roughness={0.3} />
              </mesh>
            ))}
            {/* Cantilevered overhanging guardhouse roof with aluminum sun-shading soffit */}
            <mesh position={[0, 3.04, 0]} castShadow>
              <boxGeometry args={[4.6, 0.24, 5.6]} />
              <meshStandardMaterial color="#0F4C81" roughness={0.38} metalness={0.32} />
            </mesh>
            <mesh position={[0, 2.9, 0]}>
              <boxGeometry args={[4.3, 0.05, 5.3]} />
              <meshStandardMaterial color="#CBD5E1" metalness={0.62} roughness={0.32} />
            </mesh>
            {/* Interior Security Desk & Dual CCTV Monitors visible through curtain-wall glass */}
            <mesh position={[0, 1.38, 0.85]}>
              <boxGeometry args={[2.2, 0.08, 0.7]} />
              <meshStandardMaterial color="#CBD5E1" roughness={0.5} />
            </mesh>
            {[-0.45, 0.45].map((mx, mi) => (
              <mesh key={`mon-m-${mi}`} position={[mx, 1.72, 1.0]}>
                <boxGeometry args={[0.52, 0.34, 0.05]} />
                <meshStandardMaterial
                  color="#0F172A"
                  emissive="#0284C7"
                  emissiveIntensity={0.65}
                />
              </mesh>
            ))}
            {/* Concrete Entry Step on North Side of Main Guardhouse */}
            <mesh position={[0, 0.18, -2.55]}>
              <boxGeometry args={[1.4, 0.22, 0.65]} />
              <meshStandardMaterial color="#CBD5E1" roughness={0.78} />
            </mesh>
            {/* Yellow/Black Island Nose Safety Bollards protecting Main Guardhouse */}
            {[-1.7, 1.7].map((bx, bi) =>
              [-2.85, 2.85].map((bz, bzi) => (
                <mesh key={`mboll-${bi}-${bzi}`} position={[bx, 0.56, bz]}>
                  <cylinderGeometry args={[0.07, 0.07, 0.86, 8]} />
                  <meshStandardMaterial color="#FACC15" metalness={0.38} roughness={0.36} />
                </mesh>
              ))
            )}
            {/* CCTV Security Pole & Convex Mirror on South-East Island Nose */}
            <group position={[1.9, 0, 2.9]}>
              <mesh position={[0, 2.2, 0]}>
                <cylinderGeometry args={[0.045, 0.055, 4.4, 8]} />
                <meshStandardMaterial color="#334155" metalness={0.7} roughness={0.32} />
              </mesh>
              <mesh position={[0, 4.35, 0.22]} rotation={[0.25, 0, 0]}>
                <boxGeometry args={[0.22, 0.16, 0.34]} />
                <meshStandardMaterial color="#F8FAFC" roughness={0.35} />
              </mesh>
              {/* Orange-rimmed convex traffic safety mirror */}
              <mesh position={[0.14, 2.4, 0.08]} rotation={[0, -0.35, 0]}>
                <cylinderGeometry args={[0.32, 0.32, 0.06, 14]} />
                <meshStandardMaterial color="#F97316" roughness={0.4} />
              </mesh>
            </group>
          </group>

          {/* Yellow/Black Rubber Speed Bumps across Staff Car Entry & Exit Lanes */}
          {[-6.2, 6.2].map((sx, si) => (
            <group key={`sbump-${si}`} position={[sx, 0.04, 1.8]}>
              {[-2.0, -1.2, -0.4, 0.4, 1.2, 2.0].map((bx, bi) => (
                <mesh key={bi} position={[bx, 0, 0]}>
                  <boxGeometry args={[0.76, 0.08, 0.42]} />
                  <meshStandardMaterial color={bi % 2 === 0 ? '#FACC15' : '#0F172A'} roughness={0.65} />
                </mesh>
              ))}
            </group>
          ))}

          {/* Pedestrian Stainless Turnstile Portal (West side of Main Gate: X = -10.5..-7.8) */}
          <group position={[-9.6, 0, -0.8]}>
            {/* Overhead stainless & glass shelter canopy */}
            <mesh position={[0, 2.55, 0]}>
              <boxGeometry args={[3.2, 0.14, 2.2]} />
              <meshStandardMaterial color="#334155" metalness={0.6} roughness={0.35} />
            </mesh>
            {[
              [-1.45, -0.95],
              [1.45, -0.95],
              [-1.45, 0.95],
              [1.45, 0.95],
            ].map(([px, pz], pi) => (
              <mesh key={`tp-${pi}`} position={[px, 1.28, pz]}>
                <cylinderGeometry args={[0.055, 0.055, 2.55, 8]} />
                <meshStandardMaterial color="#CBD5E1" metalness={0.8} roughness={0.24} />
              </mesh>
            ))}
            {/* 3 Brushed Stainless Tripod Turnstile Housings with Arms & Card Readers */}
            {[-0.95, 0, 0.95].map((tx, ti) => (
              <group key={`turn-${ti}`} position={[tx, 0, 0]}>
                <mesh position={[0, 0.52, 0]}>
                  <boxGeometry args={[0.26, 1.02, 1.15]} />
                  <meshStandardMaterial color="#CBD5E1" metalness={0.82} roughness={0.24} />
                </mesh>
                {/* Green RFID card reader status pad */}
                <mesh position={[0, 1.05, 0.42]}>
                  <boxGeometry args={[0.16, 0.04, 0.2]} />
                  <meshStandardMaterial
                    color="#22C55E"
                    emissive="#22C55E"
                    emissiveIntensity={1.4}
                    toneMapped={false}
                  />
                </mesh>
                {/* Stainless tripod arms extending into walkway */}
                {ti < 2 && (
                  <mesh position={[0.42, 0.82, 0]} rotation={[0, 0, Math.PI / 2]}>
                    <cylinderGeometry args={[0.025, 0.025, 0.62, 8]} />
                    <meshStandardMaterial color="#E2E8F0" metalness={0.85} roughness={0.2} />
                  </mesh>
                )}
              </group>
            ))}
          </group>

          {/* Staff Car Lane Striped Barrier Arms with Counterweight Motor Housings (tilted UPWARD into open position) */}
          {[
            { x: -3.2, dir: -1, tilt: -0.32 },
            { x: 3.2, dir: 1, tilt: 0.32 },
          ].map((b, bi) => (
            <group key={`sbar-${bi}`} position={[b.x, 0, -0.4]}>
              {/* Industrial barrier motor cabinet */}
              <mesh position={[0, 0.54, 0]}>
                <boxGeometry args={[0.38, 1.08, 0.36]} />
                <meshStandardMaterial color="#0F4C81" roughness={0.38} metalness={0.3} />
              </mesh>
              <mesh position={[0, 1.12, 0]}>
                <boxGeometry args={[0.42, 0.09, 0.4]} />
                <meshStandardMaterial color="#1E293B" roughness={0.35} metalness={0.5} />
              </mesh>
              {/* Striped boom arm with counterweight tail */}
              <group position={[0, 0.94, 0]} rotation={[0, 0, b.tilt]}>
                <mesh position={[-b.dir * 0.42, 0, 0]}>
                  <boxGeometry args={[0.68, 0.16, 0.14]} />
                  <meshStandardMaterial color="#334155" metalness={0.65} roughness={0.35} />
                </mesh>
                {[0, 1, 2, 3, 4, 5].map((seg) => (
                  <mesh key={seg} position={[b.dir * (0.4 + seg * 0.72), 0, 0]}>
                    <boxGeometry args={[0.7, 0.09, 0.08]} />
                    <meshStandardMaterial
                      color={seg % 2 === 0 ? '#F8FAFC' : '#DC2626'}
                      roughness={0.35}
                    />
                  </mesh>
                ))}
              </group>
            </group>
          ))}
        </group>
      </StaticMeshBatcher>

      {/* Live Animated Logistics Gate Striped Barrier Booms with Counterweight Housings (userData dynamic!) */}
      <group position={[L.westGateX + 0.5, 1.05, L.entryLaneZ + 2.1]} userData={{ dynamic: true }}>
        {/* Heavy Motor Cabinet + Status Beacon */}
        <mesh position={[0, -0.5, 0]}>
          <boxGeometry args={[0.42, 1.06, 0.42]} />
          <meshStandardMaterial color="#15803D" roughness={0.4} metalness={0.25} />
        </mesh>
        <mesh position={[0, 0.07, 0]}>
          <boxGeometry args={[0.46, 0.08, 0.46]} />
          <meshStandardMaterial color="#1E293B" roughness={0.35} metalness={0.5} />
        </mesh>
        <group ref={entryBoomRef}>
          {/* Counterweight block */}
          <mesh position={[0, 0, 0.48]}>
            <boxGeometry args={[0.16, 0.18, 0.62]} />
            <meshStandardMaterial color="#334155" metalness={0.68} roughness={0.34} />
          </mesh>
          {/* Red/White striped barrier arm */}
          {[0, 1, 2, 3, 4, 5].map((seg) => (
            <mesh key={seg} position={[0, 0, -(0.4 + seg * 0.7)]}>
              <boxGeometry args={[0.1, 0.11, 0.68]} />
              <meshStandardMaterial
                color={seg % 2 === 0 ? '#F8FAFC' : '#DC2626'}
                roughness={0.34}
              />
            </mesh>
          ))}
        </group>
      </group>

      <group position={[L.westGateX + 0.5, 1.05, L.exitLaneZ - 2.1]} userData={{ dynamic: true }}>
        {/* Heavy Motor Cabinet + Status Beacon */}
        <mesh position={[0, -0.5, 0]}>
          <boxGeometry args={[0.42, 1.06, 0.42]} />
          <meshStandardMaterial color="#D97706" roughness={0.4} metalness={0.25} />
        </mesh>
        <mesh position={[0, 0.07, 0]}>
          <boxGeometry args={[0.46, 0.08, 0.46]} />
          <meshStandardMaterial color="#1E293B" roughness={0.35} metalness={0.5} />
        </mesh>
        <group ref={exitBoomRef}>
          {/* Counterweight block */}
          <mesh position={[0, 0, -0.48]}>
            <boxGeometry args={[0.16, 0.18, 0.62]} />
            <meshStandardMaterial color="#334155" metalness={0.68} roughness={0.34} />
          </mesh>
          {/* Yellow/Black striped barrier arm */}
          {[0, 1, 2, 3, 4, 5].map((seg) => (
            <mesh key={seg} position={[0, 0, 0.4 + seg * 0.7]}>
              <boxGeometry args={[0.1, 0.11, 0.68]} />
              <meshStandardMaterial
                color={seg % 2 === 0 ? '#FACC15' : '#0F172A'}
                roughness={0.34}
              />
            </mesh>
          ))}
        </group>
      </group>

      {/* Gate Signage */}
      {showLabels && (
        <group name="site-gate-labels">
          <mesh position={[L.westGateX - 1.98, 5.75, 34.0]} rotation={[0, -Math.PI / 2, 0]}>
            <planeGeometry args={[8.4, 1.5]} />
            <meshBasicMaterial map={logGateTex} />
          </mesh>
          <mesh
            position={[
              L.driverLounge.x + dlW / 2,
              4.05,
              L.driverLounge.z + dlD + 0.35,
            ]}
          >
            <planeGeometry args={[3.8, 0.85]} />
            <meshBasicMaterial map={driverLoungeTex} />
          </mesh>
          <mesh position={[FC.mainGateX, 6.08, FC.mainGateZ + 2.36]}>
            <planeGeometry args={[12.4, 2.05]} />
            <meshBasicMaterial map={mainGateTex} />
          </mesh>
        </group>
      )}
    </group>
  );
}
