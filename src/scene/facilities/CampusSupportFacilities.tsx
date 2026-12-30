import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import {
  getHazardStripeTexture,
  getLabelTexture,
  getZebraCrosswalkTexture,
} from './sceneTextures';

/**
 * 1. Dual-Cell Industrial FRP Cooling Tower
 * Placed on the WEST end of the Open-Air Wet Utility Pad at [15.5, 0, -13.3]
 * (X: 14.0..17.0, Z: -15.8..-10.8) — pipes connect East directly into Chiller CHL-01 (19.5),
 * strictly >20 m away from Boiler Room (35.8..42.2) & >32 m from Trafo/LVMDP!
 */
function CoolingTowerUnit() {
  const fan1Ref = useRef<THREE.Group>(null);
  const fan2Ref = useRef<THREE.Group>(null);

  const signTex = useMemo(
    () =>
      getLabelTexture('COOLING TOWER', 'PENDINGIN AIR PROSES · 2×150 TR', {
        bg: '#0C4A6E',
        fg: '#FFFFFF',
        subFg: '#7DD3FC',
        border: '#38BDF8',
        width: 448,
        height: 96,
        fontSize: 28,
        subFontSize: 16,
      }),
    []
  );

  useFrame((_, rawDelta) => {
    const dt = Math.min(rawDelta, 0.05);
    if (fan1Ref.current) fan1Ref.current.rotation.y += dt * 4.4;
    if (fan2Ref.current) fan2Ref.current.rotation.y -= dt * 4.2;
  });

  return (
    <group name="cooling-tower-unit" position={[15.5, 0, -13.3]}>
      {/* Raised Concrete Cold-Water Sump Basin */}
      <mesh position={[0, 0.25, 0]} receiveShadow>
        <boxGeometry args={[2.6, 0.5, 4.7]} />
        <meshStandardMaterial color="#94A3B8" roughness={0.8} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.51, 0]}>
        <planeGeometry args={[2.3, 4.3]} />
        <meshStandardMaterial color="#0284C7" roughness={0.22} metalness={0.2} />
      </mesh>

      {/* Main Dual-Cell FRP Casing */}
      <mesh position={[0, 1.95, 0]}>
        <boxGeometry args={[2.45, 2.9, 4.4]} />
        <meshStandardMaterial color="#E2E8F0" roughness={0.42} metalness={0.14} />
      </mesh>
      {/* Blue FRP architectural accent band */}
      <mesh position={[0, 3.18, 0]}>
        <boxGeometry args={[2.49, 0.26, 4.44]} />
        <meshStandardMaterial color="#0284C7" roughness={0.36} metalness={0.18} />
      </mesh>

      {/* Dark Side Air-Intake Louvers (West & East faces) */}
      {[-1.24, 1.24].map((lx, sIdx) => (
        <group key={sIdx} position={[lx, 1.22, 0]}>
          {[-1.08, 1.08].map((lz, cIdx) => (
            <group key={cIdx} position={[0, 0, lz]}>
              <mesh>
                <boxGeometry args={[0.04, 1.18, 1.72]} />
                <meshStandardMaterial color="#1E293B" roughness={0.65} />
              </mesh>
              {[-0.36, -0.12, 0.12, 0.36].map((ly, i) => (
                <mesh key={i} position={[0, ly, 0]}>
                  <boxGeometry args={[0.07, 0.04, 1.66]} />
                  <meshStandardMaterial color="#64748B" roughness={0.5} />
                </mesh>
              ))}
            </group>
          ))}
        </group>
      ))}

      {/* Twin Fan Shroud Cylinders & Rotating Axial Fans */}
      {[-1.05, 1.05].map((fz, i) => (
        <group key={i} position={[0, 3.4, fz]}>
          {/* Shroud stack */}
          <mesh position={[0, 0.22, 0]}>
            <cylinderGeometry args={[0.88, 0.94, 0.44, 16, 1, true]} />
            <meshStandardMaterial
              color="#CBD5E1"
              roughness={0.38}
              metalness={0.22}
              side={THREE.DoubleSide}
            />
          </mesh>
          {/* Inner dark well */}
          <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.04, 0]}>
            <circleGeometry args={[0.84, 14]} />
            <meshStandardMaterial color="#0F172A" roughness={0.85} />
          </mesh>
          {/* Top safety mesh ring */}
          <mesh position={[0, 0.44, 0]} rotation={[Math.PI / 2, 0, 0]}>
            <torusGeometry args={[0.88, 0.035, 6, 16]} />
            <meshStandardMaterial color="#334155" metalness={0.7} roughness={0.35} />
          </mesh>
          {/* Dynamic spinning axial fan rotor */}
          <group ref={i === 0 ? fan1Ref : fan2Ref} position={[0, 0.32, 0]} userData={{ dynamic: true }}>
            <mesh>
              <cylinderGeometry args={[0.16, 0.16, 0.14, 10]} />
              <meshStandardMaterial color="#334155" metalness={0.7} roughness={0.35} />
            </mesh>
            {[0, Math.PI / 3, (2 * Math.PI) / 3, Math.PI, (4 * Math.PI) / 3, (5 * Math.PI) / 3].map(
              (ang, bIdx) => (
                <group key={bIdx} rotation={[0, ang, 0]}>
                  <mesh position={[0.46, 0, 0]} rotation={[0.28, 0, 0]}>
                    <boxGeometry args={[0.66, 0.03, 0.14]} />
                    <meshStandardMaterial color="#0F172A" metalness={0.45} roughness={0.45} />
                  </mesh>
                </group>
              )
            )}
          </group>
        </group>
      ))}

      {/* Hot Return (Red/Orange) & Cold Supply (Cyan) Pipes into Chiller Bay 2B (+X) */}
      <group>
        {/* Supply pipe (bottom cold water) */}
        <mesh position={[1.7, 0.85, -1.0]} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.09, 0.09, 1.4, 10]} />
          <meshStandardMaterial color="#0284C7" metalness={0.65} roughness={0.3} />
        </mesh>
        {/* Hot return pipe (upper warm water) */}
        <mesh position={[1.7, 2.55, 0.8]} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.09, 0.09, 1.4, 10]} />
          <meshStandardMaterial color="#EA580C" metalness={0.65} roughness={0.3} />
        </mesh>
        {/* Vertical hot riser along east casing */}
        <mesh position={[1.28, 1.7, 0.8]}>
          <cylinderGeometry args={[0.09, 0.09, 1.8, 10]} />
          <meshStandardMaterial color="#EA580C" metalness={0.65} roughness={0.3} />
        </mesh>
        {/* Circulating pump skid beside basin */}
        <mesh position={[1.65, 0.25, -0.1]}>
          <boxGeometry args={[0.68, 0.42, 0.9]} />
          <meshStandardMaterial color="#0369A1" metalness={0.55} roughness={0.38} />
        </mesh>
      </group>

      {/* Maintenance Safety-Cage Ladder on South-West corner */}
      <group position={[-0.9, 0, 2.26]}>
        {[-0.2, 0.2].map((lx, i) => (
          <mesh key={i} position={[lx, 1.75, 0]}>
            <boxGeometry args={[0.04, 3.5, 0.04]} />
            <meshStandardMaterial color="#FACC15" metalness={0.35} roughness={0.4} />
          </mesh>
        ))}
        {[0.5, 0.9, 1.3, 1.7, 2.1, 2.5, 2.9, 3.3].map((ry, i) => (
          <mesh key={i} position={[0, ry, 0]}>
            <boxGeometry args={[0.42, 0.03, 0.03]} />
            <meshStandardMaterial color="#FACC15" metalness={0.35} roughness={0.4} />
          </mesh>
        ))}
      </group>

      {/* South-facing Signboard */}
      <group position={[0.1, 2.65, 2.24]}>
        <mesh>
          <boxGeometry args={[2.16, 0.5, 0.04]} />
          <meshStandardMaterial color="#0F172A" />
        </mesh>
        <mesh position={[0, 0, 0.025]}>
          <planeGeometry args={[2.08, 0.44]} />
          <meshBasicMaterial map={signTex} />
        </mesh>
      </group>
    </group>
  );
}

