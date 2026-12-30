import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import type * as THREE from 'three';
import { MASTERPLAN } from '../../config/masterplan';
import { useBakeryStore } from '../../store';
import { StaticMeshBatcher } from '../StaticMeshBatcher';
import { getLabelTexture } from './sceneTextures';

/** Helper: vertical caged safety ladder along Y (0..height), facing +Z or rotated via parent */
function CagedLadder({
  position,
  rotationY = 0,
  height = 4.2,
  cageStart = 2.0,
}: {
  position: [number, number, number];
  rotationY?: number;
  height?: number;
  cageStart?: number;
}) {
  const rungCount = Math.max(4, Math.floor(height / 0.36));
  const hoopCount = Math.max(2, Math.floor((height - cageStart) / 0.9) + 1);
  return (
    <group position={position} rotation={[0, rotationY, 0]}>
      {/* Twin steel side rails */}
      {[-0.22, 0.22].map((rx, i) => (
        <mesh key={`rail-${i}`} position={[rx, height / 2, 0]}>
          <boxGeometry args={[0.045, height + 0.9, 0.045]} />
          <meshStandardMaterial color="#FACC15" metalness={0.4} roughness={0.38} />
        </mesh>
      ))}
      {/* Horizontal rungs */}
      {Array.from({ length: rungCount }, (_, i) => 0.32 + i * 0.36).map((ry, i) => (
        <mesh key={`rung-${i}`} position={[0, ry, 0]} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.016, 0.016, 0.44, 6]} />
          <meshStandardMaterial color="#FACC15" metalness={0.4} roughness={0.38} />
        </mesh>
      ))}
      {/* Safety cage hoops */}
      {Array.from({ length: hoopCount }, (_, i) => cageStart + i * 0.9).map((hy, i) => (
        <mesh key={`hoop-${i}`} position={[0, hy, 0.34]} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[0.34, 0.02, 6, 12, Math.PI]} />
          <meshStandardMaterial color="#FACC15" metalness={0.4} roughness={0.38} />
        </mesh>
      ))}
    </group>
  );
}

/**
 * Masterplan v2 Campus Environmental, Utility-Pad & Staff Welfare Facilities:
 * 1. Closed-Tank WWTP / IPAL + Biofilter (NW Downwind, X: -42..-18, Z: -38..-18)
 * 2. Rear Waste Yard: TPS Portal Shed + Bunded TPS B3 + Chemical Store (X: -12..8, Z: -38..-24)
 * 3. Fire Pump House + 250 m3 Bolted-Steel Hydrant Reservoir (X: 10..24, Z: -36..-24)
 * 4. Stepped FRP Cooling Tower Pad with 2 live spinning fans (X: 76..84, Z: -36..-28)
 * 5. WTP Filtration Skid & Stainless Water Tanks (X: 86..104, Z: -36..-22)
 * 6. Staff Musholah Al-Barokah — Indonesian Mosque with Tiered Roof, Dome, Serambi & Wudhu (X: 96..110, Z: 54..66)
 * 7. Staff Smoking Shelter — Timber & Steel Slatted Pavilion (X: 106, Z: 90)
 */
