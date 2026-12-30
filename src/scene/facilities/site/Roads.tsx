import { useMemo } from 'react';
import { MASTERPLAN } from '../../../config/masterplan';
import { useBakeryStore } from '../../../store';
import { StaticMeshBatcher } from '../../StaticMeshBatcher';
import { getAsphaltPbr } from '../../pbrTextures';
import { getLabelTexture } from '../sceneTextures';

/**
 * International Campus Logistics Roads, Aprons, North-South 60T Weighbridge & Front Drop-off Lay-by.
 * Strictly segregates Heavy Logistics (West/North/East) from Front Staff/Visitor Campus (South Z>60).
 */
export function SiteRoads() {
  const showLabels = useBakeryStore((s) => s.layers.labels);
  const L = MASTERPLAN.logistics;
  const WB = L.weighbridge;
  const rampAngleX = Math.atan2(WB.deckHeightY, WB.rampLengthZ);
  const asphaltPbr = useMemo(() => getAsphaltPbr(18, 18), []);

  const dockTextures = useMemo(() => {
    const rm = MASTERPLAN.docks.rm.map((d) => ({
      ...d,
      tex: getLabelTexture(d.label, d.sub, {
        bg: '#1E293B',
        fg: '#FACC15',
        subFg: '#E2E8F0',
        width: 256,
        height: 76,
        fontSize: 28,
        subFontSize: 16,
      }),
    }));
    const fg = MASTERPLAN.docks.fg.map((d) => ({
      ...d,
      tex: getLabelTexture(d.label, d.sub, {
        bg: d.id === 'dock-fg-5' ? '#9A3412' : '#0F4C81',
        fg: '#FFFFFF',
        subFg: '#BAE6FD',
        width: 256,
        height: 76,
        fontSize: 26,
        subFontSize: 15,
      }),
    }));
    return { rm, fg };
  }, []);

  const wbSignTex = useMemo(
    () =>
      getLabelTexture('JEMBATAN TIMBANG 60 T', 'MASUK / KELUAR · INTERLOCK LAMPU', {
        bg: '#0F172A',
        fg: '#4ADE80',
        subFg: '#E2E8F0',
        border: '#22C55E',
        width: 384,
        height: 84,
        fontSize: 24,
        subFontSize: 15,
      }),
    []
  );

  const busTex = useMemo(
    () =>
      getLabelTexture('DROP-OFF BUS & SHUTTLE', 'HALTE KARYAWAN · BEBAS TRUK', {
        bg: '#0369A1',
        fg: '#FFFFFF',
        subFg: '#E0F2FE',
        width: 360,
        height: 76,
        fontSize: 24,
        subFontSize: 15,
      }),
    []
  );

  return (
    <group name="site-roads-and-weighbridge">
      <StaticMeshBatcher name="batched-site-roads">
        {/* ================= LOGISTICS RING ASPHALT (ZERO TRUCKS AT Z > 48) ================= */}
        {/* West RM Apron + Gate Approach (X: -52..0, Z: -13..46) */}
        <mesh position={[-26, -0.02, 16.5]} receiveShadow>
          <boxGeometry args={[52, 0.04, 59]} />
          <meshStandardMaterial
            map={asphaltPbr.map}
            bumpMap={asphaltPbr.bumpMap}
            bumpScale={0.025}
            roughnessMap={asphaltPbr.roughnessMap}
            roughness={0.92}
          />
        </mesh>

        {/* North Service & Fire-Access 2-Way Ring Road (X: -50..116, Z: -13..-3) */}
        <mesh position={[33, -0.02, -8.0]} receiveShadow>
          <boxGeometry args={[166, 0.04, 10.0]} />
          <meshStandardMaterial
            map={asphaltPbr.map}
            bumpMap={asphaltPbr.bumpMap}
            bumpScale={0.025}
            roughnessMap={asphaltPbr.roughnessMap}
            roughness={0.92}
          />
        </mesh>

        {/* East FG 32 m Wide Apron (X: 84..116, Z: -13..48) */}
        <mesh position={[100, -0.02, 17.5]} receiveShadow>
          <boxGeometry args={[32, 0.04, 61]} />
          <meshStandardMaterial
            map={asphaltPbr.map}
            bumpMap={asphaltPbr.bumpMap}
            bumpScale={0.025}
            roughnessMap={asphaltPbr.roughnessMap}
            roughness={0.92}
          />
        </mesh>

        {/* Yellow Centerline & Lane Dividers along North 2-Way Service Road (Z = -8.0) */}
        <mesh position={[33, 0.008, -8.0]}>
          <boxGeometry args={[144, 0.01, 0.16]} />
          <meshStandardMaterial color="#FACC15" roughness={0.6} />
        </mesh>
        {/* Solid white edge stripes on North road */}
        <mesh position={[33, 0.008, -12.0]}>
          <boxGeometry args={[152, 0.01, 0.14]} />
          <meshStandardMaterial color="#F8FAFC" roughness={0.6} />
        </mesh>
        <mesh position={[33, 0.008, -4.0]}>
          <boxGeometry args={[152, 0.01, 0.14]} />
          <meshStandardMaterial color="#F8FAFC" roughness={0.6} />
        </mesh>

        {/* West Logistics Gate IN/OUT Lane Divider (24 m unobstructed entry staging to X = -28) */}
        <mesh position={[-42, 0.008, 34.0]}>
          <boxGeometry args={[18, 0.01, 0.18]} />
          <meshStandardMaterial color="#FACC15" roughness={0.6} />
        </mesh>
        {/* Entry staging centerline leading East from West Gate toward N-S Weighbridge turn */}
        <mesh position={[-42.5, 0.008, 30.5]}>
          <boxGeometry args={[17, 0.01, 0.14]} />
          <meshStandardMaterial color="#F8FAFC" roughness={0.6} />
        </mesh>

        {/* Dock Bay Guide Stripes — West RM x3 & East FG x5 */}
        {MASTERPLAN.docks.rm.map((d) => (
          <group key={d.id} position={[-6.5, 0.008, d.z]}>
            <mesh position={[0, 0, -2.1]}>
              <boxGeometry args={[13.0, 0.01, 0.15]} />
              <meshStandardMaterial color="#FACC15" roughness={0.55} />
            </mesh>
            <mesh position={[0, 0, 2.1]}>
              <boxGeometry args={[13.0, 0.01, 0.15]} />
              <meshStandardMaterial color="#FACC15" roughness={0.55} />
            </mesh>
            {/* Dock bumper pads & canopy (4 m projection) */}
            <mesh position={[4.5, 4.1, 0]}>
              <boxGeometry args={[4.0, 0.16, 4.8]} />
              <meshStandardMaterial color="#475569" metalness={0.55} roughness={0.4} />
            </mesh>
          </group>
        ))}

        {MASTERPLAN.docks.fg.map((d) => (
          <group key={d.id} position={[90.5, 0.008, d.z]}>
            <mesh position={[0, 0, -2.0]}>
              <boxGeometry args={[13.0, 0.01, 0.15]} />
              <meshStandardMaterial color={d.id === 'dock-fg-5' ? '#FB923C' : '#38BDF8'} roughness={0.55} />
            </mesh>
            <mesh position={[0, 0, 2.0]}>
              <boxGeometry args={[13.0, 0.01, 0.15]} />
              <meshStandardMaterial color={d.id === 'dock-fg-5' ? '#FB923C' : '#38BDF8'} roughness={0.55} />
            </mesh>
            {/* Cold-seal dock canopy */}
            <mesh position={[-4.5, 4.1, 0]}>
              <boxGeometry args={[4.0, 0.16, 4.6]} />
              <meshStandardMaterial color="#334155" metalness={0.55} roughness={0.4} />
            </mesh>
          </group>
        ))}

        {/* ================= 60-TON NORTH-SOUTH WEIGHBRIDGE BAY (X = -28.0, Z = 1..19) ================= */}
        <group name="weighbridge-60t" position={[WB.centerX, 0, WB.centerZ]}>
          {/* Steel deck platform (North-South: 3.6 m wide X, 18.0 m long Z) */}
          <mesh position={[0, WB.deckHeightY / 2, 0]}>
            <boxGeometry args={[WB.deckWidthX, WB.deckHeightY, WB.deckLengthZ]} />
            <meshStandardMaterial color="#475569" metalness={0.72} roughness={0.38} />
          </mesh>
          {/* Yellow/black safety side curbs along West & East edges */}
          {[-WB.deckWidthX / 2 - 0.12, WB.deckWidthX / 2 + 0.12].map((cx, i) => (
            <group key={i} position={[cx, WB.deckHeightY + 0.09, 0]}>
              <mesh>
                <boxGeometry args={[0.22, 0.18, WB.deckLengthZ]} />
                <meshStandardMaterial color="#FACC15" roughness={0.48} />
              </mesh>
              {[-8.0, -6.0, -4.0, -2.0, 0.0, 2.0, 4.0, 6.0, 8.0].map((sz, j) => (
                <mesh key={j} position={[0, 0.006, sz]}>
                  <boxGeometry args={[0.23, 0.182, 0.9]} />
                  <meshStandardMaterial color="#0F172A" roughness={0.55} />
                </mesh>
              ))}
            </group>
          ))}
          {/* South inclined concrete ramp (Z = +9..+11 local -> world Z = 19..21, climbs Northbound) */}
          <mesh
            position={[0, WB.deckHeightY / 2 - 0.05, WB.deckLengthZ / 2 + WB.rampLengthZ / 2]}
            rotation={[rampAngleX, 0, 0]}
          >
            <boxGeometry args={[WB.deckWidthX, 0.14, WB.rampLengthZ]} />
            <meshStandardMaterial color="#94A3B8" roughness={0.85} />
          </mesh>
          {/* North inclined concrete ramp (Z = -11..-9 local -> world Z = -1..1, descends Northbound) */}
          <mesh
            position={[0, WB.deckHeightY / 2 - 0.05, -WB.deckLengthZ / 2 - WB.rampLengthZ / 2]}
            rotation={[-rampAngleX, 0, 0]}
          >
            <boxGeometry args={[WB.deckWidthX, 0.14, WB.rampLengthZ]} />
            <meshStandardMaterial color="#94A3B8" roughness={0.85} />
          </mesh>
          {/* North-South Weighbridge Bay lane guide markings (South approach & North exit) */}
          {[-WB.deckWidthX / 2 - 0.15, WB.deckWidthX / 2 + 0.15].map((gx, i) => (
            <group key={i}>
              <mesh position={[gx, 0.008, WB.deckLengthZ / 2 + WB.rampLengthZ + 3.2]}>
                <boxGeometry args={[0.14, 0.01, 5.6]} />
                <meshStandardMaterial color="#FACC15" roughness={0.55} />
              </mesh>
              <mesh position={[gx, 0.008, -WB.deckLengthZ / 2 - WB.rampLengthZ - 2.6]}>
                <boxGeometry args={[0.14, 0.01, 4.4]} />
                <meshStandardMaterial color="#F8FAFC" roughness={0.55} />
              </mesh>
            </group>
          ))}
        </group>

        {/* Pos Timbang Cabin & Traffic Interlock Light (West of scale at [-32.8, 0, 10.0], facing East +X) */}
        <group name="weighbridge-booth" position={WB.boothPos}>
          <mesh position={[0, 1.45, 0]}>
            <boxGeometry args={[2.6, 2.9, 3.4]} />
            <meshStandardMaterial color="#F1F5F9" roughness={0.48} />
          </mesh>
          <mesh position={[0, 2.98, 0]}>
            <boxGeometry args={[3.2, 0.18, 4.0]} />
            <meshStandardMaterial color="#1E3A5F" roughness={0.4} />
          </mesh>
          {/* Observation window facing East (+X) toward the North-South weighbridge deck */}
          <mesh position={[1.32, 1.75, 0]}>
            <boxGeometry args={[0.06, 1.0, 2.5]} />
            <meshStandardMaterial color="#38BDF8" roughness={0.18} metalness={0.4} />
          </mesh>
          {/* Traffic interlock signal post on SE corner of booth */}
          <mesh position={[1.45, 1.5, 1.6]}>
            <cylinderGeometry args={[0.06, 0.06, 3.0, 8]} />
            <meshStandardMaterial color="#334155" metalness={0.6} roughness={0.4} />
          </mesh>
          <mesh position={[1.45, 2.75, 1.6]}>
            <boxGeometry args={[0.24, 0.56, 0.24]} />
            <meshStandardMaterial color="#0F172A" roughness={0.5} />
          </mesh>
          <mesh position={[1.45, 2.64, 1.73]}>
            <boxGeometry args={[0.12, 0.12, 0.04]} />
            <meshStandardMaterial color="#22C55E" emissive="#22C55E" emissiveIntensity={0.6} />
          </mesh>
        </group>

        {/* ================= FRONT STAFF / VISITOR DRIVEWAY & BUS DROP-OFF (Z: 61..100) ================= */}
        {/* South Main Gate Approach Boulevard (X: 30..54, Z: 66..100) */}
        <mesh position={[42, -0.02, 83]} receiveShadow>
          <boxGeometry args={[24, 0.04, 34]} />
          <meshStandardMaterial
            map={asphaltPbr.map}
            bumpMap={asphaltPbr.bumpMap}
            bumpScale={0.022}
            roughnessMap={asphaltPbr.roughnessMap}
            color="#CBD5E1"
            roughness={0.88}
          />
        </mesh>
        {/* Cross Driveway linking South Boulevard into Moto Parking (West) & Car Parking (East) */}
        <mesh position={[42, -0.02, 74.5]} receiveShadow>
          <boxGeometry args={[108, 0.04, 6.2]} />
          <meshStandardMaterial
            map={asphaltPbr.map}
            bumpMap={asphaltPbr.bumpMap}
            bumpScale={0.022}
            roughnessMap={asphaltPbr.roughnessMap}
            color="#CBD5E1"
            roughness={0.88}
          />
        </mesh>
        {/* Bus / Shuttle Drop-Off Lay-By & Canopy right in front of Lobby (Z: 62.5..66.7) */}
        <mesh position={[42, -0.015, 64.6]} receiveShadow>
          <boxGeometry args={[32, 0.04, 4.4]} />
          <meshStandardMaterial color="#64748B" roughness={0.85} />
        </mesh>
        {/* Covered Bus Shelter & Walk Canopy connecting Drop-off to Lobby Door (X=42, Z=60) */}
        <mesh position={[42, 3.1, 61.6]}>
          <boxGeometry args={[10.5, 0.18, 3.6]} />
          <meshStandardMaterial color="#0F4C81" metalness={0.45} roughness={0.35} />
        </mesh>
        {[37.2, 46.8].map((px, idx) => (
          <mesh key={idx} position={[px, 1.55, 63.0]}>
            <cylinderGeometry args={[0.12, 0.12, 3.1, 10]} />
            <meshStandardMaterial color="#CBD5E1" metalness={0.75} roughness={0.3} />
          </mesh>
        ))}
      </StaticMeshBatcher>

      {/* Road & Dock Signage */}
      {showLabels && (
        <group name="site-road-labels">
          {dockTextures.rm.map((d) => (
            <mesh key={d.id} position={[-0.22, 4.2, d.z]} rotation={[0, -Math.PI / 2, 0]}>
              <planeGeometry args={[2.5, 0.74]} />
              <meshBasicMaterial map={d.tex} />
            </mesh>
          ))}
          {dockTextures.fg.map((d) => (
            <mesh key={d.id} position={[84.22, 4.2, d.z]} rotation={[0, Math.PI / 2, 0]}>
              <planeGeometry args={[2.5, 0.74]} />
              <meshBasicMaterial map={d.tex} />
            </mesh>
          ))}
          <mesh
            position={[WB.boothPos[0] + 1.55, 3.55, WB.boothPos[2]]}
            rotation={[0, Math.PI / 2, 0]}
          >
            <planeGeometry args={[3.4, 0.76]} />
            <meshBasicMaterial map={wbSignTex} />
          </mesh>
          <mesh position={[42, 3.55, 63.45]}>
            <planeGeometry args={[3.8, 0.8]} />
            <meshBasicMaterial map={busTex} />
          </mesh>
        </group>
      )}
    </group>
  );
}