/**
 * 2. Area Pengumpulan Limbah Belakang (TPS Limbah Terpilah)
 * Far Northwest downwind corner beside WWTP/IPAL at [-21.5, 0, -13.6]
 * (X: -27.5..-15.5, Z: -16.4..-10.8) — ~98 m away from the Musholah!
 */
function RearWasteCollectionArea() {
  const signTex = useMemo(
    () =>
      getLabelTexture('TPS LIMBAH BELAKANG', 'ORGANIK · ANORGANIK · B3 · RESIDU', {
        bg: '#0F172A',
        fg: '#FACC15',
        subFg: '#E2E8F0',
        border: '#DC2626',
        width: 512,
        height: 112,
        fontSize: 28,
        subFontSize: 16,
      }),
    []
  );
  const hazardTex = useMemo(() => getHazardStripeTexture(4, 1), []);

  const dumpsters = [
    { x: -3.9, color: '#16A34A', lidColor: '#14532D', label: 'ORGANIK' },
    { x: -1.3, color: '#EAB308', lidColor: '#A16207', label: 'ANORGANIK' },
    { x: 1.3, color: '#DC2626', lidColor: '#7F1D1D', label: 'LIMBAH B3' },
    { x: 3.9, color: '#64748B', lidColor: '#334155', label: 'RESIDU' },
  ];

  return (
    <group name="rear-waste-collection-area" position={[-21.5, 0, -13.6]}>
      {/* Bunded Concrete Compound Slab (12.0 x 5.6 m) */}
      <mesh position={[0, 0.08, 0]} receiveShadow>
        <boxGeometry args={[12.0, 0.16, 5.6]} />
        <meshStandardMaterial color="#CBD5E1" roughness={0.84} />
      </mesh>
      {/* Hazard boundary strip facing North Logistics Road */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.168, 2.58]}>
        <planeGeometry args={[11.8, 0.34]} />
        <meshBasicMaterial map={hazardTex} />
      </mesh>
      {/* Wash-down drainage grate along center apron */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.167, 1.55]}>
        <planeGeometry args={[10.4, 0.32]} />
        <meshStandardMaterial color="#334155" metalness={0.65} roughness={0.55} />
      </mesh>

      {/* Galvanized Steel Frame & Corrugated Canopy Roof */}
      {[-5.6, -2.8, 0, 2.8, 5.6].map((px, i) => (
        <group key={i}>
          <mesh position={[px, 1.58, -2.4]}>
            <boxGeometry args={[0.14, 2.9, 0.14]} />
            <meshStandardMaterial color="#475569" metalness={0.68} roughness={0.38} />
          </mesh>
          <mesh position={[px, 1.58, 2.2]}>
            <boxGeometry args={[0.14, 2.9, 0.14]} />
            <meshStandardMaterial color="#475569" metalness={0.68} roughness={0.38} />
          </mesh>
        </group>
      ))}
      <mesh position={[0, 3.08, -0.1]}>
        <boxGeometry args={[11.9, 0.14, 5.3]} />
        <meshStandardMaterial color="#334155" metalness={0.52} roughness={0.44} />
      </mesh>

      {/* Rear & Side Low Concrete Containment Walls + Upper Wire-Mesh Guarding */}
      <mesh position={[0, 0.72, -2.46]}>
        <boxGeometry args={[11.6, 1.12, 0.18]} />
        <meshStandardMaterial color="#94A3B8" roughness={0.8} />
      </mesh>
      <mesh position={[0, 2.08, -2.46]}>
        <boxGeometry args={[11.6, 1.55, 0.05]} />
        <meshStandardMaterial
          color="#64748B"
          transparent
          opacity={0.34}
          roughness={0.45}
          metalness={0.5}
        />
      </mesh>
      {[-5.68, 5.68].map((wx, i) => (
        <group key={i} position={[wx, 0, -0.1]}>
          <mesh position={[0, 0.72, 0]}>
            <boxGeometry args={[0.16, 1.12, 4.7]} />
            <meshStandardMaterial color="#94A3B8" roughness={0.8} />
          </mesh>
          <mesh position={[0, 2.08, 0]}>
            <boxGeometry args={[0.05, 1.55, 4.6]} />
            <meshStandardMaterial
              color="#64748B"
              transparent
              opacity={0.34}
              roughness={0.45}
              metalness={0.5}
            />
          </mesh>
        </group>
      ))}

      {/* 4 Segregated Color-Coded Industrial Dumpsters / Compactor Bins */}
      {dumpsters.map((d) => (
        <group key={d.label} position={[d.x, 0.16, -0.45]}>
          {/* Bin wheels */}
          {[-0.65, 0.65].map((wx, i) =>
            [-0.48, 0.48].map((wz, j) => (
              <mesh key={`${i}-${j}`} position={[wx, 0.12, wz]} rotation={[0, 0, Math.PI / 2]}>
                <cylinderGeometry args={[0.12, 0.12, 0.08, 8]} />
                <meshStandardMaterial color="#0F172A" roughness={0.9} />
              </mesh>
            ))
          )}
          {/* Main steel bin body */}
          <mesh position={[0, 0.84, 0]}>
            <boxGeometry args={[1.86, 1.24, 1.38]} />
            <meshStandardMaterial color={d.color} roughness={0.44} metalness={0.18} />
          </mesh>
          {/* Sloped hinged lid */}
          <mesh position={[0, 1.5, -0.02]} rotation={[0.08, 0, 0]}>
            <boxGeometry args={[1.92, 0.12, 1.44]} />
            <meshStandardMaterial color={d.lidColor} roughness={0.48} metalness={0.22} />
          </mesh>
          {/* Label plate on front */}
          <mesh position={[0, 0.94, 0.7]}>
            <boxGeometry args={[1.1, 0.24, 0.03]} />
            <meshStandardMaterial color="#F8FAFC" roughness={0.5} />
          </mesh>
        </group>
      ))}

      {/* South-facing Signboard */}
      <group position={[0, 3.55, 2.52]}>
        <mesh>
          <boxGeometry args={[5.4, 0.82, 0.08]} />
          <meshStandardMaterial color="#0F172A" />
        </mesh>
        <mesh position={[0, 0, 0.046]}>
          <planeGeometry args={[5.24, 0.72]} />
          <meshBasicMaterial map={signTex} />
        </mesh>
      </group>
    </group>
  );
}

