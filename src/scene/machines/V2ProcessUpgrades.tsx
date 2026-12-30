import { useMemo } from 'react';
import { MASTERPLAN } from '../../config/masterplan';
import { useBakeryStore } from '../../store';
import { StaticMeshBatcher } from '../StaticMeshBatcher';
import { getLabelTexture } from '../facilities/sceneTextures';

/**
 * V2 International Bakery Process Upgrades (batched into minimal draw calls):
 * 1. Twin 30-ton Stainless Flour Silos (X=-3.2, Z=2.4 & 5.4) + Pneumatic Sifter to R2/R2b
 * 2. Overhead Sterile Pan-Return Conveyor above 15m Tunnel Oven R10 (R11 -> R8)
 * 3. Return Crate Tunnel Washer + Dirty/Clean Bread Crate Stacks on Dollies (X:70..84, Z:38..48)
 * 4. UV De-Boxing Packaging Airlock (X:58..62, Z:36..38) + Packaging Storage Film Rolls
 * 5. FG Ambient Bread Crate / Dolly Dispatch Lanes (X:76..82, Z:5..18)
 */
export function V2ProcessUpgrades() {
  const showLabels = useBakeryStore((s) => s.layers.labels);

  const siloTex = useMemo(
    () =>
      getLabelTexture('SILO TEPUNG 2×30 T', 'PNEUMATIK → SIFTER MIXING', {
        bg: '#0F172A',
        fg: '#F8FAFC',
        subFg: '#38BDF8',
        border: '#38BDF8',
        width: 384,
        height: 96,
        fontSize: 28,
        subFontSize: 18,
      }),
    []
  );

  const crateWashTex = useMemo(
    () =>
      getLabelTexture('TUNNEL CRATE WASHER', 'SANITASI KRAT KEMBALI · 85 °C', {
        bg: '#0369A1',
        fg: '#FFFFFF',
        subFg: '#BAE6FD',
        border: '#7DD3FC',
        width: 384,
        height: 88,
        fontSize: 26,
        subFontSize: 17,
      }),
    []
  );

  const uvAirlockTex = useMemo(
    () =>
      getLabelTexture('AIRLOCK BUKA-DUS UV', 'KEMASAN BEBAS KARTON LUAR', {
        bg: '#4C1D95',
        fg: '#F5F3FF',
        subFg: '#C4B5FD',
        border: '#A78BFA',
        width: 384,
        height: 88,
        fontSize: 25,
        subFontSize: 16,
      }),
    []
  );

  return (
    <group name="v2-process-upgrades">
      <StaticMeshBatcher name="batched-v2-process-upgrades">
        {/* ================= 1. TWIN 30T FLOUR SILOS + PNEUMATIC SIFTER ================= */}
        <group name="flour-silo-plant">
          {/* Concrete foundation pad */}
          <mesh position={[-3.2, 0.12, 3.9]}>
            <boxGeometry args={[4.4, 0.24, 6.8]} />
            <meshStandardMaterial color="#94A3B8" roughness={0.85} />
          </mesh>

          {MASTERPLAN.flourSilos.map((silo) => (
            <group key={silo.id} position={[silo.x, 0, silo.z]}>
              {/* 4 structural galvanized support legs with cross-bracing & baseplates */}
              {[
                [-0.95, -0.95],
                [0.95, -0.95],
                [-0.95, 0.95],
                [0.95, 0.95],
              ].map(([lx, lz], idx) => (
                <group key={idx} position={[lx, 0, lz]}>
                  <mesh position={[0, 0.28, 0]}>
                    <boxGeometry args={[0.28, 0.06, 0.28]} />
                    <meshStandardMaterial color="#334155" metalness={0.7} roughness={0.4} />
                  </mesh>
                  <mesh position={[0, 1.62, 0]}>
                    <boxGeometry args={[0.16, 2.7, 0.16]} />
                    <meshStandardMaterial color="#475569" metalness={0.75} roughness={0.35} />
                  </mesh>
                </group>
              ))}
              {/* Horizontal leg ring brace */}
              <mesh position={[0, 1.45, 0]} rotation={[Math.PI / 2, 0, 0]}>
                <torusGeometry args={[1.3, 0.04, 6, 24]} />
                <meshStandardMaterial color="#475569" metalness={0.75} roughness={0.35} />
              </mesh>
              {/* Lower conical discharge hopper */}
              <mesh position={[0, 2.1, 0]} rotation={[Math.PI, 0, 0]}>
                <coneGeometry args={[silo.radius, 1.8, 20]} />
                <meshStandardMaterial color="#CBD5E1" metalness={0.8} roughness={0.28} />
              </mesh>
              {/* Main cylindrical stainless silo body */}
              <mesh position={[0, 5.8, 0]}>
                <cylinderGeometry args={[silo.radius, silo.radius, 5.6, 22]} />
                <meshStandardMaterial color="#E2E8F0" metalness={0.82} roughness={0.26} />
              </mesh>
              {/* Bolted flange seams at hopper-to-cylinder (y=3.0) & cylinder-to-roof (y=8.6) */}
              {[3.0, 8.6].map((fy) => (
                <mesh key={`flange-${fy}`} position={[0, fy, 0]}>
                  <cylinderGeometry args={[silo.radius + 0.08, silo.radius + 0.08, 0.09, 22]} />
                  <meshStandardMaterial color="#64748B" metalness={0.82} roughness={0.3} />
                </mesh>
              ))}
              {/* Horizontal reinforcing stiffener rings along silo cylinder */}
              {[3.95, 4.9, 5.85, 6.8, 7.75].map((ry) => (
                <mesh key={`ring-${ry}`} position={[0, ry, 0]} rotation={[Math.PI / 2, 0, 0]}>
                  <torusGeometry args={[silo.radius + 0.025, 0.032, 8, 26]} />
                  <meshStandardMaterial color="#94A3B8" metalness={0.82} roughness={0.28} />
                </mesh>
              ))}
              {/* Conical roof cap + baghouse dust vent filter */}
              <mesh position={[0, 8.98, 0]}>
                <coneGeometry args={[silo.radius + 0.05, 0.75, 20]} />
                <meshStandardMaterial color="#94A3B8" metalness={0.78} roughness={0.32} />
              </mesh>
              <mesh position={[0, 9.52, 0]}>
                <cylinderGeometry args={[0.28, 0.28, 0.72, 12]} />
                <meshStandardMaterial color="#334155" metalness={0.65} roughness={0.38} />
              </mesh>
              {/* Top circular safety handrail parapet around silo crown */}
              <group position={[0, 8.62, 0]}>
                <mesh position={[0, 1.02, 0]} rotation={[Math.PI / 2, 0, 0]}>
                  <torusGeometry args={[silo.radius + 0.03, 0.024, 6, 24]} />
                  <meshStandardMaterial color="#EAB308" metalness={0.35} roughness={0.4} />
                </mesh>
                <mesh position={[0, 0.54, 0]} rotation={[Math.PI / 2, 0, 0]}>
                  <torusGeometry args={[silo.radius + 0.03, 0.02, 6, 24]} />
                  <meshStandardMaterial color="#EAB308" metalness={0.35} roughness={0.4} />
                </mesh>
                {[0, 0.785, 1.57, 2.356, 3.14, 3.927, 4.712, 5.498].map((ang) => (
                  <mesh
                    key={`post-${ang}`}
                    position={[Math.cos(ang) * (silo.radius + 0.03), 0.52, Math.sin(ang) * (silo.radius + 0.03)]}
                  >
                    <cylinderGeometry args={[0.022, 0.022, 1.06, 6]} />
                    <meshStandardMaterial color="#EAB308" metalness={0.35} roughness={0.4} />
                  </mesh>
                ))}
              </group>
              {/* Full vertical caged safety ladder on west (-X) face */}
              <group position={[-silo.radius - 0.16, 0, 0.34]}>
                {/* Twin vertical side rails */}
                <mesh position={[0, 4.65, -0.22]}>
                  <cylinderGeometry args={[0.022, 0.022, 8.4, 6]} />
                  <meshStandardMaterial color="#CBD5E1" metalness={0.82} roughness={0.3} />
                </mesh>
                <mesh position={[0, 4.65, 0.22]}>
                  <cylinderGeometry args={[0.022, 0.022, 8.4, 6]} />
                  <meshStandardMaterial color="#CBD5E1" metalness={0.82} roughness={0.3} />
                </mesh>
                {/* Ladder rungs every 0.45 m */}
                {[0.8, 1.25, 1.7, 2.15, 2.6, 3.05, 3.5, 3.95, 4.4, 4.85, 5.3, 5.75, 6.2, 6.65, 7.1, 7.55, 8.0, 8.45].map((ry) => (
                  <mesh key={`rung-${ry}`} position={[0, ry, 0]} rotation={[Math.PI / 2, 0, 0]}>
                    <cylinderGeometry args={[0.014, 0.014, 0.44, 6]} />
                    <meshStandardMaterial color="#CBD5E1" metalness={0.82} roughness={0.3} />
                  </mesh>
                ))}
                {/* Circular safety cage hoops from y=2.7 to 8.7 */}
                {[2.7, 3.7, 4.7, 5.7, 6.7, 7.7, 8.7].map((cy) => (
                  <mesh key={`cage-${cy}`} position={[-0.28, cy, 0]} rotation={[Math.PI / 2, 0, 0]}>
                    <torusGeometry args={[0.36, 0.016, 6, 16]} />
                    <meshStandardMaterial color="#EAB308" metalness={0.35} roughness={0.42} />
                  </mesh>
                ))}
                {/* Vertical cage straps */}
                {[-0.28, 0, 0.28].map((cz) => (
                  <mesh key={`strap-${cz}`} position={[-0.62, 5.7, cz]}>
                    <boxGeometry args={[0.02, 6.0, 0.03]} />
                    <meshStandardMaterial color="#EAB308" metalness={0.35} roughness={0.42} />
                  </mesh>
                ))}
              </group>
              {/* Bulk tanker vertical fill pipe */}
              <mesh position={[-silo.radius - 0.18, 4.6, -0.35]}>
                <cylinderGeometry args={[0.075, 0.075, 8.4, 8]} />
                <meshStandardMaterial color="#64748B" metalness={0.8} roughness={0.3} />
              </mesh>
              {/* Rotary airlock valve at bottom */}
              <mesh position={[0, 0.95, 0]}>
                <boxGeometry args={[0.55, 0.55, 0.55]} />
                <meshStandardMaterial color="#0284C7" metalness={0.4} roughness={0.4} />
              </mesh>
            </group>
          ))}

          {/* Elevated crown catwalk bridge connecting Twin Silo crowns */}
          <mesh position={[-3.2, 8.66, 3.9]}>
            <boxGeometry args={[0.9, 0.08, 1.5]} />
            <meshStandardMaterial color="#64748B" metalness={0.75} roughness={0.38} />
          </mesh>

          {/* Side Pneumatic Blower Skid mounted on concrete pad (X=-1.55, Z=3.9) */}
          <group position={[-1.55, 0.24, 3.9]}>
            {/* Heavy painted steel skid frame */}
            <mesh position={[0, 0.07, 0]}>
              <boxGeometry args={[0.92, 0.14, 1.55]} />
              <meshStandardMaterial color="#334155" metalness={0.65} roughness={0.4} />
            </mesh>
            {/* Electric drive motor */}
            <mesh position={[0, 0.36, -0.38]} rotation={[Math.PI / 2, 0, 0]}>
              <cylinderGeometry args={[0.2, 0.2, 0.52, 14]} />
              <meshStandardMaterial color="#0284C7" metalness={0.45} roughness={0.38} />
            </mesh>
            {/* Roots positive-displacement blower housing */}
            <mesh position={[0, 0.38, 0.28]}>
              <boxGeometry args={[0.42, 0.44, 0.46]} />
              <meshStandardMaterial color="#475569" metalness={0.75} roughness={0.34} />
            </mesh>
            {/* Vertical inlet air filter silencer canister */}
            <mesh position={[0.22, 0.84, 0.28]}>
              <cylinderGeometry args={[0.14, 0.14, 0.48, 12]} />
              <meshStandardMaterial color="#CBD5E1" metalness={0.82} roughness={0.28} />
            </mesh>
            {/* Discharge manifold connecting to vertical pneumatic riser */}
            <mesh position={[-0.05, 0.72, 0]}>
              <cylinderGeometry args={[0.08, 0.08, 0.42, 10]} />
              <meshStandardMaterial color="#CBD5E1" metalness={0.85} roughness={0.25} />
            </mesh>
            {/* Pressure gauge on blower discharge */}
            <mesh position={[0.16, 0.78, 0]} rotation={[0, Math.PI / 2, 0]}>
              <cylinderGeometry args={[0.08, 0.08, 0.03, 12]} />
              <meshStandardMaterial color="#F8FAFC" roughness={0.3} />
            </mesh>
          </group>

          {/* Pneumatic stainless flour transfer line: Silos (-3.2, 5.4) -> Mixing Sifter (19.6, 10.7) */}
          <mesh position={[-3.2, 0.95, 3.9]}>
            <boxGeometry args={[0.2, 0.2, 3.2]} />
            <meshStandardMaterial color="#CBD5E1" metalness={0.85} roughness={0.25} />
          </mesh>
          <mesh position={[-1.6, 4.8, 3.9]}>
            <cylinderGeometry args={[0.09, 0.09, 7.6, 8]} />
            <meshStandardMaterial color="#CBD5E1" metalness={0.85} roughness={0.25} />
          </mesh>
          <mesh position={[9.0, 5.4, 3.9]} rotation={[0, 0, Math.PI / 2]}>
            <cylinderGeometry args={[0.09, 0.09, 21.4, 8]} />
            <meshStandardMaterial color="#CBD5E1" metalness={0.85} roughness={0.25} />
          </mesh>
          <mesh position={[19.6, 5.4, 7.3]} rotation={[Math.PI / 2, 0, 0]}>
            <cylinderGeometry args={[0.09, 0.09, 6.8, 8]} />
            <meshStandardMaterial color="#CBD5E1" metalness={0.85} roughness={0.25} />
          </mesh>

          {/* Inline Vibrating Flour Sifter + Twin Dosing Hoppers above R2 & R2b */}
          <group position={[19.6, 2.55, 10.7]}>
            <mesh>
              <cylinderGeometry args={[0.52, 0.38, 1.1, 14]} />
              <meshStandardMaterial color="#E2E8F0" metalness={0.84} roughness={0.26} />
            </mesh>
            <mesh position={[0, 1.45, 0]}>
              <cylinderGeometry args={[0.09, 0.09, 2.8, 8]} />
              <meshStandardMaterial color="#CBD5E1" metalness={0.85} roughness={0.25} />
            </mesh>
            {/* Dosing chutes into R2 (Z=8.8) & R2b (Z=12.6) */}
            <mesh position={[0.9, -0.35, -1.0]} rotation={[0.45, 0, -0.55]}>
              <cylinderGeometry args={[0.08, 0.08, 2.4, 8]} />
              <meshStandardMaterial color="#94A3B8" metalness={0.82} roughness={0.28} />
            </mesh>
            <mesh position={[0.9, -0.35, 1.0]} rotation={[-0.45, 0, -0.55]}>
              <cylinderGeometry args={[0.08, 0.08, 2.4, 8]} />
              <meshStandardMaterial color="#94A3B8" metalness={0.82} roughness={0.28} />
            </mesh>
          </group>
        </group>

        {/* ================= 2. OVERHEAD STERILE PAN-RETURN CONVEYOR (R11 -> R8) ================= */}
        <group name="overhead-pan-return">
          {/* Main overhead rail spanning over 15m Tunnel Oven R10 (X=39.5..60.6, Y=2.55, Z=8.8) */}
          <mesh position={[50.05, 2.55, 8.8]}>
            <boxGeometry args={[21.2, 0.14, 0.62]} />
            <meshStandardMaterial color="#94A3B8" metalness={0.78} roughness={0.3} />
          </mesh>
          {/* Return belt surface */}
          <mesh position={[50.05, 2.63, 8.8]}>
            <boxGeometry args={[21.0, 0.03, 0.48]} />
            <meshStandardMaterial color="#475569" roughness={0.55} />
          </mesh>
          {/* Support stanchions at ends & midspan */}
          {[39.6, 44.6, 59.4, 60.5].map((sx, idx) => (
            <mesh key={idx} position={[sx, 1.28, 8.8]}>
              <boxGeometry args={[0.12, 2.55, 0.12]} />
              <meshStandardMaterial color="#64748B" metalness={0.72} roughness={0.35} />
            </mesh>
          ))}
          {/* Empty aluminum baking pans returning overhead */}
          {[41.5, 44.0, 47.0, 50.0, 53.5, 56.5, 59.0].map((px, idx) => (
            <mesh key={idx} position={[px, 2.71, 8.8]}>
              <boxGeometry args={[0.55, 0.11, 0.34]} />
              <meshStandardMaterial color="#CBD5E1" metalness={0.86} roughness={0.28} />
            </mesh>
          ))}
        </group>

        {/* ================= 3. RETURN CRATE TUNNEL WASHER (X:70..84, Z:38..48) ================= */}
        <group name="return-crate-washer">
          {/* Stainless Tunnel Washer Lower Sump Tank & Main Housing */}
          <mesh position={[77.5, 0.36, 43.2]}>
            <boxGeometry args={[5.4, 0.62, 1.38]} />
            <meshStandardMaterial color="#94A3B8" metalness={0.8} roughness={0.32} />
          </mesh>
          <mesh position={[77.5, 1.32, 43.2]}>
            <boxGeometry args={[5.6, 1.36, 1.45]} />
            <meshStandardMaterial color="#CBD5E1" metalness={0.84} roughness={0.26} />
          </mesh>
          {/* Tapered top steam exhaust hood + vertical duct */}
          <mesh position={[77.5, 2.16, 43.2]} rotation={[0, Math.PI / 4, 0]}>
            <cylinderGeometry args={[0.28, 0.68, 0.34, 4]} />
            <meshStandardMaterial color="#94A3B8" metalness={0.8} roughness={0.3} />
          </mesh>
          <mesh position={[77.5, 3.1, 43.2]}>
            <cylinderGeometry args={[0.22, 0.22, 1.6, 12]} />
            <meshStandardMaterial color="#94A3B8" metalness={0.75} roughness={0.34} />
          </mesh>
          {/* 3 Hinged Stainless Access Doors with Circular Sight Glasses on operator (+Z) & (-Z) sides */}
          {[-1.75, 0, 1.75].map((dx) => (
            <group key={`wash-door-${dx}`} position={[77.5 + dx, 1.32, 43.94]}>
              {/* Recessed door frame & stainless door leaf */}
              <mesh>
                <boxGeometry args={[1.45, 1.08, 0.045]} />
                <meshStandardMaterial color="#E2E8F0" metalness={0.88} roughness={0.22} />
              </mesh>
              {/* Twin left hinges */}
              <mesh position={[-0.68, 0.34, 0.03]}>
                <boxGeometry args={[0.1, 0.06, 0.03]} />
                <meshStandardMaterial color="#475569" metalness={0.8} roughness={0.32} />
              </mesh>
              <mesh position={[-0.68, -0.34, 0.03]}>
                <boxGeometry args={[0.1, 0.06, 0.03]} />
                <meshStandardMaterial color="#475569" metalness={0.8} roughness={0.32} />
              </mesh>
              {/* Stainless vertical cam-latch handle */}
              <mesh position={[0.62, 0, 0.048]}>
                <cylinderGeometry args={[0.02, 0.02, 0.22, 8]} />
                <meshStandardMaterial color="#475569" metalness={0.82} roughness={0.28} />
              </mesh>
              {/* Circular bolted sight glass porthole */}
              <mesh position={[0, 0.08, 0.03]} rotation={[Math.PI / 2, 0, 0]}>
                <cylinderGeometry args={[0.22, 0.22, 0.035, 16]} />
                <meshStandardMaterial color="#475569" metalness={0.82} roughness={0.3} />
              </mesh>
              <mesh position={[0, 0.08, 0.048]} rotation={[Math.PI / 2, 0, 0]}>
                <cylinderGeometry args={[0.16, 0.16, 0.015, 16]} />
                <meshStandardMaterial
                  color="#7DD3FC"
                  emissive="#0EA5E9"
                  emissiveIntensity={0.65}
                  roughness={0.18}
                />
              </mesh>
            </group>
          ))}
          {/* Side Spray-Pump Manifold Pipes, Centrifugal Wash Pumps & Pressure Gauges (-Z side) */}
          {[-1.4, 1.4].map((px) => (
            <group key={`wash-pump-${px}`} position={[77.5 + px, 0, 42.22]}>
              {/* Centrifugal stainless pump & electric motor */}
              <mesh position={[0, 0.34, 0]} rotation={[0, 0, Math.PI / 2]}>
                <cylinderGeometry args={[0.18, 0.18, 0.44, 12]} />
                <meshStandardMaterial color="#0284C7" metalness={0.5} roughness={0.36} />
              </mesh>
              {/* Vertical stainless spray-header riser pipe */}
              <mesh position={[0.24, 0.96, 0.12]}>
                <cylinderGeometry args={[0.055, 0.055, 1.24, 10]} />
                <meshStandardMaterial color="#E2E8F0" metalness={0.86} roughness={0.24} />
              </mesh>
              {/* Horizontal elbow into washer spray bar */}
              <mesh position={[0.24, 1.54, 0.24]} rotation={[Math.PI / 2, 0, 0]}>
                <cylinderGeometry args={[0.05, 0.05, 0.28, 10]} />
                <meshStandardMaterial color="#CBD5E1" metalness={0.85} roughness={0.25} />
              </mesh>
              {/* Red isolation valve wheel */}
              <mesh position={[0.24, 0.92, 0.04]}>
                <torusGeometry args={[0.075, 0.015, 8, 14]} />
                <meshStandardMaterial color="#DC2626" roughness={0.4} />
              </mesh>
              {/* Analog spray pressure gauge */}
              <mesh position={[0.24, 1.32, 0.04]} rotation={[Math.PI / 2, 0, 0]}>
                <cylinderGeometry args={[0.085, 0.085, 0.035, 12]} />
                <meshStandardMaterial color="#F8FAFC" roughness={0.3} />
              </mesh>
            </group>
          ))}
          {/* Longitudinal spray manifold header pipe linking both wash zones */}
          <mesh position={[77.5, 1.54, 42.34]} rotation={[0, 0, Math.PI / 2]}>
            <cylinderGeometry args={[0.05, 0.05, 3.2, 10]} />
            <meshStandardMaterial color="#E2E8F0" metalness={0.86} roughness={0.24} />
          </mesh>
          {/* Dirty intake roller conveyor from Door #5 (X=84) */}
          <mesh position={[81.8, 0.85, 43.2]}>
            <boxGeometry args={[3.2, 0.14, 0.95]} />
            <meshStandardMaterial color="#64748B" metalness={0.7} roughness={0.38} />
          </mesh>
          {/* Clean outfeed roller conveyor toward FG Ambient */}
          <mesh position={[73.2, 0.85, 43.2]}>
            <boxGeometry args={[3.0, 0.14, 0.95]} />
            <meshStandardMaterial color="#94A3B8" metalness={0.75} roughness={0.32} />
          </mesh>
          {/* Dirty orange/grey returning crate stacks near Door #5 */}
          {[81.5, 82.6].map((cx, i) => (
            <group key={`dirty-${i}`} position={[cx, 0, 40.6]}>
              <mesh position={[0, 0.08, 0]}>
                <boxGeometry args={[0.8, 0.12, 0.6]} />
                <meshStandardMaterial color="#334155" roughness={0.6} />
              </mesh>
              {[0.28, 0.56, 0.84, 1.12].map((cy, j) => (
                <mesh key={j} position={[0, cy, 0]}>
                  <boxGeometry args={[0.74, 0.24, 0.54]} />
                  <meshStandardMaterial color="#D97706" roughness={0.55} />
                </mesh>
              ))}
            </group>
          ))}
          {/* Clean food-grade blue bread crates stacked on stainless dollies */}
          {[71.4, 72.5, 73.6].map((cx, i) => (
            <group key={`clean-${i}`} position={[cx, 0, 40.4]}>
              <mesh position={[0, 0.08, 0]}>
                <boxGeometry args={[0.8, 0.12, 0.6]} />
                <meshStandardMaterial color="#64748B" metalness={0.6} roughness={0.4} />
              </mesh>
              {[0.28, 0.56, 0.84, 1.12, 1.4].map((cy, j) => (
                <mesh key={j} position={[0, cy, 0]}>
                  <boxGeometry args={[0.74, 0.24, 0.54]} />
                  <meshStandardMaterial color="#0284C7" roughness={0.42} />
                </mesh>
              ))}
            </group>
          ))}
        </group>

        {/* ================= 4. UV DE-BOXING PACKAGING AIRLOCK (X:58..62, Z:36..38) ================= */}
        <group name="uv-deboxing-airlock">
          {/* Stainless roller tunnel bridging Packaging Storage (Z=38..48) into Packing */}
          <mesh position={[59.4, 0.9, 37.8]}>
            <boxGeometry args={[1.6, 0.14, 2.6]} />
            <meshStandardMaterial color="#CBD5E1" metalness={0.8} roughness={0.28} />
          </mesh>
          {/* UV-C Sanitizer Hood Frame */}
          <mesh position={[59.4, 1.75, 37.8]}>
            <boxGeometry args={[1.76, 0.28, 1.5]} />
            <meshStandardMaterial color="#4C1D95" metalness={0.45} roughness={0.35} />
          </mesh>
          {/* Glowing UV-C tube bar */}
          <mesh position={[59.4, 1.58, 37.8]} rotation={[0, 0, Math.PI / 2]}>
            <cylinderGeometry args={[0.04, 0.04, 1.45, 8]} />
            <meshStandardMaterial
              color="#C4B5FD"
              emissive="#8B5CF6"
              emissiveIntensity={2.0}
              toneMapped={false}
            />
          </mesh>
          {/* Clean film rolls inside Packaging Storage (X:53..61, Z:40..46) */}
          {[54.0, 56.2, 58.4].map((rx, i) => (
            <group key={`film-${i}`} position={[rx, 0, 44.8]}>
              <mesh position={[0, 0.1, 0]}>
                <boxGeometry args={[1.2, 0.18, 1.2]} />
                <meshStandardMaterial color="#0284C7" roughness={0.5} />
              </mesh>
              <mesh position={[-0.28, 0.65, 0]}>
                <cylinderGeometry args={[0.24, 0.24, 0.9, 12]} />
                <meshStandardMaterial color="#F8FAFC" roughness={0.32} />
              </mesh>
              <mesh position={[0.28, 0.65, 0]}>
                <cylinderGeometry args={[0.24, 0.24, 0.9, 12]} />
                <meshStandardMaterial color="#E0F2FE" roughness={0.32} />
              </mesh>
            </group>
          ))}
        </group>

        {/* ================= 5. FG AMBIENT CRATE / DOLLY ROUTE LANES (X:76..82, Z:5..18) ================= */}
        <group name="fg-ambient-dolly-lanes">
          {[6.5, 9.2, 12.2, 14.8].map((dz, row) =>
            [77.5, 79.0, 80.5].map((dx, col) => (
              <group key={`dolly-${row}-${col}`} position={[dx, 0, dz]}>
                <mesh position={[0, 0.08, 0]}>
                  <boxGeometry args={[0.82, 0.1, 0.62]} />
                  <meshStandardMaterial color="#475569" metalness={0.65} roughness={0.38} />
                </mesh>
                {[0.26, 0.52, 0.78, 1.04].map((cy, k) => (
                  <mesh key={k} position={[0, cy, 0]}>
                    <boxGeometry args={[0.76, 0.22, 0.56]} />
                    <meshStandardMaterial color={row < 2 ? '#0284C7' : '#0EA5E9'} roughness={0.44} />
                  </mesh>
                ))}
              </group>
            ))
          )}
        </group>
      </StaticMeshBatcher>

      {/* Crisp Equipment Signage */}
      {showLabels && (
        <group name="v2-process-labels">
          <mesh position={[-4.65, 6.4, 3.9]} rotation={[0, -Math.PI / 2, 0]}>
            <planeGeometry args={[3.4, 0.85]} />
            <meshBasicMaterial map={siloTex} />
          </mesh>
          <mesh position={[77.5, 2.3, 44.0]}>
            <planeGeometry args={[2.8, 0.64]} />
            <meshBasicMaterial map={crateWashTex} />
          </mesh>
          <mesh position={[59.4, 2.25, 37.02]}>
            <planeGeometry args={[2.4, 0.55]} />
            <meshBasicMaterial map={uvAirlockTex} />
          </mesh>
        </group>
      )}
    </group>
  );
}