export function CampusSupportFacilities() {
  const showLabels = useBakeryStore((s) => s.layers.labels);
  const running = useBakeryStore((s) => s.running);
  const fan1Ref = useRef<THREE.Group>(null);
  const fan2Ref = useRef<THREE.Group>(null);

  const RF = MASTERPLAN.rearFacilities;
  const FC = MASTERPLAN.frontCampus;

  useFrame((_, delta) => {
    if (!running) return;
    const step = Math.min(delta, 0.05) * 6.5;
    if (fan1Ref.current) fan1Ref.current.rotation.y += step;
    if (fan2Ref.current) fan2Ref.current.rotation.y -= step;
  });

  const signs = useMemo(
    () => ({
      wwtp: getLabelTexture('WWTP / IPAL TERTUTUP', 'BIOFILTER · DOWNWIND NW · KLHK', {
        bg: '#064E3B',
        fg: '#FFFFFF',
        subFg: '#6EE7B7',
        width: 420,
        height: 84,
        fontSize: 25,
        subFontSize: 15,
      }),
      waste: getLabelTexture('YARD TPS · TPS B3 · KIMIA', 'BER-BUND · PERMEN LHK 6/2021', {
        bg: '#7C2D12',
        fg: '#FFFFFF',
        subFg: '#FDE047',
        width: 420,
        height: 84,
        fontSize: 24,
        subFontSize: 15,
      }),
      firePump: getLabelTexture('R. POMPA HIDRAN & RESERVOIR', 'ELEKTRIK · DIESEL · JOCKEY · 250 m³', {
        bg: '#991B1B',
        fg: '#FFFFFF',
        subFg: '#FECACA',
        width: 420,
        height: 84,
        fontSize: 22,
        subFontSize: 15,
      }),
      cooling: getLabelTexture('COOLING TOWER', '≥ 42 M DARI BOILER · PROSES', {
        bg: '#0369A1',
        fg: '#FFFFFF',
        subFg: '#BAE6FD',
        width: 360,
        height: 80,
        fontSize: 24,
        subFontSize: 15,
      }),
      wtp: getLabelTexture('WTP & TANGKI AIR', 'SAND · CARBON · RO · UV', {
        bg: '#0C4A6E',
        fg: '#FFFFFF',
        subFg: '#7DD3FC',
        width: 380,
        height: 80,
        fontSize: 24,
        subFontSize: 15,
      }),
      musholah: getLabelTexture('MUSHOLAH AL-BAROKAH', 'ZONA STAF BERSIH · BEBAS TRUK', {
        bg: '#065F46',
        fg: '#FFFFFF',
        subFg: '#FDE68A',
        border: '#FACC15',
        width: 400,
        height: 84,
        fontSize: 24,
        subFontSize: 15,
      }),
      smoking: getLabelTexture('AREA MEROKOK', 'KHUSUS KARYAWAN · ≥ 10 M PINTU', {
        bg: '#334155',
        fg: '#F8FAFC',
        subFg: '#FACC15',
        width: 340,
        height: 76,
        fontSize: 22,
        subFontSize: 14,
      }),
    }),
    []
  );

  const ctCx = RF.coolingTower.x + RF.coolingTower.width / 2; // 80
  const ctCz = RF.coolingTower.z + RF.coolingTower.depth / 2; // -32
  const muCx = FC.musholah.x + FC.musholah.width / 2; // 103
  const muCz = FC.musholah.z + FC.musholah.depth / 2; // 60

  return (
    <group name="campus-support-facilities-v2">
      <StaticMeshBatcher name="batched-campus-support-v2">
        {/* ================= 1. CLOSED-TANK WWTP / IPAL + BIOFILTER (NW DOWNWIND) ================= */}
        <group position={[RF.wwtp.x + RF.wwtp.width / 2, 0, RF.wwtp.z + RF.wwtp.depth / 2]}>
          {/* Concrete containment pad */}
          <mesh position={[0, 0.08, 0]} receiveShadow>
            <boxGeometry args={[RF.wwtp.width, 0.16, RF.wwtp.depth]} />
            <meshStandardMaterial color="#94A3B8" roughness={0.86} />
          </mesh>

          {/* 3 Circular Ribbed Concrete Reactor Tanks (Equalization, Anaerobic, Aerobic) */}
          {[-6.8, 0.0, 6.8].map((tx, idx) => (
            <group key={`rx-${idx}`} position={[tx, 0, -3.2]}>
              {/* Main concrete cylinder */}
              <mesh position={[0, 1.55, 0]} castShadow receiveShadow>
                <cylinderGeometry args={[2.7, 2.75, 2.95, 20]} />
                <meshStandardMaterial color="#CBD5E1" roughness={0.72} />
              </mesh>
              {/* Vertical structural concrete buttress ribs around perimeter */}
              {Array.from({ length: 8 }, (_, ri) => (ri * Math.PI) / 4).map((ang, ri) => (
                <mesh
                  key={`rib-${ri}`}
                  position={[Math.cos(ang) * 2.76, 1.55, Math.sin(ang) * 2.76]}
                  rotation={[0, -ang, 0]}
                >
                  <boxGeometry args={[0.16, 2.9, 0.18]} />
                  <meshStandardMaterial color="#94A3B8" roughness={0.76} />
                </mesh>
              ))}
              {/* Bolted steel tension rings */}
              {[0.9, 2.1].map((ry, ri) => (
                <mesh key={`band-${ri}`} position={[0, ry, 0]} rotation={[Math.PI / 2, 0, 0]}>
                  <torusGeometry args={[2.78, 0.045, 6, 24]} />
                  <meshStandardMaterial color="#475569" metalness={0.68} roughness={0.35} />
                </mesh>
              ))}
              {/* Sealed FRP conical odor-control dome cover + top hatch */}
              <mesh position={[0, 3.38, 0]} castShadow>
                <coneGeometry args={[2.86, 0.85, 20]} />
                <meshStandardMaterial color="#0F766E" roughness={0.44} />
              </mesh>
              <mesh position={[0, 3.84, 0]}>
                <cylinderGeometry args={[0.38, 0.42, 0.22, 12]} />
                <meshStandardMaterial color="#334155" metalness={0.6} roughness={0.38} />
              </mesh>
            </group>
          ))}

          {/* Elevated Steel Top Access Catwalk spanning all 3 Reactor Tanks with Yellow Safety Handrails */}
          <group position={[0, 3.12, -0.35]}>
            {/* Galvanized steel grating walkway deck */}
            <mesh position={[0, 0, 0]}>
              <boxGeometry args={[18.8, 0.1, 1.05]} />
              <meshStandardMaterial color="#64748B" metalness={0.65} roughness={0.42} />
            </mesh>
            {/* Support steel columns down to pad */}
            {[-8.8, -3.4, 3.4, 8.8].map((sx, si) => (
              <mesh key={`cwcol-${si}`} position={[sx, -1.52, 0]}>
                <boxGeometry args={[0.14, 3.05, 0.14]} />
                <meshStandardMaterial color="#475569" metalness={0.65} roughness={0.38} />
              </mesh>
            ))}
            {/* Yellow safety handrails (top & mid rails + stanchions on both sides) */}
            {[-0.48, 0.48].map((rz, rzi) => (
              <group key={`hr-${rzi}`}>
                <mesh position={[0, 1.05, rz]}>
                  <boxGeometry args={[18.8, 0.05, 0.05]} />
                  <meshStandardMaterial color="#FACC15" metalness={0.35} roughness={0.38} />
                </mesh>
                <mesh position={[0, 0.55, rz]}>
                  <boxGeometry args={[18.8, 0.04, 0.04]} />
                  <meshStandardMaterial color="#FACC15" metalness={0.35} roughness={0.38} />
                </mesh>
                {Array.from({ length: 10 }, (_, pi) => -9.0 + pi * 2.0).map((px, pi) => (
                  <mesh key={`post-${pi}`} position={[px, 0.54, rz]}>
                    <boxGeometry args={[0.045, 1.08, 0.045]} />
                    <meshStandardMaterial color="#FACC15" metalness={0.35} roughness={0.38} />
                  </mesh>
                ))}
              </group>
            ))}
          </group>
          {/* Vertical Caged Inspection Ladder climbing to Catwalk */}
          <CagedLadder position={[-9.5, 0.16, -0.35]} rotationY={-Math.PI / 2} height={3.1} cageStart={1.8} />

          {/* Circular Ribbed Concrete Clarifier Basin + Radial Steel Scraper Bridge */}
          <group position={[-5.6, 0, 4.8]}>
            <mesh position={[0, 1.15, 0]} castShadow receiveShadow>
              <cylinderGeometry args={[3.25, 3.3, 2.15, 22]} />
              <meshStandardMaterial color="#64748B" roughness={0.72} />
            </mesh>
            {/* Clarified turquoise water surface */}
            <mesh position={[0, 2.18, 0]} rotation={[-Math.PI / 2, 0, 0]}>
              <circleGeometry args={[3.0, 22]} />
              <meshStandardMaterial color="#0EA5E9" roughness={0.18} metalness={0.12} />
            </mesh>
            {/* Center feed-well cylinder */}
            <mesh position={[0, 2.24, 0]}>
              <cylinderGeometry args={[0.62, 0.62, 0.25, 14]} />
              <meshStandardMaterial color="#334155" metalness={0.6} roughness={0.35} />
            </mesh>
            {/* Radial Steel Scraper Catwalk Bridge with Yellow Handrails */}
            <mesh position={[0, 2.45, 0]}>
              <boxGeometry args={[6.7, 0.12, 0.85]} />
              <meshStandardMaterial color="#94A3B8" metalness={0.68} roughness={0.36} />
            </mesh>
            {[-0.4, 0.4].map((hz, hi) => (
              <mesh key={`chr-${hi}`} position={[0, 3.38, hz]}>
                <boxGeometry args={[6.7, 0.05, 0.05]} />
                <meshStandardMaterial color="#FACC15" metalness={0.35} roughness={0.38} />
              </mesh>
            ))}
          </group>

          {/* Blower Mechanical House, Piping Headers & Flanged Biofilter Odor-Scrubber Stack */}
          <group position={[4.8, 0, 4.6]}>
            {/* Blower room masonry + pitched roof */}
            <mesh position={[0, 1.65, 0]} castShadow receiveShadow>
              <boxGeometry args={[6.2, 3.1, 4.2]} />
              <meshStandardMaterial color="#0F766E" roughness={0.5} />
            </mesh>
            <mesh position={[0, 3.45, -1.08]} rotation={[-0.2, 0, 0]}>
              <boxGeometry args={[6.6, 0.14, 2.4]} />
              <meshStandardMaterial color="#334155" metalness={0.5} roughness={0.4} />
            </mesh>
            <mesh position={[0, 3.45, 1.08]} rotation={[0.2, 0, 0]}>
              <boxGeometry args={[6.6, 0.14, 2.4]} />
              <meshStandardMaterial color="#334155" metalness={0.5} roughness={0.4} />
            </mesh>
            {/* Blower Air Piping Header Manifold running North to Reactor Tanks */}
            <mesh position={[-1.4, 1.6, -2.55]} rotation={[0, 0, Math.PI / 2]}>
              <cylinderGeometry args={[0.14, 0.14, 11.4, 10]} />
              <meshStandardMaterial color="#0284C7" metalness={0.55} roughness={0.34} />
            </mesh>
            {/* Cylindrical FRP Odor-Scrubber Vessel + Tall Flanged Exhaust Stack */}
            <mesh position={[4.2, 2.1, -0.3]} castShadow>
              <cylinderGeometry args={[1.05, 1.05, 4.0, 16]} />
              <meshStandardMaterial color="#0F766E" roughness={0.45} />
            </mesh>
            {/* Flanged horizontal duct connecting Blower House to Scrubber */}
            <mesh position={[3.3, 3.2, -0.3]} rotation={[0, 0, Math.PI / 2]}>
              <cylinderGeometry args={[0.26, 0.26, 1.5, 10]} />
              <meshStandardMaterial color="#64748B" metalness={0.65} roughness={0.35} />
            </mesh>
            {/* Tall flanged exhaust stack */}
            <mesh position={[4.2, 5.4, -0.3]} castShadow>
              <cylinderGeometry args={[0.32, 0.36, 4.2, 12]} />
              <meshStandardMaterial color="#475569" metalness={0.68} roughness={0.34} />
            </mesh>
            {/* Stack flange rings */}
            {[4.2, 5.6, 7.0].map((fy, fi) => (
              <mesh key={`fl-${fi}`} position={[4.2, fy, -0.3]} rotation={[Math.PI / 2, 0, 0]}>
                <torusGeometry args={[0.38, 0.05, 6, 14]} />
                <meshStandardMaterial color="#334155" metalness={0.72} roughness={0.32} />
              </mesh>
            ))}
          </group>
        </group>

        {/* ================= 2. REAR WASTE YARD: OPEN PORTAL TPS SHED + BUNDED B3 & CHEMICAL STORE ================= */}
        <group position={[RF.wasteYard.x + RF.wasteYard.width / 2, 0, RF.wasteYard.z + RF.wasteYard.depth / 2]}>
          {/* Concrete yard slab */}
          <mesh position={[0, 0.08, 0]} receiveShadow>
            <boxGeometry args={[RF.wasteYard.width, 0.16, RF.wasteYard.depth]} />
            <meshStandardMaterial color="#94A3B8" roughness={0.86} />
          </mesh>

          {/* West Half: Open Steel Portal-Frame TPS Shed with Pitched Corrugated Roof & Trusses */}
          <group position={[-4.8, 0, -0.6]}>
            {/* Low reinforced concrete push-wall on rear & west edge */}
            <mesh position={[0, 0.85, -4.1]} receiveShadow>
              <boxGeometry args={[9.0, 1.5, 0.24]} />
              <meshStandardMaterial color="#64748B" roughness={0.82} />
            </mesh>
            <mesh position={[-4.4, 0.85, 0]} receiveShadow>
              <boxGeometry args={[0.24, 1.5, 8.2]} />
              <meshStandardMaterial color="#64748B" roughness={0.82} />
            </mesh>
            {/* 6 Structural Steel Portal Columns */}
            {[-4.2, 0, 4.2].map((cx, ci) =>
              [-3.9, 3.9].map((cz, czi) => (
                <mesh key={`tpscol-${ci}-${czi}`} position={[cx, 2.05, cz]} castShadow>
                  <boxGeometry args={[0.22, 3.9, 0.22]} />
                  <meshStandardMaterial color="#334155" metalness={0.68} roughness={0.34} />
                </mesh>
              ))
            )}
            {/* Pitched Steel Roof Trusses */}
            {[-4.2, 0, 4.2].map((tx, ti) => (
              <mesh key={`tpstr-${ti}`} position={[tx, 3.85, 0]}>
                <boxGeometry args={[0.14, 0.24, 8.2]} />
                <meshStandardMaterial color="#475569" metalness={0.68} roughness={0.34} />
              </mesh>
            ))}
            {/* Pitched Corrugated Roof Planes */}
            <mesh position={[0, 4.26, -2.2]} rotation={[-0.18, 0, 0]} castShadow>
              <boxGeometry args={[9.4, 0.12, 4.65]} />
              <meshStandardMaterial color="#475569" metalness={0.5} roughness={0.44} />
            </mesh>
            <mesh position={[0, 4.26, 2.2]} rotation={[0.18, 0, 0]} castShadow>
              <boxGeometry args={[9.4, 0.12, 4.65]} />
              <meshStandardMaterial color="#475569" metalness={0.5} roughness={0.44} />
            </mesh>

            {/* 4 Color-Coded Wheeled Skip Dumpsters (Organik, Anorganik, Karton, Reject) */}
            {['#16A34A', '#2563EB', '#D97706', '#DC2626'].map((col, idx) => (
              <group key={`skip-${idx}`} position={[-3.0 + idx * 2.0, 0.16, 1.4]}>
                {/* Skip body */}
                <mesh position={[0, 0.72, 0]} castShadow>
                  <boxGeometry args={[1.45, 1.15, 1.55]} />
                  <meshStandardMaterial color={col} roughness={0.48} metalness={0.18} />
                </mesh>
                {/* Sloped hinged dark plastic lid */}
                <mesh position={[0, 1.36, 0]} rotation={[0.1, 0, 0]}>
                  <boxGeometry args={[1.52, 0.12, 1.62]} />
                  <meshStandardMaterial color="#1E293B" roughness={0.55} />
                </mesh>
                {/* Caster wheels */}
                {[
                  [-0.55, -0.58],
                  [0.55, -0.58],
                  [-0.55, 0.58],
                  [0.55, 0.58],
                ].map(([wx, wz], wi) => (
                  <mesh key={wi} position={[wx, 0.12, wz]} rotation={[0, 0, Math.PI / 2]}>
                    <cylinderGeometry args={[0.12, 0.12, 0.1, 8]} />
                    <meshStandardMaterial color="#18181B" roughness={0.85} />
                  </mesh>
                ))}
              </group>
            ))}
          </group>

          {/* East Half: Enclosed Yellow-Bunded TPS B3 & Chemical Store (Permen LHK 6/2021) */}
          <group position={[4.8, 0, -0.6]}>
            {/* Prominent Yellow Containment Bund Curb */}
            <mesh position={[0, 0.34, 0]} receiveShadow>
              <boxGeometry args={[8.8, 0.52, 9.2]} />
              <meshStandardMaterial color="#FACC15" roughness={0.52} />
            </mesh>
            {/* Enclosed Masonry & Fire-Rated Panel Walls */}
            <mesh position={[0, 2.0, 0]} castShadow receiveShadow>
              <boxGeometry args={[8.0, 3.2, 8.4]} />
              <meshStandardMaterial color="#FEF3C7" roughness={0.54} />
            </mesh>
            {/* Red/Black Hazard Warning Band around mid-wall */}
            <mesh position={[0, 2.65, 0]}>
              <boxGeometry args={[8.06, 0.24, 8.46]} />
              <meshStandardMaterial color="#B91C1C" roughness={0.45} />
            </mesh>
            {/* Double Steel Safety Doors on South face */}
            <mesh position={[-0.95, 1.55, 4.24]}>
              <boxGeometry args={[1.9, 2.2, 0.08]} />
              <meshStandardMaterial color="#7C2D12" metalness={0.42} roughness={0.45} />
            </mesh>
            <mesh position={[-0.95, 1.55, 4.3]}>
              <boxGeometry args={[0.04, 2.15, 0.04]} />
              <meshStandardMaterial color="#1E293B" />
            </mesh>
            {/* Louvred Ventilation Grilles on South & East Walls */}
            {[2.0, -3.0].map((lx, li) => (
              <mesh key={`b3lv-${li}`} position={[lx, 2.1, 4.24]}>
                <boxGeometry args={[1.35, 0.72, 0.1]} />
                <meshStandardMaterial color="#475569" metalness={0.65} roughness={0.38} />
              </mesh>
            ))}
            {/* Pitched Overhanging Roof */}
            <mesh position={[0, 3.92, -2.25]} rotation={[-0.16, 0, 0]} castShadow>
              <boxGeometry args={[8.8, 0.14, 4.8]} />
              <meshStandardMaterial color="#7C2D12" roughness={0.46} metalness={0.3} />
            </mesh>
            <mesh position={[0, 3.92, 2.25]} rotation={[0.16, 0, 0]} castShadow>
              <boxGeometry args={[8.8, 0.14, 4.8]} />
              <meshStandardMaterial color="#7C2D12" roughness={0.46} metalness={0.3} />
            </mesh>
          </group>
        </group>

        {/* ================= 3. FIRE PUMP HOUSE & 250 m3 BOLTED-STEEL HYDRANT RESERVOIR ================= */}
        <group
          position={[
            RF.firePumpHouse.x + RF.firePumpHouse.width / 2,
            0,
            RF.firePumpHouse.z + RF.firePumpHouse.depth / 2,
          ]}
        >
          <mesh position={[0, 0.08, 0]} receiveShadow>
            <boxGeometry args={[RF.firePumpHouse.width, 0.16, RF.firePumpHouse.depth]} />
            <meshStandardMaterial color="#94A3B8" roughness={0.85} />
          </mesh>

          {/* Pitched-Roof Masonry Fire Pump House */}
          <group position={[-3.3, 0, 0]}>
            {/* Concrete plinth */}
            <mesh position={[0, 0.3, 0]}>
              <boxGeometry args={[6.15, 0.45, 7.75]} />
              <meshStandardMaterial color="#475569" roughness={0.82} />
            </mesh>
            {/* Masonry walls */}
            <mesh position={[0, 2.05, 0]} castShadow receiveShadow>
              <boxGeometry args={[5.9, 3.2, 7.5]} />
              <meshStandardMaterial color="#F1F5F9" roughness={0.58} />
            </mesh>
            {/* Fire-red architectural stripe */}
            <mesh position={[0, 3.25, 0]}>
              <boxGeometry args={[5.98, 0.55, 7.58]} />
              <meshStandardMaterial color="#B91C1C" roughness={0.44} />
            </mesh>
            {/* Pitched Corrugated Metal Gable Roof */}
            <mesh position={[-1.65, 4.02, 0]} rotation={[0, 0, 0.22]} castShadow>
              <boxGeometry args={[3.5, 0.14, 8.2]} />
              <meshStandardMaterial color="#334155" metalness={0.55} roughness={0.4} />
            </mesh>
            <mesh position={[1.65, 4.02, 0]} rotation={[0, 0, -0.22]} castShadow>
              <boxGeometry args={[3.5, 0.14, 8.2]} />
              <meshStandardMaterial color="#334155" metalness={0.55} roughness={0.4} />
            </mesh>
            {/* Red Steel Double Doors on South Face */}
            <mesh position={[0, 1.48, 3.78]}>
              <boxGeometry args={[2.1, 2.25, 0.1]} />
              <meshStandardMaterial color="#DC2626" metalness={0.35} roughness={0.4} />
            </mesh>
            <mesh position={[0, 1.48, 3.84]}>
              <boxGeometry args={[0.05, 2.2, 0.04]} />
              <meshStandardMaterial color="#1E293B" />
            </mesh>
            {/* Diesel Fire-Pump Exhaust Stack rising through roof */}
            <mesh position={[-1.4, 4.7, -2.0]} castShadow>
              <cylinderGeometry args={[0.14, 0.16, 2.2, 10]} />
              <meshStandardMaterial color="#475569" metalness={0.72} roughness={0.32} />
            </mesh>
            <mesh position={[-1.4, 5.86, -2.0]}>
              <coneGeometry args={[0.24, 0.16, 10]} />
              <meshStandardMaterial color="#334155" metalness={0.72} roughness={0.32} />
            </mesh>
          </group>

          {/* External Red Manifold Piping + Pressure Gauge Header feeding Reservoir */}
          <group position={[0.1, 0, 0]}>
            {/* Horizontal suction & discharge manifold pipes */}
            <mesh position={[0, 1.15, 0.9]} rotation={[0, 0, Math.PI / 2]}>
              <cylinderGeometry args={[0.14, 0.14, 2.2, 10]} />
              <meshStandardMaterial color="#DC2626" metalness={0.48} roughness={0.35} />
            </mesh>
            <mesh position={[0, 1.85, -0.9]} rotation={[0, 0, Math.PI / 2]}>
              <cylinderGeometry args={[0.12, 0.12, 2.2, 10]} />
              <meshStandardMaterial color="#DC2626" metalness={0.48} roughness={0.35} />
            </mesh>
            {/* Vertical Test-Header Riser + Pressure Gauge Dial */}
            <mesh position={[-0.2, 1.65, 2.4]}>
              <cylinderGeometry args={[0.1, 0.1, 2.4, 10]} />
              <meshStandardMaterial color="#DC2626" metalness={0.48} roughness={0.35} />
            </mesh>
            <mesh position={[-0.2, 2.95, 2.4]} rotation={[Math.PI / 2, 0, 0]}>
              <cylinderGeometry args={[0.16, 0.16, 0.08, 12]} />
              <meshStandardMaterial color="#F8FAFC" roughness={0.3} />
            </mesh>
            {/* Gate valve handwheels */}
            {[0.9, -0.9].map((vz, vi) => (
              <mesh key={`fv-${vi}`} position={[0.1, 1.48 + vi * 0.65, vz]}>
                <torusGeometry args={[0.18, 0.03, 6, 12]} />
                <meshStandardMaterial color="#FACC15" metalness={0.4} roughness={0.35} />
              </mesh>
            ))}
          </group>

          {/* 250 m3 Ribbed Bolted-Steel Fire Water Tank with Conical Roof, Vent & Caged Ladder */}
          <group position={[3.6, 0, 0]}>
            <mesh position={[0, 2.35, 0]} castShadow receiveShadow>
              <cylinderGeometry args={[3.15, 3.15, 4.4, 22]} />
              <meshStandardMaterial color="#DC2626" metalness={0.42} roughness={0.42} />
            </mesh>
            {/* Bolted horizontal flange rings */}
            {[1.2, 2.4, 3.6, 4.5].map((fy, fi) => (
              <mesh key={`tf-${fi}`} position={[0, fy, 0]} rotation={[Math.PI / 2, 0, 0]}>
                <torusGeometry args={[3.18, 0.055, 6, 24]} />
                <meshStandardMaterial color="#991B1B" metalness={0.55} roughness={0.38} />
              </mesh>
            ))}
            {/* Conical roof + center mushroom vent */}
            <mesh position={[0, 4.92, 0]} castShadow>
              <coneGeometry args={[3.28, 0.78, 22]} />
              <meshStandardMaterial color="#CBD5E1" metalness={0.58} roughness={0.36} />
            </mesh>
            <mesh position={[0, 5.45, 0]}>
              <cylinderGeometry args={[0.24, 0.24, 0.35, 10]} />
              <meshStandardMaterial color="#475569" metalness={0.65} roughness={0.35} />
            </mesh>
            <mesh position={[0, 5.68, 0]}>
              <coneGeometry args={[0.42, 0.16, 12]} />
              <meshStandardMaterial color="#334155" metalness={0.65} roughness={0.35} />
            </mesh>
            {/* External Caged Ladder climbing to tank roof */}
            <CagedLadder position={[0, 0.16, 3.24]} rotationY={0} height={4.55} cageStart={2.1} />
          </group>
        </group>

        {/* ================= 4. STEPPED FRP COOLING TOWER PAD (X: 76..84, Z: -36..-28) ================= */}
        <group position={[ctCx, 0, ctCz]}>
          {/* Cold-water sump concrete basin pad */}
          <mesh position={[0, 0.14, 0]} receiveShadow>
            <boxGeometry args={[8.4, 0.28, 7.6]} />
            <meshStandardMaterial color="#94A3B8" roughness={0.84} />
          </mesh>

          {/* 2 Stepped FRP Fiberglass Industrial Cooling Tower Cells */}
          {[-2.0, 2.0].map((cx, i) => (
            <group key={`ct-${i}`} position={[cx, 0, 0]}>
              {/* Cold-water fiberglass basin */}
              <mesh position={[0, 0.62, 0]} castShadow>
                <boxGeometry args={[3.4, 0.72, 4.0]} />
                <meshStandardMaterial color="#CBD5E1" roughness={0.48} />
              </mesh>
              {/* Sloped Intake Louver Walls (South & North sides) */}
              {[-1, 1].map((side, si) => (
                <group key={`lv-${si}`} position={[0, 1.48, side * 1.92]} rotation={[side * -0.14, 0, 0]}>
                  <mesh>
                    <boxGeometry args={[3.15, 1.15, 0.14]} />
                    <meshStandardMaterial color="#0369A1" roughness={0.42} />
                  </mesh>
                  {/* Louver slat ribs */}
                  {[-0.36, 0, 0.36].map((sy, syi) => (
                    <mesh key={syi} position={[0, sy, side * 0.08]}>
                      <boxGeometry args={[3.05, 0.08, 0.08]} />
                      <meshStandardMaterial color="#0C4A6E" roughness={0.45} />
                    </mesh>
                  ))}
                </group>
              ))}
              {/* Upper Stepped FRP Casing */}
              <mesh position={[0, 2.72, 0]} castShadow>
                <boxGeometry args={[3.2, 1.55, 3.6]} />
                <meshStandardMaterial color="#E2E8F0" roughness={0.42} />
              </mesh>
              {/* Horizontal FRP Structural Stiffener Ribs */}
              {[2.15, 3.35].map((ry, ri) => (
                <mesh key={`ctrib-${ri}`} position={[0, ry, 0]}>
                  <boxGeometry args={[3.32, 0.1, 3.72]} />
                  <meshStandardMaterial color="#94A3B8" roughness={0.45} />
                </mesh>
              ))}
              {/* Flared Top Fan Recovery Stack + Safety Mesh Grille Crossbars */}
              <mesh position={[0, 3.92, 0]} castShadow>
                <cylinderGeometry args={[1.18, 1.38, 0.92, 18]} />
                <meshStandardMaterial color="#475569" metalness={0.55} roughness={0.38} />
              </mesh>
              {/* Safety mesh grille rings & crossbars over fan opening */}
              <mesh position={[0, 4.38, 0]} rotation={[Math.PI / 2, 0, 0]}>
                <torusGeometry args={[1.12, 0.03, 6, 18]} />
                <meshStandardMaterial color="#94A3B8" metalness={0.7} roughness={0.32} />
              </mesh>
              <mesh position={[0, 4.38, 0]}>
                <boxGeometry args={[2.24, 0.04, 0.04]} />
                <meshStandardMaterial color="#94A3B8" metalness={0.7} roughness={0.32} />
              </mesh>
              <mesh position={[0, 4.38, 0]}>
                <boxGeometry args={[0.04, 0.04, 2.24]} />
                <meshStandardMaterial color="#94A3B8" metalness={0.7} roughness={0.32} />
              </mesh>
            </group>
          ))}

          {/* Top Maintenance Walkway + Yellow Handrails & External Caged Ladder */}
          <group position={[0, 3.52, 2.25]}>
            <mesh>
              <boxGeometry args={[7.4, 0.1, 0.88]} />
              <meshStandardMaterial color="#64748B" metalness={0.65} roughness={0.4} />
            </mesh>
            <mesh position={[0, 1.0, 0.4]}>
              <boxGeometry args={[7.4, 0.05, 0.05]} />
              <meshStandardMaterial color="#FACC15" metalness={0.35} roughness={0.38} />
            </mesh>
            <mesh position={[0, 0.52, 0.4]}>
              <boxGeometry args={[7.4, 0.04, 0.04]} />
              <meshStandardMaterial color="#FACC15" metalness={0.35} roughness={0.38} />
            </mesh>
            {[-3.6, -1.8, 0, 1.8, 3.6].map((px, pi) => (
              <mesh key={`cthp-${pi}`} position={[px, 0.5, 0.4]}>
                <boxGeometry args={[0.045, 1.02, 0.045]} />
                <meshStandardMaterial color="#FACC15" metalness={0.35} roughness={0.38} />
              </mesh>
            ))}
          </group>
          <CagedLadder position={[3.95, 0.24, 2.25]} rotationY={Math.PI / 2} height={3.4} cageStart={1.8} />

          {/* Supply (Red-Orange Hot) & Return (Blue Cold) Riser Pipes with Flanges */}
          <group position={[-3.85, 0, -0.8]}>
            <mesh position={[0, 1.65, 0]}>
              <cylinderGeometry args={[0.14, 0.14, 2.9, 10]} />
              <meshStandardMaterial color="#EA580C" metalness={0.5} roughness={0.36} />
            </mesh>
            <mesh position={[0.4, 3.05, 0]} rotation={[0, 0, Math.PI / 2]}>
              <cylinderGeometry args={[0.14, 0.14, 0.9, 10]} />
              <meshStandardMaterial color="#EA580C" metalness={0.5} roughness={0.36} />
            </mesh>
            <mesh position={[0, 0.72, 1.1]}>
              <cylinderGeometry args={[0.14, 0.14, 1.1, 10]} />
              <meshStandardMaterial color="#0284C7" metalness={0.5} roughness={0.36} />
            </mesh>
            <mesh position={[0.4, 1.22, 1.1]} rotation={[0, 0, Math.PI / 2]}>
              <cylinderGeometry args={[0.14, 0.14, 0.9, 10]} />
              <meshStandardMaterial color="#0284C7" metalness={0.5} roughness={0.36} />
            </mesh>
          </group>
        </group>

        {/* ================= 5. WTP FILTRATION BUILDING & STAINLESS WATER TANKS (X: 86..104, Z: -36..-22) ================= */}
        <group
          position={[
            RF.wtpCompound.x + RF.wtpCompound.width / 2,
            0,
            RF.wtpCompound.z + RF.wtpCompound.depth / 2,
          ]}
        >
          <mesh position={[0, 0.08, 0]} receiveShadow>
            <boxGeometry args={[RF.wtpCompound.width, 0.16, RF.wtpCompound.depth]} />
            <meshStandardMaterial color="#94A3B8" roughness={0.85} />
          </mesh>

          {/* Steel-Framed Open-Front WTP Filtration Building with Visible Pressure-Vessel Columns & RO Skid */}
          <group position={[-4.5, 0, -0.8]}>
            {/* Back & West protective walls */}
            <mesh position={[0, 1.8, -4.1]} castShadow receiveShadow>
              <boxGeometry args={[7.4, 3.4, 0.22]} />
              <meshStandardMaterial color="#E0F2FE" roughness={0.48} />
            </mesh>
            <mesh position={[-3.6, 1.8, 0]} castShadow receiveShadow>
              <boxGeometry args={[0.22, 3.4, 8.2]} />
              <meshStandardMaterial color="#E0F2FE" roughness={0.48} />
            </mesh>
            {/* Steel Portal Frame Columns */}
            {[
              [-3.5, 3.9],
              [0, 3.9],
              [3.5, 3.9],
              [3.5, -3.9],
              [3.5, 0],
            ].map(([px, pz], pi) => (
              <mesh key={`wtpc-${pi}`} position={[px, 1.85, pz]}>
                <boxGeometry args={[0.2, 3.5, 0.2]} />
                <meshStandardMaterial color="#0369A1" metalness={0.58} roughness={0.36} />
              </mesh>
            ))}
            {/* Pitched Blue Industrial Roof */}
            <mesh position={[-1.95, 3.88, 0]} rotation={[0, 0, 0.16]} castShadow>
              <boxGeometry args={[4.1, 0.14, 8.8]} />
              <meshStandardMaterial color="#0284C7" metalness={0.45} roughness={0.4} />
            </mesh>
            <mesh position={[1.95, 3.88, 0]} rotation={[0, 0, -0.16]} castShadow>
              <boxGeometry args={[4.1, 0.14, 8.8]} />
              <meshStandardMaterial color="#0284C7" metalness={0.45} roughness={0.4} />
            </mesh>

            {/* Visible Pressure-Vessel Filter Columns (Sand, Carbon, Softener) */}
            {[-2.0, -0.4, 1.2].map((vx, vi) => (
              <group key={`pv-${vi}`} position={[vx, 0.16, -1.6]}>
                <mesh position={[0, 1.35, 0]} castShadow>
                  <cylinderGeometry args={[0.56, 0.56, 2.35, 14]} />
                  <meshStandardMaterial
                    color={vi === 0 ? '#0284C7' : vi === 1 ? '#334155' : '#CBD5E1'}
                    metalness={0.55}
                    roughness={0.32}
                  />
                </mesh>
                <mesh position={[0, 2.55, 0]}>
                  <sphereGeometry args={[0.56, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2]} />
                  <meshStandardMaterial
                    color={vi === 0 ? '#0284C7' : vi === 1 ? '#334155' : '#CBD5E1'}
                    metalness={0.55}
                    roughness={0.32}
                  />
                </mesh>
                {/* Top manifold valve head */}
                <mesh position={[0, 3.15, 0]}>
                  <cylinderGeometry args={[0.1, 0.1, 0.25, 8]} />
                  <meshStandardMaterial color="#475569" metalness={0.7} roughness={0.3} />
                </mesh>
              </group>
            ))}
            {/* Horizontal RO Membrane Skid + Stainless Control Panel */}
            <group position={[0.2, 0.16, 1.6]}>
              <mesh position={[0, 0.9, 0]}>
                <boxGeometry args={[3.4, 1.5, 0.95]} />
                <meshStandardMaterial color="#64748B" metalness={0.68} roughness={0.36} />
              </mesh>
              {[0.55, 1.0, 1.45].map((ry, ri) => (
                <mesh key={`ro-${ri}`} position={[-0.2, ry, 0.2]} rotation={[0, 0, Math.PI / 2]}>
                  <cylinderGeometry args={[0.14, 0.14, 2.7, 10]} />
                  <meshStandardMaterial color="#E2E8F0" metalness={0.82} roughness={0.24} />
                </mesh>
              ))}
              {/* RO Control Cabinet */}
              <mesh position={[2.2, 1.05, 0]}>
                <boxGeometry args={[0.75, 1.75, 0.55]} />
                <meshStandardMaterial color="#CBD5E1" metalness={0.5} roughness={0.35} />
              </mesh>
            </group>
          </group>

          {/* 3 Stainless Water Storage Tanks (Raw, Clean, RO Food-Grade) with Conical Roofs, Flanges & Ladders */}
          {[
            { x: 2.2, z: -2.6, r: 1.9, h: 4.4, col: '#0284C7' },
            { x: 6.4, z: -2.6, r: 1.9, h: 4.4, col: '#0EA5E9' },
            { x: 4.3, z: 2.6, r: 2.1, h: 4.8, col: '#CBD5E1' },
          ].map((tk, i) => (
            <group key={`wtk-${i}`} position={[tk.x, 0.16, tk.z]}>
              <mesh position={[0, tk.h / 2, 0]} castShadow receiveShadow>
                <cylinderGeometry args={[tk.r, tk.r, tk.h, 20]} />
                <meshStandardMaterial color={tk.col} metalness={0.62} roughness={0.3} />
              </mesh>
              {/* Bolted horizontal flange rings */}
              {[tk.h * 0.33, tk.h * 0.66, tk.h - 0.08].map((fy, fi) => (
                <mesh key={`wf-${fi}`} position={[0, fy, 0]} rotation={[Math.PI / 2, 0, 0]}>
                  <torusGeometry args={[tk.r + 0.03, 0.04, 6, 20]} />
                  <meshStandardMaterial color="#475569" metalness={0.7} roughness={0.32} />
                </mesh>
              ))}
              {/* Conical Stainless Roof + Top Vent */}
              <mesh position={[0, tk.h + 0.32, 0]} castShadow>
                <coneGeometry args={[tk.r + 0.08, 0.65, 20]} />
                <meshStandardMaterial color="#E2E8F0" metalness={0.68} roughness={0.28} />
              </mesh>
              <mesh position={[0, tk.h + 0.72, 0]}>
                <cylinderGeometry args={[0.14, 0.14, 0.25, 8]} />
                <meshStandardMaterial color="#475569" metalness={0.7} roughness={0.32} />
              </mesh>
              {/* Caged Inspection Ladder */}
              <CagedLadder position={[0, 0, tk.r + 0.08]} rotationY={0} height={tk.h} cageStart={2.0} />
            </group>
          ))}
        </group>

        {/* ================= 6. STAFF MUSHOLAH AL-BAROKAH (MODERN INDONESIAN MOSQUE) ================= */}
        <group position={[muCx, 0, muCz]}>
          {/* Elevated Clean Tiled Terrace + Perimeter Steps */}
          <mesh position={[0, 0.18, 0]} receiveShadow>
            <boxGeometry args={[14.4, 0.36, 12.4]} />
            <meshStandardMaterial color="#F1F5F9" roughness={0.7} />
          </mesh>
          <mesh position={[0, 0.08, 6.45]} receiveShadow>
            <boxGeometry args={[5.2, 0.16, 0.55]} />
            <meshStandardMaterial color="#CBD5E1" roughness={0.75} />
          </mesh>

          {/* Main Prayer Hall (Alabaster Walls + Corner Pilasters) */}
          <mesh position={[-0.6, 2.25, -0.5]} castShadow receiveShadow>
            <boxGeometry args={[8.8, 3.8, 7.6]} />
            <meshStandardMaterial color="#FFFBEB" roughness={0.48} />
          </mesh>
          {/* West Qibla Mihrab Niche Projection */}
          <mesh position={[-5.45, 2.0, -0.5]} castShadow>
            <boxGeometry args={[1.15, 3.3, 2.8]} />
            <meshStandardMaterial color="#FEF3C7" roughness={0.48} />
          </mesh>
          <mesh position={[-5.45, 3.82, -0.5]}>
            <coneGeometry args={[1.25, 0.55, 4]} />
            <meshStandardMaterial color="#065F46" roughness={0.42} />
          </mesh>

          {/* Carved Entrance Portal (South Facade) + Double Teakwood Doors */}
          <group position={[-0.6, 0.36, 3.35]}>
            <mesh position={[0, 1.68, 0.08]}>
              <boxGeometry args={[2.9, 3.36, 0.32]} />
              <meshStandardMaterial color="#065F46" roughness={0.42} />
            </mesh>
            <mesh position={[0, 1.4, 0.18]}>
              <boxGeometry args={[2.1, 2.7, 0.2]} />
              <meshStandardMaterial color="#78350F" roughness={0.58} />
            </mesh>
            {/* Gold decorative arch trim above portal */}
            <mesh position={[0, 2.88, 0.26]}>
              <boxGeometry args={[2.3, 0.14, 0.12]} />
              <meshStandardMaterial color="#FACC15" metalness={0.78} roughness={0.25} />
            </mesh>
          </group>

          {/* Arched Tinted Glass Windows on South & North Prayer Hall Walls */}
          {[-3.4, 2.2].map((wx, wi) =>
            [-4.34, 3.34].map((wz, wzi) => (
              <group key={`mw-${wi}-${wzi}`} position={[wx, 2.15, wz]}>
                <mesh>
                  <boxGeometry args={[1.3, 1.9, 0.12]} />
                  <meshStandardMaterial color="#065F46" roughness={0.42} />
                </mesh>
                <mesh position={[0, 0, wz > 0 ? 0.05 : -0.05]}>
                  <boxGeometry args={[1.08, 1.68, 0.06]} />
                  <meshStandardMaterial
                    color="#0EA5E9"
                    transparent
                    opacity={0.48}
                    roughness={0.12}
                    depthWrite={false}
                  />
                </mesh>
                {/* Arched crown accent */}
                <mesh position={[0, 0.96, 0]} rotation={[Math.PI / 2, 0, 0]}>
                  <cylinderGeometry args={[0.64, 0.64, 0.12, 12, 1, false, 0, Math.PI]} />
                  <meshStandardMaterial color="#065F46" roughness={0.42} />
                </mesh>
              </group>
            ))
          )}

          {/* Arched Colonnade Veranda (Serambi) along South & East Perimeter */}
          {[-4.8, -2.4, 0, 2.4, 4.8].map((cx, ci) => (
            <group key={`ser-s-${ci}`} position={[cx, 0.36, 5.2]}>
              {/* White veranda column */}
              <mesh position={[0, 1.65, 0]} castShadow>
                <cylinderGeometry args={[0.16, 0.18, 3.3, 10]} />
                <meshStandardMaterial color="#F8FAFC" roughness={0.45} />
              </mesh>
              {/* Decorative emerald capital & base */}
              <mesh position={[0, 0.14, 0]}>
                <boxGeometry args={[0.46, 0.28, 0.46]} />
                <meshStandardMaterial color="#065F46" roughness={0.45} />
              </mesh>
              <mesh position={[0, 3.24, 0]}>
                <boxGeometry args={[0.46, 0.2, 0.46]} />
                <meshStandardMaterial color="#065F46" roughness={0.45} />
              </mesh>
            </group>
          ))}
          {/* Serambi Fascia & Arched Spandrel Beam */}
          <mesh position={[0, 3.82, 5.2]}>
            <boxGeometry args={[10.4, 0.42, 0.32]} />
            <meshStandardMaterial color="#065F46" roughness={0.42} />
          </mesh>
          <mesh position={[0, 3.92, 4.25]}>
            <boxGeometry args={[10.6, 0.16, 2.2]} />
            <meshStandardMaterial color="#047857" roughness={0.44} />
          </mesh>

          {/* 2-Tier Javanese/Islamic Pyramidal Roof Transition (Tajug/Limasan) beneath Ribbed Emerald Dome */}
          {/* Lower wide pyramidal tier */}
          <mesh position={[-0.6, 4.68, -0.5]} rotation={[0, Math.PI / 4, 0]} castShadow>
            <coneGeometry args={[7.4, 1.35, 4]} />
            <meshStandardMaterial color="#065F46" roughness={0.42} />
          </mesh>
          {/* Upper stepped pyramidal tier */}
          <mesh position={[-0.6, 5.52, -0.5]} rotation={[0, Math.PI / 4, 0]} castShadow>
            <coneGeometry args={[4.6, 1.05, 4]} />
            <meshStandardMaterial color="#047857" roughness={0.4} />
          </mesh>
          {/* Octagonal Clerestory Dome Drum */}
          <mesh position={[-0.6, 6.08, -0.5]}>
            <cylinderGeometry args={[2.35, 2.5, 0.65, 8]} />
            <meshStandardMaterial color="#FEF3C7" roughness={0.45} />
          </mesh>
          {/* Ribbed Emerald Dome (Kubah) */}
          <mesh position={[-0.6, 6.4, -0.5]} castShadow>
            <sphereGeometry args={[2.38, 20, 14, 0, Math.PI * 2, 0, Math.PI / 2]} />
            <meshStandardMaterial color="#059669" metalness={0.38} roughness={0.3} />
          </mesh>
          {/* Radial golden dome ribs */}
          {[0, Math.PI / 4, Math.PI / 2, (3 * Math.PI) / 4].map((ang, ri) => (
            <mesh key={`drib-${ri}`} position={[-0.6, 6.4, -0.5]} rotation={[0, ang, 0]}>
              <torusGeometry args={[2.39, 0.04, 6, 20, Math.PI]} />
              <meshStandardMaterial color="#FACC15" metalness={0.82} roughness={0.22} />
            </mesh>
          ))}
          {/* Gold Finial Spire & Crescent Moon */}
          <mesh position={[-0.6, 9.28, -0.5]}>
            <cylinderGeometry args={[0.045, 0.075, 1.15, 8]} />
            <meshStandardMaterial color="#FACC15" metalness={0.85} roughness={0.2} />
          </mesh>
          <mesh position={[-0.6, 9.95, -0.5]}>
            <torusGeometry args={[0.25, 0.05, 8, 16, Math.PI * 1.4]} />
            <meshStandardMaterial color="#FACC15" metalness={0.85} roughness={0.2} />
          </mesh>

          {/* Tiled Tempat Wudhu Pavilion (East/SE side) with Individual Brass Faucet Stalls */}
          <group position={[5.1, 0.36, 1.6]}>
            {/* Ceramic-tiled floor & drainage trough */}
            <mesh position={[0, 0.06, 0]}>
              <boxGeometry args={[3.4, 0.12, 5.2]} />
              <meshStandardMaterial color="#BAE6FD" roughness={0.38} />
            </mesh>
            {/* Tiled privacy half-wall */}
            <mesh position={[1.6, 0.95, 0]}>
              <boxGeometry args={[0.18, 1.9, 5.0]} />
              <meshStandardMaterial color="#E0F2FE" roughness={0.45} />
            </mesh>
            {/* Faucet ledge wall */}
            <mesh position={[-1.2, 0.65, 0]}>
              <boxGeometry args={[0.35, 1.3, 4.6]} />
              <meshStandardMaterial color="#CBD5E1" roughness={0.45} />
            </mesh>
            {/* 4 Individual Brass Wudhu Faucet Stalls */}
            {[-1.5, -0.5, 0.5, 1.5].map((fz, fi) => (
              <group key={`wudhu-${fi}`} position={[-0.95, 0.95, fz]}>
                {/* Brass spout */}
                <mesh rotation={[0, 0, Math.PI / 2]}>
                  <cylinderGeometry args={[0.025, 0.025, 0.28, 6]} />
                  <meshStandardMaterial color="#D97706" metalness={0.85} roughness={0.22} />
                </mesh>
                {/* Stepping stone block */}
                <mesh position={[0.55, -0.82, 0]}>
                  <boxGeometry args={[0.45, 0.14, 0.52]} />
                  <meshStandardMaterial color="#94A3B8" roughness={0.75} />
                </mesh>
              </group>
            ))}
            {/* Pitched Tempat Wudhu Roof Canopy */}
            <mesh position={[0, 2.75, 0]} rotation={[0, 0, -0.14]} castShadow>
              <boxGeometry args={[3.9, 0.14, 5.6]} />
              <meshStandardMaterial color="#065F46" roughness={0.44} />
            </mesh>
            {[
              [-1.5, -2.3],
              [1.5, -2.3],
              [-1.5, 2.3],
              [1.5, 2.3],
            ].map(([px, pz], pi) => (
              <mesh key={`wp-${pi}`} position={[px, 1.38, pz]}>
                <cylinderGeometry args={[0.08, 0.08, 2.75, 8]} />
                <meshStandardMaterial color="#F8FAFC" roughness={0.45} />
              </mesh>
            ))}
          </group>

          {/* Clean Covered Walkway linking Musholah straight to Amenity East Entrance (X=84 -> X=96) */}
          <group position={[-12.5, 0, 1.2]}>
            <mesh position={[0, 0.04, 0]} receiveShadow>
              <boxGeometry args={[12.0, 0.08, 2.4]} />
              <meshStandardMaterial color="#E2E8F0" roughness={0.76} />
            </mesh>
            <mesh position={[0, 2.78, 0]} castShadow>
              <boxGeometry args={[11.8, 0.12, 2.6]} />
              <meshStandardMaterial color="#065F46" roughness={0.45} />
            </mesh>
            {[-4.8, 0, 4.8].map((wx, wi) =>
              [-1.05, 1.05].map((wz, wzi) => (
                <mesh key={`wkc-${wi}-${wzi}`} position={[wx, 1.4, wz]}>
                  <cylinderGeometry args={[0.06, 0.06, 2.75, 8]} />
                  <meshStandardMaterial color="#64748B" metalness={0.65} roughness={0.35} />
                </mesh>
              ))
            )}
          </group>
        </group>

        {/* ================= 7. ARCHITECTURAL SMOKING SHELTER (TIMBER & STEEL SLATTED PAVILION) ================= */}
        <group position={[FC.smokingArea.centerX, 0, FC.smokingArea.centerZ]}>
          {/* Raised paved deck */}
          <mesh position={[0, 0.09, 0]} receiveShadow>
            <boxGeometry args={[5.6, 0.18, 4.6]} />
            <meshStandardMaterial color="#CBD5E1" roughness={0.8} />
          </mesh>
          {/* Dark Architectural Steel Frame Columns */}
          {[
            [-2.4, -1.95, 2.95],
            [2.4, -1.95, 2.95],
            [-2.4, 1.95, 2.45],
            [2.4, 1.95, 2.45],
          ].map(([px, pz, h], idx) => (
            <mesh key={`smcol-${idx}`} position={[px, h / 2 + 0.1, pz]} castShadow>
              <boxGeometry args={[0.14, h, 0.14]} />
              <meshStandardMaterial color="#1E293B" metalness={0.65} roughness={0.35} />
            </mesh>
          ))}
          {/* Sloped Steel-and-Timber Roof Canopy with Warm Timber Soffit */}
          <mesh position={[0, 2.84, 0]} rotation={[0.13, 0, 0]} castShadow>
            <boxGeometry args={[5.8, 0.14, 4.9]} />
            <meshStandardMaterial color="#334155" metalness={0.55} roughness={0.4} />
          </mesh>
          <mesh position={[0, 2.74, 0]} rotation={[0.13, 0, 0]}>
            <boxGeometry args={[5.4, 0.06, 4.5]} />
            <meshStandardMaterial color="#B45309" roughness={0.68} />
          </mesh>
          {/* Vertical Slatted Timber Privacy Screen along North & West sides */}
          {Array.from({ length: 13 }, (_, i) => -2.2 + i * 0.36).map((sx, si) => (
            <mesh key={`slat-n-${si}`} position={[sx, 1.45, -1.95]}>
              <boxGeometry args={[0.09, 2.45, 0.05]} />
              <meshStandardMaterial color="#B45309" roughness={0.68} />
            </mesh>
          ))}
          {Array.from({ length: 9 }, (_, i) => -1.55 + i * 0.38).map((sz, si) => (
            <mesh key={`slat-w-${si}`} position={[-2.4, 1.45, sz]}>
              <boxGeometry args={[0.05, 2.45, 0.09]} />
              <meshStandardMaterial color="#B45309" roughness={0.68} />
            </mesh>
          ))}
          {/* Slatted Timber-and-Steel Benches */}
          <mesh position={[0.2, 0.52, -1.3]}>
            <boxGeometry args={[3.6, 0.09, 0.56]} />
            <meshStandardMaterial color="#92400E" roughness={0.68} />
          </mesh>
          {[-1.2, 1.6].map((bx, bi) => (
            <mesh key={`bleg-${bi}`} position={[bx, 0.32, -1.3]}>
              <boxGeometry args={[0.1, 0.4, 0.48]} />
              <meshStandardMaterial color="#1E293B" metalness={0.6} roughness={0.38} />
            </mesh>
          ))}
          {/* Architectural Steel & Red Ashtray Column */}
          <group position={[1.9, 0.18, 1.0]}>
            <mesh position={[0, 0.55, 0]}>
              <cylinderGeometry args={[0.14, 0.16, 1.1, 12]} />
              <meshStandardMaterial color="#CBD5E1" metalness={0.78} roughness={0.26} />
            </mesh>
            <mesh position={[0, 1.02, 0]}>
              <cylinderGeometry args={[0.15, 0.15, 0.14, 12]} />
              <meshStandardMaterial color="#DC2626" roughness={0.4} />
            </mesh>
          </group>
        </group>
      </StaticMeshBatcher>

      {/* Dynamic Spinning Cooling Tower Impellers (userData dynamic!) */}
      {[
        { ref: fan1Ref, x: ctCx - 2.0 },
        { ref: fan2Ref, x: ctCx + 2.0 },
      ].map((f, idx) => (
        <group key={idx} ref={f.ref} position={[f.x, 4.18, ctCz]} userData={{ dynamic: true }}>
          <mesh>
            <boxGeometry args={[1.95, 0.06, 0.24]} />
            <meshStandardMaterial color="#1E293B" metalness={0.5} roughness={0.35} />
          </mesh>
          <mesh rotation={[0, Math.PI / 2, 0]}>
            <boxGeometry args={[1.95, 0.06, 0.24]} />
            <meshStandardMaterial color="#1E293B" metalness={0.5} roughness={0.35} />
          </mesh>
        </group>
      ))}

      {/* Facility Signage */}
      {showLabels && (
        <group name="campus-support-labels">
          <mesh position={[RF.wwtp.x + RF.wwtp.width / 2, 4.9, RF.wwtp.z + RF.wwtp.depth + 0.3]}>
            <planeGeometry args={[5.4, 1.08]} />
            <meshBasicMaterial map={signs.wwtp} />
          </mesh>
          <mesh position={[RF.wasteYard.x + RF.wasteYard.width / 2, 4.8, RF.wasteYard.z + RF.wasteYard.depth + 0.3]}>
            <planeGeometry args={[5.4, 1.08]} />
            <meshBasicMaterial map={signs.waste} />
          </mesh>
          <mesh
            position={[
              RF.firePumpHouse.x + RF.firePumpHouse.width / 2,
              5.0,
              RF.firePumpHouse.z + RF.firePumpHouse.depth + 0.3,
            ]}
          >
            <planeGeometry args={[5.4, 1.08]} />
            <meshBasicMaterial map={signs.firePump} />
          </mesh>
          <mesh position={[ctCx, 5.2, ctCz + 4.1]}>
            <planeGeometry args={[4.4, 0.96]} />
            <meshBasicMaterial map={signs.cooling} />
          </mesh>
          <mesh
            position={[
              RF.wtpCompound.x + RF.wtpCompound.width / 2,
              5.8,
              RF.wtpCompound.z + RF.wtpCompound.depth + 0.3,
            ]}
          >
            <planeGeometry args={[4.8, 1.0]} />
            <meshBasicMaterial map={signs.wtp} />
          </mesh>
          <mesh position={[muCx, 5.2, muCz + 5.8]}>
            <planeGeometry args={[4.8, 1.0]} />
            <meshBasicMaterial map={signs.musholah} />
          </mesh>
          <mesh position={[FC.smokingArea.centerX, 3.5, FC.smokingArea.centerZ + 2.5]}>
            <planeGeometry args={[3.8, 0.85]} />
            <meshBasicMaterial map={signs.smoking} />
          </mesh>
        </group>
      )}
    </group>
  );
}