/**
 * 4. Musholah Al-Barokah (Tempat Ibadah Karyawan)
 * Quiet Northeast garden corner at [76.8, 0, -13.5] (X: 72.2..81.4, Z: -16.4..-10.6),
 * ~98 m away from Rear Waste Collection & >65 m upwind/east of WWTP.
 */
function StaffMusholah() {
  const signTex = useMemo(
    () =>
      getLabelTexture('MUSHOLAH AL-BAROKAH', 'TEMPAT IBADAH KARYAWAN · TENANG & SUCI', {
        bg: '#064E3B',
        fg: '#FDE047',
        subFg: '#ECFDF5',
        border: '#10B981',
        width: 512,
        height: 112,
        fontSize: 27,
        subFontSize: 16,
      }),
    []
  );
  const zebraTex = useMemo(() => getZebraCrosswalkTexture(), []);

  return (
    <group name="staff-musholah" position={[76.8, 0, -13.5]}>
      {/* Quiet Garden Surround & Paved Terrace Pad (9.4 x 5.8 m) */}
      <mesh position={[0, 0.08, 0]} receiveShadow>
        <boxGeometry args={[9.4, 0.16, 5.8]} />
        <meshStandardMaterial color="#E2E8F0" roughness={0.78} />
      </mesh>
      {/* Green landscaped buffer border flanking West (separating from Workshop) & North */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[-4.9, 0.02, 0]}>
        <planeGeometry args={[1.4, 5.8]} />
        <meshStandardMaterial color="#4D8B55" roughness={0.94} />
      </mesh>
      {/* Ornamental low shrubs along garden buffer */}
      {[-1.8, 0, 1.8].map((sz, i) => (
        <mesh key={i} position={[-4.9, 0.34, sz]}>
          <sphereGeometry args={[0.42, 8, 8]} />
          <meshStandardMaterial color="#15803D" roughness={0.85} />
        </mesh>
      ))}

      {/* Elevated Ceramic Main Prayer Hall Terrace (+0.24 m) */}
      <group position={[-1.0, 0.16, -0.15]}>
        <mesh position={[0, 0.12, 0]} receiveShadow>
          <boxGeometry args={[6.2, 0.24, 4.6]} />
          <meshStandardMaterial color="#F1F5F9" roughness={0.52} />
        </mesh>
        {/* Front entrance step */}
        <mesh position={[0, 0.06, 2.52]}>
          <boxGeometry args={[2.8, 0.12, 0.48]} />
          <meshStandardMaterial color="#CBD5E1" roughness={0.62} />
        </mesh>
        {/* Interior emerald prayer carpet (sajadah rows) & Mihrab facing West (Qibla) */}
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.248, 0]}>
          <planeGeometry args={[5.6, 4.0]} />
          <meshStandardMaterial color="#059669" roughness={0.88} />
        </mesh>
        {[-1.2, 0, 1.2].map((rz, i) => (
          <mesh key={i} rotation={[-Math.PI / 2, 0, 0]} position={[-0.2, 0.252, rz]}>
            <planeGeometry args={[0.14, 3.6]} />
            <meshStandardMaterial color="#FDE047" roughness={0.75} />
          </mesh>
        ))}

        {/* Crisp white & emerald walls */}
        {/* North wall */}
        <mesh position={[0, 1.72, -2.18]}>
          <boxGeometry args={[6.0, 2.96, 0.16]} />
          <meshStandardMaterial color="#F8FAFC" roughness={0.48} />
        </mesh>
        {/* West (Qibla) wall with protruding Mihrab alcove */}
        <mesh position={[-2.94, 1.72, 0]}>
          <boxGeometry args={[0.16, 2.96, 4.4]} />
          <meshStandardMaterial color="#F8FAFC" roughness={0.48} />
        </mesh>
        <mesh position={[-3.22, 1.48, 0]}>
          <boxGeometry args={[0.48, 2.2, 1.42]} />
          <meshStandardMaterial color="#065F46" roughness={0.45} />
        </mesh>
        {/* East wall */}
        <mesh position={[2.94, 1.72, 0]}>
          <boxGeometry args={[0.16, 2.96, 4.4]} />
          <meshStandardMaterial color="#F8FAFC" roughness={0.48} />
        </mesh>
        {/* South entrance wall with arched glass doorway & geometric lattice windows */}
        {[-2.15, 2.15].map((px, i) => (
          <group key={i} position={[px, 1.72, 2.18]}>
            <mesh>
              <boxGeometry args={[1.7, 2.96, 0.16]} />
              <meshStandardMaterial color="#F8FAFC" roughness={0.48} />
            </mesh>
            {/* Warm Islamic lattice window */}
            <mesh position={[0, 0.12, 0.09]}>
              <boxGeometry args={[1.1, 1.45, 0.04]} />
              <meshStandardMaterial
                color="#FEF08A"
                emissive="#F59E0B"
                emissiveIntensity={0.45}
                roughness={0.25}
              />
            </mesh>
          </group>
        ))}
        {/* Header lintel over central entrance */}
        <mesh position={[0, 2.75, 2.18]}>
          <boxGeometry args={[2.6, 0.9, 0.18]} />
          <meshStandardMaterial color="#065F46" roughness={0.42} />
        </mesh>
        {/* Emerald-Gold architectural eave fascia */}
        <mesh position={[0, 3.28, 0]}>
          <boxGeometry args={[6.6, 0.24, 5.1]} />
          <meshStandardMaterial color="#047857" roughness={0.38} />
        </mesh>
        <mesh position={[0, 3.16, 2.56]}>
          <boxGeometry args={[6.64, 0.08, 0.08]} />
          <meshStandardMaterial color="#F59E0B" metalness={0.55} roughness={0.3} />
        </mesh>

        {/* Pitched Roof Slab & Emerald Dome (Kubah) with Golden Crescent Finial */}
        <mesh position={[0, 3.55, 0]}>
          <boxGeometry args={[5.8, 0.3, 4.3]} />
          <meshStandardMaterial color="#064E3B" roughness={0.45} />
        </mesh>
        <mesh position={[0, 3.85, 0]}>
          <cylinderGeometry args={[1.42, 1.54, 0.38, 16]} />
          <meshStandardMaterial color="#F8FAFC" roughness={0.42} />
        </mesh>
        <mesh position={[0, 4.02, 0]}>
          <sphereGeometry args={[1.38, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.55]} />
          <meshStandardMaterial color="#059669" roughness={0.28} metalness={0.35} />
        </mesh>
        {/* Gold spire + crescent finial */}
        <mesh position={[0, 5.62, 0]}>
          <cylinderGeometry args={[0.04, 0.06, 0.56, 8]} />
          <meshStandardMaterial color="#FACC15" metalness={0.85} roughness={0.2} />
        </mesh>
        <mesh position={[0, 5.96, 0]} rotation={[0, 0, Math.PI * 0.15]}>
          <torusGeometry args={[0.16, 0.035, 6, 14, Math.PI * 1.45]} />
          <meshStandardMaterial color="#FACC15" metalness={0.85} roughness={0.2} />
        </mesh>

        {/* Shoe Rack (Rak Sandal) outside front-right terrace */}
        <mesh position={[2.25, 0.38, 2.52]}>
          <boxGeometry args={[1.15, 0.52, 0.34]} />
          <meshStandardMaterial color="#78350F" roughness={0.72} />
        </mesh>

        {/* South-facing Musholah Signboard */}
        <group position={[0, 3.55, 2.62]}>
          <mesh>
            <boxGeometry args={[4.4, 0.68, 0.06]} />
            <meshStandardMaterial color="#064E3B" />
          </mesh>
          <mesh position={[0, 0, 0.036]}>
            <planeGeometry args={[4.26, 0.58]} />
            <meshBasicMaterial map={signTex} />
          </mesh>
        </group>
      </group>

      {/* Attached Tempat Wudhu (Ablution Pavilion) on East side */}
      <group position={[3.35, 0.16, -0.35]}>
        <mesh position={[0, 0.08, 0]} receiveShadow>
          <boxGeometry args={[2.3, 0.16, 3.4]} />
          <meshStandardMaterial color="#CBD5E1" roughness={0.72} />
        </mesh>
        {/* Privacy partition screen facing South */}
        <mesh position={[0, 1.1, 1.56]}>
          <boxGeometry args={[2.2, 1.9, 0.12]} />
          <meshStandardMaterial color="#E2E8F0" roughness={0.5} />
        </mesh>
        {/* Low tiled ablution bench & 4 stainless faucets */}
        <mesh position={[0.72, 0.48, -0.1]}>
          <boxGeometry args={[0.62, 0.68, 2.7]} />
          <meshStandardMaterial color="#F1F5F9" roughness={0.45} />
        </mesh>
        {[-0.95, -0.32, 0.32, 0.95].map((fz, i) => (
          <mesh key={i} position={[0.5, 0.92, fz]}>
            <cylinderGeometry args={[0.025, 0.025, 0.24, 6]} />
            <meshStandardMaterial color="#CBD5E1" metalness={0.85} roughness={0.22} />
          </mesh>
        ))}
        {/* Drainage grate trough */}
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0.25, 0.168, -0.1]}>
          <planeGeometry args={[0.32, 2.7]} />
          <meshStandardMaterial color="#475569" metalness={0.65} roughness={0.45} />
        </mesh>
        {/* Wudhu pergola canopy */}
        <mesh position={[0, 2.55, 0]}>
          <boxGeometry args={[2.5, 0.14, 3.6]} />
          <meshStandardMaterial color="#047857" roughness={0.42} />
        </mesh>
      </group>

      {/* Safe Pedestrian Zebra Crosswalk connecting Musholah south across North road edge */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[-0.3, -0.008, 6.5]}>
        <planeGeometry args={[2.2, 6.4]} />
        <meshBasicMaterial map={zebraTex} polygonOffset polygonOffsetFactor={-2} />
      </mesh>
    </group>
  );
}

/**
 * 5. Smoking Area Shelter beside Staff Car Parking
 * Immediately East of Parkir Mobil (X=40.7) at [45.0, 0, 60.8] (X: 42.6..47.4, Z: 58.6..63.0),
 * connected to Rear Safe Sidewalk (Z=64.5) and >14 m from production building (Food Defense).
 */
function SmokingShelter() {
  const signTex = useMemo(
    () =>
      getLabelTexture('SMOKING AREA', 'KHUSUS AREA MEROKOK · JAGA KEBERSIHAN', {
        bg: '#0F172A',
        fg: '#FACC15',
        subFg: '#E2E8F0',
        border: '#F59E0B',
        width: 448,
        height: 96,
        fontSize: 30,
        subFontSize: 16,
      }),
    []
  );

  return (
    <group name="smoking-area-shelter" position={[45.0, 0, 60.8]}>
      {/* Paved concrete platform connecting smoothly to Rear Safe Sidewalk (Z=64.5) */}
      <mesh position={[0, 0.06, 0.35]} receiveShadow>
        <boxGeometry args={[4.8, 0.12, 5.1]} />
        <meshStandardMaterial color="#CBD5E1" roughness={0.78} />
      </mesh>

      {/* 4 Dark-Steel Pergola Columns */}
      {[
        [-2.05, -1.85],
        [2.05, -1.85],
        [-2.05, 1.85],
        [2.05, 1.85],
      ].map(([cx, cz], i) => (
        <mesh key={i} position={[cx, 1.48, cz]}>
          <boxGeometry args={[0.14, 2.74, 0.14]} />
          <meshStandardMaterial color="#1E293B" metalness={0.62} roughness={0.38} />
        </mesh>
      ))}

      {/* Ventilated Horizontal Wooden Privacy Slats (North & East walls only for open cross-breeze) */}
      {[0.65, 0.98, 1.31, 1.64, 1.97].map((sy, i) => (
        <group key={i}>
          <mesh position={[0, sy, -1.85]}>
            <boxGeometry args={[4.0, 0.16, 0.06]} />
            <meshStandardMaterial color="#92400E" roughness={0.72} />
          </mesh>
          <mesh position={[2.05, sy, 0]}>
            <boxGeometry args={[0.06, 0.16, 3.6]} />
            <meshStandardMaterial color="#92400E" roughness={0.72} />
          </mesh>
        </group>
      ))}

      {/* Cantilevered Translucent Charcoal-Glass Pergola Canopy */}
      <mesh position={[0, 2.9, 0]}>
        <boxGeometry args={[4.8, 0.12, 4.4]} />
        <meshStandardMaterial color="#1E293B" metalness={0.5} roughness={0.4} />
      </mesh>
      <mesh position={[0, 2.98, 0]}>
        <boxGeometry args={[4.2, 0.04, 3.8]} />
        <meshStandardMaterial
          color="#38BDF8"
          transparent
          opacity={0.45}
          roughness={0.18}
          metalness={0.25}
        />
      </mesh>

      {/* Built-in Wooden Bench along North slat wall */}
      <mesh position={[-0.2, 0.54, -1.35]}>
        <boxGeometry args={[3.2, 0.09, 0.48]} />
        <meshStandardMaterial color="#B45309" roughness={0.7} />
      </mesh>
      {[-1.5, 1.1].map((bx, i) => (
        <mesh key={i} position={[bx, 0.31, -1.35]}>
          <boxGeometry args={[0.1, 0.42, 0.4]} />
          <meshStandardMaterial color="#334155" metalness={0.65} roughness={0.4} />
        </mesh>
      ))}

      {/* Round Stainless Standing Table */}
      <group position={[0.2, 0.12, 0.45]}>
        <mesh position={[0, 0.52, 0]}>
          <cylinderGeometry args={[0.06, 0.08, 1.04, 10]} />
          <meshStandardMaterial color="#475569" metalness={0.75} roughness={0.32} />
        </mesh>
        <mesh position={[0, 1.05, 0]}>
          <cylinderGeometry args={[0.48, 0.48, 0.06, 16]} />
          <meshStandardMaterial color="#CBD5E1" metalness={0.75} roughness={0.28} />
        </mesh>
      </group>

      {/* 2 Standing Stainless Ashtray Columns */}
      {[-1.55, 1.55].map((ax, i) => (
        <group key={i} position={[ax, 0.12, 1.35]}>
          <mesh position={[0, 0.48, 0]}>
            <cylinderGeometry args={[0.12, 0.14, 0.96, 10]} />
            <meshStandardMaterial color="#CBD5E1" metalness={0.8} roughness={0.25} />
          </mesh>
          <mesh position={[0, 0.97, 0]}>
            <cylinderGeometry args={[0.12, 0.12, 0.05, 10]} />
            <meshStandardMaterial color="#1E293B" roughness={0.6} />
          </mesh>
        </group>
      ))}

      {/* Red Safety Sand Bucket / Mini APAR beside bench */}
      <mesh position={[1.6, 0.36, -1.35]}>
        <cylinderGeometry args={[0.14, 0.11, 0.48, 10]} />
        <meshStandardMaterial color="#DC2626" roughness={0.42} />
      </mesh>

      {/* Prominent Smoking Area Signboard facing South (Car Parking/Sidewalk) & North */}
      <group position={[0, 3.35, -2.02]}>
        <mesh>
          <boxGeometry args={[3.4, 0.62, 0.06]} />
          <meshStandardMaterial color="#0F172A" />
        </mesh>
        <mesh position={[0, 0, -0.036]} rotation={[0, Math.PI, 0]}>
          <planeGeometry args={[3.28, 0.54]} />
          <meshBasicMaterial map={signTex} />
        </mesh>
        <mesh position={[0, 0, 0.036]}>
          <planeGeometry args={[3.28, 0.54]} />
          <meshBasicMaterial map={signTex} />
        </mesh>
      </group>
    </group>
  );
}

/**
 * International campus support facilities mounted inside ExteriorSite's StaticMeshBatcher
 * (dynamic cooling-tower fans opt out via userData={{ dynamic: true }}).
 */
export function CampusSupportFacilities() {
  return (
    <group name="campus-support-facilities">
      <CoolingTowerUnit />
      <RearWasteCollectionArea />
      <StaffMusholah />
      <SmokingShelter />
    </group>
  );
}
