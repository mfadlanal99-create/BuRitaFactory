import { useMemo } from 'react';
import { MASTERPLAN } from '../../config/masterplan';
import { useBakeryStore } from '../../store';
import { StaticMeshBatcher } from '../StaticMeshBatcher';
import { getLabelTexture } from './sceneTextures';

const H_F2 = MASTERPLAN.building.heights.amenityFloor2Y; // 3.4 m
const FLOOR2_HMR_REV = Date.now();

/**
 * Revit-grade Ergonomic Swivel Office Chair:
 * 5-star aluminum spider base + casters, pneumatic gas-lift column,
 * contoured seat cushion, T-armrests, lumbar mesh backrest, optional headrest.
 */
function ErgonomicOfficeChair({
  position,
  rotationY = 0,
  seatColor = '#1E293B',
  backColor = '#334155',
  executive = false,
}: {
  position: [number, number, number];
  rotationY?: number;
  seatColor?: string;
  backColor?: string;
  executive?: boolean;
}) {
  const starAngles = [0, 1, 2, 3, 4].map((i) => (i * Math.PI * 2) / 5);
  return (
    <group position={position} rotation={[0, rotationY, 0]}>
      {/* 5-star aluminum caster base */}
      <mesh position={[0, 0.08, 0]}>
        <cylinderGeometry args={[0.045, 0.05, 0.06, 8]} />
        <meshStandardMaterial color="#94A3B8" metalness={0.78} roughness={0.28} />
      </mesh>
      {starAngles.map((ang, i) => (
        <group key={i} rotation={[0, ang, 0]}>
          <mesh position={[0, 0.065, 0.14]} rotation={[0.12, 0, 0]}>
            <boxGeometry args={[0.032, 0.024, 0.28]} />
            <meshStandardMaterial color="#94A3B8" metalness={0.78} roughness={0.28} />
          </mesh>
          {/* Dual-wheel caster */}
          <mesh position={[0, 0.026, 0.265]} rotation={[0, 0, Math.PI / 2]}>
            <cylinderGeometry args={[0.025, 0.025, 0.036, 6]} />
            <meshStandardMaterial color="#0F172A" roughness={0.65} />
          </mesh>
        </group>
      ))}
      {/* Chrome pneumatic gas-lift column */}
      <mesh position={[0, 0.24, 0]}>
        <cylinderGeometry args={[0.024, 0.028, 0.3, 8]} />
        <meshStandardMaterial color="#CBD5E1" metalness={0.85} roughness={0.2} />
      </mesh>
      {/* Under-seat tilt control housing */}
      <mesh position={[0, 0.405, -0.01]}>
        <boxGeometry args={[0.18, 0.05, 0.22]} />
        <meshStandardMaterial color="#0F172A" roughness={0.55} />
      </mesh>
      {/* Contoured cushioned seat pan */}
      <mesh position={[0, 0.455, 0.01]}>
        <boxGeometry args={[0.48, 0.065, 0.45]} />
        <meshStandardMaterial color={seatColor} roughness={0.68} />
      </mesh>
      {/* Front waterfall seat lip */}
      <mesh position={[0, 0.45, 0.23]} rotation={[0, 0, Math.PI / 2]}>
        <cylinderGeometry args={[0.032, 0.032, 0.47, 8]} />
        <meshStandardMaterial color={seatColor} roughness={0.68} />
      </mesh>
      {/* Left & Right T-Armrests */}
      {[-0.265, 0.265].map((ax, ai) => (
        <group key={ai} position={[ax, 0, 0.01]}>
          <mesh position={[0, 0.54, -0.02]}>
            <boxGeometry args={[0.032, 0.19, 0.04]} />
            <meshStandardMaterial color="#475569" metalness={0.65} roughness={0.35} />
          </mesh>
          <mesh position={[0, 0.64, 0.01]}>
            <boxGeometry args={[0.062, 0.028, 0.26]} />
            <meshStandardMaterial color="#0F172A" roughness={0.55} />
          </mesh>
        </group>
      ))}
      {/* Backrest spine + slightly reclined ergonomic mesh/leather backrest */}
      <mesh position={[0, 0.52, -0.22]} rotation={[-0.25, 0, 0]}>
        <boxGeometry args={[0.1, 0.22, 0.04]} />
        <meshStandardMaterial color="#334155" metalness={0.5} roughness={0.4} />
      </mesh>
      <group position={[0, executive ? 0.82 : 0.76, -0.235]} rotation={[-0.1, 0, 0]}>
        {/* Outer polymer/aluminum frame */}
        <mesh>
          <boxGeometry args={[0.47, executive ? 0.66 : 0.54, 0.036]} />
          <meshStandardMaterial color="#1E293B" roughness={0.5} />
        </mesh>
        {/* Inner breathable mesh / leather pad */}
        <mesh position={[0, 0, 0.015]}>
          <boxGeometry args={[0.41, executive ? 0.58 : 0.46, 0.026]} />
          <meshStandardMaterial color={backColor} roughness={0.72} />
        </mesh>
        {/* Adjustable lumbar bar */}
        <mesh position={[0, -0.1, 0.025]}>
          <boxGeometry args={[0.38, 0.07, 0.024]} />
          <meshStandardMaterial color="#475569" roughness={0.6} />
        </mesh>
      </group>
      {/* Executive headrest */}
      {executive && (
        <mesh position={[0, 1.22, -0.27]} rotation={[0.08, 0, 0]}>
          <boxGeometry args={[0.32, 0.14, 0.065]} />
          <meshStandardMaterial color={seatColor} roughness={0.55} />
        </mesh>
      )}
    </group>
  );
}

/**
 * Revit-grade Document & Archive Cabinets (`Lemari Dokumen`):
 * - `glass_bookshelf`: Full-height walnut/charcoal archive cabinet with glass doors & colorful ordner ring binders
 * - `steel_4drawer`: Powder-coated 4-drawer vertical steel filing cabinet with chrome handles & index cards
 * - `low_credenza`: Architectural low-height credenza with oak top & hinged doors
 */
function DocumentCabinet({
  position,
  rotationY = 0,
  variant = 'glass_bookshelf',
}: {
  position: [number, number, number];
  rotationY?: number;
  variant?: 'glass_bookshelf' | 'steel_4drawer' | 'low_credenza';
}) {
  if (variant === 'steel_4drawer') {
    return (
      <group position={position} rotation={[0, rotationY, 0]}>
        {/* Recessed toe-kick */}
        <mesh position={[0, 0.03, 0]}>
          <boxGeometry args={[0.46, 0.06, 0.56]} />
          <meshStandardMaterial color="#475569" metalness={0.5} roughness={0.45} />
        </mesh>
        {/* Main powder-coated steel body */}
        <mesh position={[0, 0.69, 0]}>
          <boxGeometry args={[0.5, 1.28, 0.6]} />
          <meshStandardMaterial color="#CBD5E1" metalness={0.35} roughness={0.38} />
        </mesh>
        {/* 4 recessed drawer fronts + chrome pull handles + white label holders */}
        {[0.21, 0.52, 0.83, 1.14].map((dy, di) => (
          <group key={di} position={[0, dy, 0.305]}>
            <mesh>
              <boxGeometry args={[0.44, 0.275, 0.018]} />
              <meshStandardMaterial color="#E2E8F0" metalness={0.25} roughness={0.34} />
            </mesh>
            {/* Chrome handle bar */}
            <mesh position={[0, 0.045, 0.018]}>
              <boxGeometry args={[0.14, 0.018, 0.018]} />
              <meshStandardMaterial color="#64748B" metalness={0.82} roughness={0.22} />
            </mesh>
            {/* Index card label frame */}
            <mesh position={[0, -0.02, 0.012]}>
              <boxGeometry args={[0.1, 0.048, 0.006]} />
              <meshStandardMaterial color="#FFFFFF" roughness={0.4} />
            </mesh>
          </group>
        ))}
        {/* Top central lock cylinder */}
        <mesh position={[0.17, 1.28, 0.308]} rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.014, 0.014, 0.014, 8]} />
          <meshStandardMaterial color="#94A3B8" metalness={0.85} roughness={0.2} />
        </mesh>
      </group>
    );
  }

  if (variant === 'low_credenza') {
    return (
      <group position={position} rotation={[0, rotationY, 0]}>
        {/* Recessed plinth */}
        <mesh position={[0, 0.04, 0]}>
          <boxGeometry args={[2.12, 0.08, 0.44]} />
          <meshStandardMaterial color="#1E293B" roughness={0.5} />
        </mesh>
        {/* Main cabinet carcass */}
        <mesh position={[0, 0.45, 0]}>
          <boxGeometry args={[2.2, 0.74, 0.48]} />
          <meshStandardMaterial color="#F1F5F9" roughness={0.4} />
        </mesh>
        {/* Beveled light-oak top */}
        <mesh position={[0, 0.84, 0.01]}>
          <boxGeometry args={[2.24, 0.045, 0.52]} />
          <meshStandardMaterial color="#B47B44" roughness={0.45} />
        </mesh>
        {/* 4 cabinet doors + stainless vertical pulls */}
        {[-0.81, -0.27, 0.27, 0.81].map((dx, di) => (
          <group key={di} position={[dx, 0.45, 0.246]}>
            <mesh>
              <boxGeometry args={[0.51, 0.69, 0.016]} />
              <meshStandardMaterial color="#FFFFFF" roughness={0.35} />
            </mesh>
            <mesh position={[di % 2 === 0 ? 0.19 : -0.19, 0.14, 0.018]}>
              <boxGeometry args={[0.016, 0.16, 0.018]} />
              <meshStandardMaterial color="#64748B" metalness={0.85} roughness={0.22} />
            </mesh>
          </group>
        ))}
        {/* Stacked document tray on top */}
        <mesh position={[-0.65, 0.91, 0]}>
          <boxGeometry args={[0.34, 0.09, 0.26]} />
          <meshStandardMaterial color="#334155" roughness={0.5} />
        </mesh>
        <mesh position={[-0.65, 0.96, 0]}>
          <boxGeometry args={[0.28, 0.03, 0.21]} />
          <meshStandardMaterial color="#FFFFFF" roughness={0.4} />
        </mesh>
      </group>
    );
  }

  // Default: `glass_bookshelf` — Full-height Revit Archive / Document Cabinet with colored ordner binders
  const binderColors = ['#1D4ED8', '#DC2626', '#059669', '#D97706', '#0284C7', '#475569', '#7C3AED'];
  return (
    <group position={position} rotation={[0, rotationY, 0]}>
      {/* Recessed toe-kick */}
      <mesh position={[0, 0.04, 0]}>
        <boxGeometry args={[1.14, 0.08, 0.42]} />
        <meshStandardMaterial color="#1E293B" roughness={0.55} />
      </mesh>
      {/* Back panel + Left & Right side cheeks + Top cornice */}
      <mesh position={[0, 1.06, -0.21]}>
        <boxGeometry args={[1.2, 1.98, 0.03]} />
        <meshStandardMaterial color="#3F2E21" roughness={0.48} />
      </mesh>
      {[-0.585, 0.585].map((sx, si) => (
        <mesh key={si} position={[sx, 1.06, 0]}>
          <boxGeometry args={[0.035, 1.98, 0.46]} />
          <meshStandardMaterial color="#3F2E21" roughness={0.48} />
        </mesh>
      ))}
      <mesh position={[0, 2.06, 0.01]}>
        <boxGeometry args={[1.24, 0.05, 0.49]} />
        <meshStandardMaterial color="#2D2016" roughness={0.44} />
      </mesh>
      {/* Lower solid storage section (Y = 0.08..0.76) with twin doors & handles */}
      <mesh position={[0, 0.42, 0.01]}>
        <boxGeometry args={[1.14, 0.68, 0.42]} />
        <meshStandardMaterial color="#3F2E21" roughness={0.46} />
      </mesh>
      {[-0.285, 0.285].map((dx, di) => (
        <group key={di} position={[dx, 0.42, 0.228]}>
          <mesh>
            <boxGeometry args={[0.55, 0.64, 0.018]} />
            <meshStandardMaterial color="#523A28" roughness={0.42} />
          </mesh>
          <mesh position={[di === 0 ? 0.21 : -0.21, 0.14, 0.02]}>
            <boxGeometry args={[0.016, 0.16, 0.02]} />
            <meshStandardMaterial color="#CBD5E1" metalness={0.85} roughness={0.22} />
          </mesh>
        </group>
      ))}
      {/* 3 Upper interior shelves (Y = 0.78, 1.20, 1.62) filled with vertical ordner ring binders */}
      {[0.78, 1.2, 1.62].map((sy, si) => (
        <group key={si} position={[0, sy, 0]}>
          <mesh>
            <boxGeometry args={[1.14, 0.03, 0.4]} />
            <meshStandardMaterial color="#523A28" roughness={0.48} />
          </mesh>
          {/* Row of colorful ordner ring binders on each shelf */}
          {[-0.46, -0.36, -0.26, -0.16, -0.06, 0.08, 0.18, 0.28, 0.38].map((bx, bi) => {
            const col = binderColors[(si * 3 + bi) % binderColors.length];
            return (
              <group key={bi} position={[bx, 0.165, 0.02]}>
                <mesh>
                  <boxGeometry args={[0.072, 0.3, 0.28]} />
                  <meshStandardMaterial color={col} roughness={0.55} />
                </mesh>
                {/* White spine index patch */}
                <mesh position={[0, 0.05, 0.143]}>
                  <boxGeometry args={[0.05, 0.09, 0.005]} />
                  <meshStandardMaterial color="#F8FAFC" roughness={0.4} />
                </mesh>
              </group>
            );
          })}
        </group>
      ))}
      {/* Twin aluminum-framed glass upper doors + vertical stainless handles */}
      {[-0.29, 0.29].map((gx, gi) => (
        <group key={gi} position={[gx, 1.4, 0.23]}>
          {/* Glass pane */}
          <mesh>
            <boxGeometry args={[0.52, 1.22, 0.012]} />
            <meshStandardMaterial color="#BAE6FD" transparent opacity={0.22} roughness={0.08} depthWrite={false} />
          </mesh>
          {/* Perimeter aluminum frame stiles & rails */}
          <mesh position={[-0.27, 0, 0]}>
            <boxGeometry args={[0.026, 1.26, 0.022]} />
            <meshStandardMaterial color="#334155" metalness={0.75} roughness={0.3} />
          </mesh>
          <mesh position={[0.27, 0, 0]}>
            <boxGeometry args={[0.026, 1.26, 0.022]} />
            <meshStandardMaterial color="#334155" metalness={0.75} roughness={0.3} />
          </mesh>
          <mesh position={[0, 0.618, 0]}>
            <boxGeometry args={[0.56, 0.026, 0.022]} />
            <meshStandardMaterial color="#334155" metalness={0.75} roughness={0.3} />
          </mesh>
          <mesh position={[0, -0.618, 0]}>
            <boxGeometry args={[0.56, 0.026, 0.022]} />
            <meshStandardMaterial color="#334155" metalness={0.75} roughness={0.3} />
          </mesh>
          {/* Stainless door handle */}
          <mesh position={[gi === 0 ? 0.22 : -0.22, -0.18, 0.024]}>
            <boxGeometry args={[0.016, 0.22, 0.022]} />
            <meshStandardMaterial color="#E2E8F0" metalness={0.88} roughness={0.2} />
          </mesh>
        </group>
      ))}
    </group>
  );
}

/**
 * Revit-grade Wall-Mounted Split AC Indoor Unit (`AC Split Dinding`):
 * Stepped pearl-white ABS fascia, dark discharge slot with angled swing louver,
 * digital LED temperature indicator, and top PVC refrigerant conduit into ceiling plenum.
 */
function WallSplitAC({
  position,
  rotationY = 0,
}: {
  position: [number, number, number];
  rotationY?: number;
}) {
  return (
    <group position={position} rotation={[0, rotationY, 0]}>
      {/* Wall mounting backplate */}
      <mesh position={[0, 0, 0.012]}>
        <boxGeometry args={[1.04, 0.3, 0.024]} />
        <meshStandardMaterial color="#CBD5E1" roughness={0.4} />
      </mesh>
      {/* Main pearl-white ABS indoor chassis */}
      <mesh position={[0, 0.02, 0.12]}>
        <boxGeometry args={[1.08, 0.27, 0.22]} />
        <meshStandardMaterial color="#F8FAFC" roughness={0.24} metalness={0.08} />
      </mesh>
      {/* Stepped curved lower front fascia */}
      <mesh position={[0, -0.04, 0.23]} rotation={[0.14, 0, 0]}>
        <boxGeometry args={[1.06, 0.18, 0.028]} />
        <meshStandardMaterial color="#FFFFFF" roughness={0.2} />
      </mesh>
      {/* Subtle silver trim accent strip */}
      <mesh position={[0, 0.055, 0.238]}>
        <boxGeometry args={[1.06, 0.014, 0.008]} />
        <meshStandardMaterial color="#94A3B8" metalness={0.82} roughness={0.22} />
      </mesh>
      {/* Dark recessed air outlet diffuser */}
      <mesh position={[0, -0.105, 0.175]}>
        <boxGeometry args={[0.94, 0.052, 0.09]} />
        <meshStandardMaterial color="#1E293B" roughness={0.6} />
      </mesh>
      {/* Motorized angled horizontal swing louver blade */}
      <mesh position={[0, -0.125, 0.215]} rotation={[0.45, 0, 0]}>
        <boxGeometry args={[0.92, 0.012, 0.055]} />
        <meshStandardMaterial color="#E2E8F0" roughness={0.28} />
      </mesh>
      {/* Digital LED temp display (23°C) + power LED */}
      <mesh position={[0.34, 0.02, 0.242]}>
        <boxGeometry args={[0.095, 0.036, 0.006]} />
        <meshStandardMaterial color="#0F172A" emissive="#38BDF8" emissiveIntensity={1.1} />
      </mesh>
      <mesh position={[0.42, 0.02, 0.242]}>
        <boxGeometry args={[0.014, 0.014, 0.006]} />
        <meshStandardMaterial color="#10B981" emissive="#10B981" emissiveIntensity={1.4} />
      </mesh>
      {/* Side PVC refrigerant + condensate trunking rising into ceiling plenum */}
      <mesh position={[0.58, 0.18, 0.045]}>
        <boxGeometry args={[0.065, 0.56, 0.055]} />
        <meshStandardMaterial color="#E2E8F0" roughness={0.42} />
      </mesh>
    </group>
  );
}

/**
 * Revit-grade Standing Hot/Cold Water Dispenser (`Dispenser Air`):
 * Brushed silver/white tower, recessed alcove, drip-tray grate, 3 color-coded taps,
 * translucent 19L polycarbonate water gallon, side paper-cup dispenser & waste bin.
 */
function WaterDispenser({
  position,
  rotationY = 0,
}: {
  position: [number, number, number];
  rotationY?: number;
}) {
  return (
    <group position={position} rotation={[0, rotationY, 0]}>
      {/* Main dispenser tower body */}
      <mesh position={[0, 0.51, 0]}>
        <boxGeometry args={[0.36, 1.02, 0.36]} />
        <meshStandardMaterial color="#F8FAFC" roughness={0.28} metalness={0.12} />
      </mesh>
      {/* Lower brushed-stainless storage cabinet door */}
      <mesh position={[0, 0.26, 0.182]}>
        <boxGeometry args={[0.32, 0.44, 0.014]} />
        <meshStandardMaterial color="#CBD5E1" metalness={0.65} roughness={0.3} />
      </mesh>
      {/* Recessed dark dispensing alcove */}
      <mesh position={[0, 0.72, 0.145]}>
        <boxGeometry args={[0.28, 0.3, 0.09]} />
        <meshStandardMaterial color="#1E293B" roughness={0.5} />
      </mesh>
      {/* Removable stainless drip-tray grate */}
      <mesh position={[0, 0.585, 0.185]}>
        <boxGeometry args={[0.28, 0.025, 0.09]} />
        <meshStandardMaterial color="#94A3B8" metalness={0.8} roughness={0.25} />
      </mesh>
      {/* 3 Color-coded push taps (Red=Hot, Green=Normal, Blue=Cold) */}
      {[
        { x: -0.075, color: '#EF4444' },
        { x: 0, color: '#10B981' },
        { x: 0.075, color: '#0284C7' },
      ].map((tap, ti) => (
        <group key={ti} position={[tap.x, 0.81, 0.182]}>
          <mesh>
            <boxGeometry args={[0.036, 0.055, 0.024]} />
            <meshStandardMaterial color={tap.color} roughness={0.35} />
          </mesh>
          <mesh position={[0, -0.032, 0.004]}>
            <cylinderGeometry args={[0.008, 0.008, 0.025, 8]} />
            <meshStandardMaterial color="#E2E8F0" metalness={0.7} roughness={0.25} />
          </mesh>
        </group>
      ))}
      {/* Top gallon collar ring */}
      <mesh position={[0, 1.035, 0]}>
        <cylinderGeometry args={[0.14, 0.155, 0.04, 14]} />
        <meshStandardMaterial color="#334155" roughness={0.4} />
      </mesh>
      {/* 19L translucent polycarbonate water gallon (shoulder + body + water inside) */}
      <mesh position={[0, 1.11, 0]}>
        <cylinderGeometry args={[0.145, 0.09, 0.12, 14]} />
        <meshStandardMaterial color="#38BDF8" transparent opacity={0.45} roughness={0.1} />
      </mesh>
      <mesh position={[0, 1.32, 0]}>
        <cylinderGeometry args={[0.145, 0.145, 0.32, 14]} />
        <meshStandardMaterial color="#38BDF8" transparent opacity={0.42} roughness={0.1} />
      </mesh>
      {/* Inner water level */}
      <mesh position={[0, 1.24, 0]}>
        <cylinderGeometry args={[0.132, 0.132, 0.2, 12]} />
        <meshStandardMaterial color="#0EA5E9" transparent opacity={0.48} roughness={0.12} />
      </mesh>
      {/* Side-mounted cylindrical paper-cup dispenser */}
      <mesh position={[0.215, 0.78, 0]}>
        <cylinderGeometry args={[0.044, 0.044, 0.38, 10]} />
        <meshStandardMaterial color="#E2E8F0" transparent opacity={0.7} roughness={0.2} />
      </mesh>
      {/* Compact stainless waste bin beside dispenser */}
      <mesh position={[-0.32, 0.22, 0.02]}>
        <cylinderGeometry args={[0.11, 0.095, 0.44, 12]} />
        <meshStandardMaterial color="#94A3B8" metalness={0.72} roughness={0.3} />
      </mesh>
    </group>
  );
}

/**
 * Revit-grade Aluminum-Framed Glass Partition Wall with Framed Swing Door & Stainless Pull Handles
 */
function GlassPartitionWall({
  x,
  zStart,
  zEnd,
  doorZ,
  doorWidth = 1.6,
}: {
  x: number;
  zStart: number;
  zEnd: number;
  doorZ?: number;
  doorWidth?: number;
}) {
  const wallH = 3.1;
  const doorH = 2.25;
  const dStart = doorZ !== undefined ? doorZ - doorWidth / 2 : 0;
  const dEnd = doorZ !== undefined ? doorZ + doorWidth / 2 : 0;

  const segs: { z0: number; z1: number }[] =
    doorZ !== undefined
      ? [
          { z0: zStart, z1: dStart },
          { z0: dEnd, z1: zEnd },
        ]
      : [{ z0: zStart, z1: zEnd }];

  return (
    <group position={[x, 0, 0]}>
      {/* Continuous dark-anodized aluminum top header track */}
      <mesh position={[0, wallH - 0.035, (zStart + zEnd) / 2]}>
        <boxGeometry args={[0.08, 0.07, zEnd - zStart]} />
        <meshStandardMaterial color="#1E293B" metalness={0.75} roughness={0.3} />
      </mesh>
      {segs.map((seg, si) => {
        const len = seg.z1 - seg.z0;
        const cz = (seg.z0 + seg.z1) / 2;
        const mullionCount = Math.max(1, Math.floor(len / 1.5));
        return (
          <group key={si}>
            {/* Floor aluminum channel */}
            <mesh position={[0, 0.03, cz]}>
              <boxGeometry args={[0.08, 0.06, len]} />
              <meshStandardMaterial color="#1E293B" metalness={0.75} roughness={0.3} />
            </mesh>
            {/* Clear tempered glass pane */}
            <mesh position={[0, wallH / 2, cz]}>
              <boxGeometry args={[0.024, wallH - 0.12, len - 0.06]} />
              <meshStandardMaterial color="#BAE6FD" transparent opacity={0.28} roughness={0.08} depthWrite={false} />
            </mesh>
            {/* Frosted acoustic privacy band (Y = 1.0..1.48 m) */}
            <mesh position={[0, 1.24, cz]}>
              <boxGeometry args={[0.03, 0.46, len - 0.06]} />
              <meshStandardMaterial color="#F1F5F9" transparent opacity={0.42} roughness={0.35} depthWrite={false} />
            </mesh>
            {/* Vertical anodized aluminum mullions */}
            {Array.from({ length: mullionCount + 1 }).map((_, mi) => {
              const mz = seg.z0 + (mi / mullionCount) * len;
              return (
                <mesh key={mi} position={[0, wallH / 2, mz]}>
                  <boxGeometry args={[0.075, wallH, 0.055]} />
                  <meshStandardMaterial color="#1E293B" metalness={0.75} roughness={0.3} />
                </mesh>
              );
            })}
          </group>
        );
      })}
      {/* Doorway frame transom header + overhead glass transom (only when doorZ is set) */}
      {doorZ !== undefined && (
        <>
          <mesh position={[0, doorH, doorZ]}>
            <boxGeometry args={[0.08, 0.065, doorWidth]} />
            <meshStandardMaterial color="#1E293B" metalness={0.75} roughness={0.3} />
          </mesh>
          <mesh position={[0, (doorH + wallH) / 2, doorZ]}>
            <boxGeometry args={[0.024, wallH - doorH - 0.08, doorWidth - 0.06]} />
            <meshStandardMaterial color="#BAE6FD" transparent opacity={0.28} roughness={0.08} depthWrite={false} />
          </mesh>
          {/* Frameless tempered glass swing door (slightly ajar for realism) + twin stainless tubular pull handles */}
          <group position={[0, 0, dStart + 0.04]} rotation={[0, 0.28, 0]}>
            <mesh position={[0, doorH / 2, (doorWidth - 0.08) / 2]}>
              <boxGeometry args={[0.028, doorH - 0.04, doorWidth - 0.1]} />
              <meshStandardMaterial color="#E0F2FE" transparent opacity={0.36} roughness={0.08} depthWrite={false} />
            </mesh>
            {/* Top & bottom brushed-stainless patch fittings */}
            <mesh position={[0, doorH - 0.06, (doorWidth - 0.08) / 2]}>
              <boxGeometry args={[0.048, 0.06, doorWidth - 0.1]} />
              <meshStandardMaterial color="#94A3B8" metalness={0.85} roughness={0.22} />
            </mesh>
            <mesh position={[0, 0.04, (doorWidth - 0.08) / 2]}>
              <boxGeometry args={[0.048, 0.08, doorWidth - 0.1]} />
              <meshStandardMaterial color="#94A3B8" metalness={0.85} roughness={0.22} />
            </mesh>
            {/* Twin vertical tubular stainless pull handles (both sides) */}
            {[-0.055, 0.055].map((hx, hi) => (
              <mesh key={hi} position={[hx, 1.08, doorWidth - 0.28]}>
                <cylinderGeometry args={[0.015, 0.015, 0.56, 8]} />
                <meshStandardMaterial color="#E2E8F0" metalness={0.9} roughness={0.18} />
              </mesh>
            ))}
          </group>
        </>
      )}
    </group>
  );
}

/**
 * Revit-grade Horizontal Aluminum-Framed Glass Partition Wall (along X axis)
 * with optional framed glass swing door & stainless tubular pull handles.
 */
function GlassPartitionWallX({
  z,
  xStart,
  xEnd,
  doorX,
  doorWidth = 1.5,
}: {
  z: number;
  xStart: number;
  xEnd: number;
  doorX?: number;
  doorWidth?: number;
}) {
  const wallH = 3.1;
  const doorH = 2.25;
  const segs: { x0: number; x1: number }[] =
    doorX !== undefined
      ? [
          { x0: xStart, x1: doorX - doorWidth / 2 },
          { x0: doorX + doorWidth / 2, x1: xEnd },
        ]
      : [{ x0: xStart, x1: xEnd }];

  return (
    <group position={[0, 0, z]}>
      {/* Continuous dark-anodized aluminum top header track */}
      <mesh position={[(xStart + xEnd) / 2, wallH - 0.035, 0]}>
        <boxGeometry args={[xEnd - xStart, 0.07, 0.08]} />
        <meshStandardMaterial color="#1E293B" metalness={0.75} roughness={0.3} />
      </mesh>
      {segs.map((seg, si) => {
        const len = seg.x1 - seg.x0;
        const cx = (seg.x0 + seg.x1) / 2;
        const mullionCount = Math.max(1, Math.floor(len / 1.6));
        return (
          <group key={si}>
            <mesh position={[cx, 0.03, 0]}>
              <boxGeometry args={[len, 0.06, 0.08]} />
              <meshStandardMaterial color="#1E293B" metalness={0.75} roughness={0.3} />
            </mesh>
            <mesh position={[cx, wallH / 2, 0]}>
              <boxGeometry args={[len - 0.06, wallH - 0.12, 0.024]} />
              <meshStandardMaterial color="#BAE6FD" transparent opacity={0.28} roughness={0.08} depthWrite={false} />
            </mesh>
            <mesh position={[cx, 1.24, 0]}>
              <boxGeometry args={[len - 0.06, 0.46, 0.03]} />
              <meshStandardMaterial color="#F1F5F9" transparent opacity={0.42} roughness={0.35} depthWrite={false} />
            </mesh>
            {Array.from({ length: mullionCount + 1 }).map((_, mi) => {
              const mx = seg.x0 + (mi / mullionCount) * len;
              return (
                <mesh key={mi} position={[mx, wallH / 2, 0]}>
                  <boxGeometry args={[0.055, wallH, 0.075]} />
                  <meshStandardMaterial color="#1E293B" metalness={0.75} roughness={0.3} />
                </mesh>
              );
            })}
          </group>
        );
      })}
      {doorX !== undefined && (
        <>
          <mesh position={[doorX, doorH, 0]}>
            <boxGeometry args={[doorWidth, 0.065, 0.08]} />
            <meshStandardMaterial color="#1E293B" metalness={0.75} roughness={0.3} />
          </mesh>
          <mesh position={[doorX, (doorH + wallH) / 2, 0]}>
            <boxGeometry args={[doorWidth - 0.06, wallH - doorH - 0.08, 0.024]} />
            <meshStandardMaterial color="#BAE6FD" transparent opacity={0.28} roughness={0.08} depthWrite={false} />
          </mesh>
          <group position={[doorX - doorWidth / 2 + 0.04, 0, 0]} rotation={[0, -0.32, 0]}>
            <mesh position={[(doorWidth - 0.08) / 2, doorH / 2, 0]}>
              <boxGeometry args={[doorWidth - 0.1, doorH - 0.04, 0.028]} />
              <meshStandardMaterial color="#E0F2FE" transparent opacity={0.36} roughness={0.08} depthWrite={false} />
            </mesh>
            <mesh position={[(doorWidth - 0.08) / 2, doorH - 0.06, 0]}>
              <boxGeometry args={[doorWidth - 0.1, 0.06, 0.048]} />
              <meshStandardMaterial color="#94A3B8" metalness={0.85} roughness={0.22} />
            </mesh>
            <mesh position={[(doorWidth - 0.08) / 2, 0.04, 0]}>
              <boxGeometry args={[doorWidth - 0.1, 0.08, 0.048]} />
              <meshStandardMaterial color="#94A3B8" metalness={0.85} roughness={0.22} />
            </mesh>
            {[-0.055, 0.055].map((hz, hi) => (
              <mesh key={hi} position={[doorWidth - 0.28, 1.08, hz]}>
                <cylinderGeometry args={[0.015, 0.015, 0.56, 8]} />
                <meshStandardMaterial color="#E2E8F0" metalness={0.9} roughness={0.18} />
              </mesh>
            ))}
          </group>
        </>
      )}
    </group>
  );
}

/**
 * Revit-grade Framed Solid Restroom Entrance Door (along Z wall) with Lever Handle, Closer & Illuminated Gender Plaque
 */
function RestroomEntranceDoor({
  x,
  z,
  accentColor,
  doorWidth = 1.05,
}: {
  x: number;
  z: number;
  accentColor: string;
  doorWidth?: number;
}) {
  const doorH = 2.18;
  return (
    <group position={[x, 0, z]}>
      {/* Timber/Aluminum Jambs & Header */}
      <mesh position={[-doorWidth / 2, doorH / 2, 0]}>
        <boxGeometry args={[0.075, doorH, 0.19]} />
        <meshStandardMaterial color="#334155" metalness={0.45} roughness={0.4} />
      </mesh>
      <mesh position={[doorWidth / 2, doorH / 2, 0]}>
        <boxGeometry args={[0.075, doorH, 0.19]} />
        <meshStandardMaterial color="#334155" metalness={0.45} roughness={0.4} />
      </mesh>
      <mesh position={[0, doorH + 0.035, 0]}>
        <boxGeometry args={[doorWidth + 0.12, 0.07, 0.19]} />
        <meshStandardMaterial color="#334155" metalness={0.45} roughness={0.4} />
      </mesh>
      {/* Solid laminated wood door leaf (slightly ajar inward toward North for clear visibility) */}
      <group position={[-doorWidth / 2 + 0.04, 0, -0.02]} rotation={[0, 0.35, 0]}>
        <mesh position={[(doorWidth - 0.08) / 2, doorH / 2, 0]}>
          <boxGeometry args={[doorWidth - 0.08, doorH - 0.02, 0.048]} />
          <meshStandardMaterial color="#92400E" roughness={0.46} />
        </mesh>
        {/* Stainless kickplate at bottom of door */}
        <mesh position={[(doorWidth - 0.08) / 2, 0.14, 0.028]}>
          <boxGeometry args={[doorWidth - 0.14, 0.24, 0.008]} />
          <meshStandardMaterial color="#CBD5E1" metalness={0.85} roughness={0.22} />
        </mesh>
        {/* Brushed stainless push plate & lever handle */}
        <mesh position={[doorWidth - 0.2, 1.05, 0.035]}>
          <boxGeometry args={[0.12, 0.028, 0.05]} />
          <meshStandardMaterial color="#E2E8F0" metalness={0.9} roughness={0.18} />
        </mesh>
        {/* Gender color-coded badge mounted on door */}
        <mesh position={[(doorWidth - 0.08) / 2, 1.56, 0.029]}>
          <boxGeometry args={[0.24, 0.24, 0.012]} />
          <meshStandardMaterial color={accentColor} roughness={0.35} />
        </mesh>
      </group>
      {/* Illuminated Gender Sign Bar above Door */}
      <mesh position={[0, doorH + 0.26, 0.1]}>
        <boxGeometry args={[0.68, 0.18, 0.04]} />
        <meshStandardMaterial color={accentColor} emissive={accentColor} emissiveIntensity={0.45} />
      </mesh>
    </group>
  );
}

/**
 * Revit-grade Ceramic Toilet Cubicle (HPL divider + door + handle + two-piece ceramic toilet)
 */
function CeramicToiletUnit({ position, rotationY = 0 }: { position: [number, number, number]; rotationY?: number }) {
  return (
    <group position={position} rotation={[0, rotationY, 0]}>
      <mesh position={[-0.08, 0.21, 0]}>
        <cylinderGeometry args={[0.19, 0.14, 0.42, 12]} />
        <meshStandardMaterial color="#FFFFFF" roughness={0.18} />
      </mesh>
      <mesh position={[-0.08, 0.43, 0]}>
        <cylinderGeometry args={[0.2, 0.2, 0.035, 12]} />
        <meshStandardMaterial color="#F8FAFC" roughness={0.16} />
      </mesh>
      {/* Rear Cistern Tank + Chrome Dual-Flush Button */}
      <mesh position={[0.24, 0.56, 0]}>
        <boxGeometry args={[0.22, 0.46, 0.4]} />
        <meshStandardMaterial color="#FFFFFF" roughness={0.18} />
      </mesh>
      <mesh position={[0.24, 0.8, 0]}>
        <cylinderGeometry args={[0.025, 0.025, 0.018, 10]} />
        <meshStandardMaterial color="#CBD5E1" metalness={0.9} roughness={0.18} />
      </mesh>
    </group>
  );
}

/**
 * Multi-tier Architectural Indoor Planter (ceramic pot, soil, woody trunk, layered foliage)
 */
function IndoorOfficePlanter({
  position,
  scale = 1,
}: {
  position: [number, number, number];
  scale?: number;
}) {
  return (
    <group position={position} scale={[scale, scale, scale]}>
      {/* Tapered ceramic planter pot with rim */}
      <mesh position={[0, 0.24, 0]}>
        <cylinderGeometry args={[0.25, 0.18, 0.48, 14]} />
        <meshStandardMaterial color="#F8FAFC" roughness={0.3} />
      </mesh>
      <mesh position={[0, 0.47, 0]}>
        <cylinderGeometry args={[0.265, 0.25, 0.045, 14]} />
        <meshStandardMaterial color="#E2E8F0" roughness={0.32} />
      </mesh>
      {/* Dark soil bed */}
      <mesh position={[0, 0.46, 0]}>
        <cylinderGeometry args={[0.22, 0.22, 0.02, 12]} />
        <meshStandardMaterial color="#451A03" roughness={0.92} />
      </mesh>
      {/* Woody multi-stem trunk */}
      <mesh position={[0, 0.78, 0]}>
        <cylinderGeometry args={[0.025, 0.042, 0.64, 8]} />
        <meshStandardMaterial color="#78350F" roughness={0.85} />
      </mesh>
      {/* Layered natural foliage crown */}
      <mesh position={[0, 1.06, 0]}>
        <dodecahedronGeometry args={[0.32, 0]} />
        <meshStandardMaterial color="#15803D" roughness={0.8} />
      </mesh>
      <mesh position={[-0.18, 0.94, 0.14]}>
        <dodecahedronGeometry args={[0.21, 0]} />
        <meshStandardMaterial color="#166534" roughness={0.82} />
      </mesh>
      <mesh position={[0.17, 1.18, -0.1]}>
        <dodecahedronGeometry args={[0.22, 0]} />
        <meshStandardMaterial color="#22C55E" roughness={0.78} />
      </mesh>
    </group>
  );
}

/**
 * Wall-mounted Analog Office Clock + Compact APAR Fire Extinguisher Bracket
 */
function WallClock({ position, rotationY = 0 }: { position: [number, number, number]; rotationY?: number }) {
  return (
    <group position={position} rotation={[0, rotationY, 0]}>
      <mesh rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[0.2, 0.2, 0.036, 18]} />
        <meshStandardMaterial color="#1E293B" metalness={0.6} roughness={0.35} />
      </mesh>
      <mesh position={[0, 0, 0.019]} rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[0.175, 0.175, 0.006, 18]} />
        <meshStandardMaterial color="#FFFFFF" roughness={0.3} />
      </mesh>
      {/* Hour & minute hands */}
      <mesh position={[0, 0.045, 0.024]}>
        <boxGeometry args={[0.012, 0.095, 0.004]} />
        <meshStandardMaterial color="#0F172A" />
      </mesh>
      <mesh position={[0.055, 0, 0.025]} rotation={[0, 0, -Math.PI / 2]}>
        <boxGeometry args={[0.01, 0.12, 0.004]} />
        <meshStandardMaterial color="#DC2626" />
      </mesh>
    </group>
  );
}

function OfficeAparUnit({ position }: { position: [number, number, number] }) {
  return (
    <group position={position}>
      {/* Red cylinder body */}
      <mesh position={[0, 0.34, 0]}>
        <cylinderGeometry args={[0.082, 0.082, 0.56, 8]} />
        <meshStandardMaterial color="#DC2626" roughness={0.32} metalness={0.25} />
      </mesh>
      {/* Valve head + pressure gauge + nozzle */}
      <mesh position={[0, 0.65, 0]}>
        <cylinderGeometry args={[0.03, 0.045, 0.08, 8]} />
        <meshStandardMaterial color="#1E293B" metalness={0.7} roughness={0.3} />
      </mesh>
      <mesh position={[0.07, 0.54, 0.04]} rotation={[0, 0, -0.35]}>
        <cylinderGeometry args={[0.012, 0.018, 0.24, 6]} />
        <meshStandardMaterial color="#0F172A" roughness={0.6} />
      </mesh>
      {/* Red APAR wall sign above */}
      <mesh position={[0, 1.35, -0.06]}>
        <boxGeometry args={[0.24, 0.28, 0.015]} />
        <meshStandardMaterial color="#DC2626" roughness={0.4} />
      </mesh>
    </group>
  );
}

/** K3 Indoor Hydrant Box (SNI 03-1745) + Manual Call Point Fire Alarm Break Glass */
function IndoorHydrantBox({ position, rotationY = 0 }: { position: [number, number, number]; rotationY?: number }) {
  return (
    <group position={position} rotation={[0, rotationY, 0]}>
      {/* Red steel cabinet body */}
      <mesh position={[0, 1.15, 0.1]}>
        <boxGeometry args={[0.72, 1.15, 0.22]} />
        <meshStandardMaterial color="#DC2626" roughness={0.32} metalness={0.25} />
      </mesh>
      {/* Inspection glass window revealing white hose reel inside */}
      <mesh position={[0, 1.25, 0.215]}>
        <boxGeometry args={[0.52, 0.62, 0.012]} />
        <meshStandardMaterial color="#E0F2FE" transparent opacity={0.45} roughness={0.12} />
      </mesh>
      <mesh position={[0, 1.25, 0.18]} rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[0.2, 0.2, 0.06, 10]} />
        <meshStandardMaterial color="#F8FAFC" roughness={0.45} />
      </mesh>
      {/* Manual Call Point (Break Glass Fire Alarm) & Red Strobe Bell above cabinet */}
      <mesh position={[0.46, 1.4, 0.05]}>
        <boxGeometry args={[0.12, 0.12, 0.06]} />
        <meshStandardMaterial color="#EF4444" emissive="#EF4444" emissiveIntensity={0.6} />
      </mesh>
      <mesh position={[0, 1.92, 0.06]} rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[0.08, 0.08, 0.06, 10]} />
        <meshStandardMaterial color="#DC2626" metalness={0.5} roughness={0.3} />
      </mesh>
    </group>
  );
}

/** Illuminated K3 Green EXIT Emergency Sign (NFPA 101) */
function EmergencyExitSign({ position, rotationY = 0 }: { position: [number, number, number]; rotationY?: number }) {
  return (
    <group position={position} rotation={[0, rotationY, 0]}>
      <mesh>
        <boxGeometry args={[0.46, 0.2, 0.05]} />
        <meshStandardMaterial color="#15803D" emissive="#22C55E" emissiveIntensity={1.1} />
      </mesh>
    </group>
  );
}

/**
 * Floor 2 of the 2-Story Amenity Block (Y = 3.4..6.6 m, strictly Z = 48..60: Front Wall to Milestone Wall):
 * Revit-Grade Modern Open-Space Factory Office:
 * - X 0..12:  Ruang Kepala Pabrik (Plant Manager Suite — L-Desk, Executive Chair, Sofa Lounge, Lemari Dokumen, AC Split)
 * - X 12..24: Ruang Meeting Utama (Boardroom 10 Kursi, Acoustic Wood-Slat Wall, 85" 4K Display, Glass Whiteboard, Dispenser, Lemari Dokumen, AC Split)
 * - X 24..60: Open-Space Office (PPIC, Logistik, QA/HR/Finance — 6 4-Seat Bench Islands, Lemari Dokumen Arsip, Dispenser Air, Print Hub, Kanban Board, 3× AC Split)
 * - X 60..70: Pantry & Coffee Bar Modern (Kitchenette, Sink+Faucet, Espresso Machine, Microwave, Fridge, Dispenser Air, Bar Island + Barstools, Café Tables, AC Split)
 * - X 70..77: Musholah Mini Lantai 2 (Mihrab Lengkung Kayu + Backlit Emas, Karpet Shaf, Lemari Mukena, AC Split, Tempat Wudhu 4 Keran)
 * - X 77..84: Toilet Lantai 2 (4 Bilik HPL + Kloset Keramik + Wastafel Oval + Cermin LED Backlit + Hand Dryer)
 */
export function AmenityFloor2() {
  const showLabels = useBakeryStore((s) => s.layers.labels);

  const floor2Signs = useMemo(
    () => [
      {
        x: 6,
        z: 54.0,
        tex: getLabelTexture('R. KEPALA PABRIK', 'PLANT MANAGER SUITE', {
          bg: '#0F172A',
          fg: '#FACC15',
          subFg: '#E2E8F0',
          width: 340,
          height: 76,
          fontSize: 24,
          subFontSize: 15,
        }),
      },
      {
        x: 18,
        z: 53.0,
        tex: getLabelTexture('RUANG MEETING', 'BOARDROOM · 10 KURSI', {
          bg: '#1E3A8A',
          fg: '#FFFFFF',
          subFg: '#BAE6FD',
          width: 340,
          height: 76,
          fontSize: 24,
          subFontSize: 15,
        }),
      },
      {
        x: 18,
        z: 58.8,
        tex: getLabelTexture('KORIDOR EKSEKUTIF', 'AKSES R. KEPALA PABRIK', {
          bg: '#334155',
          fg: '#FACC15',
          subFg: '#E2E8F0',
          width: 340,
          height: 64,
          fontSize: 20,
          subFontSize: 14,
        }),
      },
      {
        x: 29.0,
        z: 54.0,
        tex: getLabelTexture('OPEN SPACE · PPIC', 'PRODUCTION PLANNING', {
          bg: '#0369A1',
          fg: '#FFFFFF',
          subFg: '#E0F2FE',
          width: 340,
          height: 76,
          fontSize: 22,
          subFontSize: 15,
        }),
      },
      {
        x: 39.5,
        z: 54.0,
        tex: getLabelTexture('OPEN SPACE · LOGISTIK', 'SUPPLY CHAIN & DISTRIBUSI', {
          bg: '#0F4C81',
          fg: '#FFFFFF',
          subFg: '#BAE6FD',
          width: 360,
          height: 76,
          fontSize: 22,
          subFontSize: 15,
        }),
      },
      {
        x: 53.8,
        z: 54.0,
        tex: getLabelTexture('OPEN SPACE · QA · HR · FIN', 'OFFICE DEPARTEMEN', {
          bg: '#1E293B',
          fg: '#FFFFFF',
          subFg: '#93C5FD',
          width: 360,
          height: 76,
          fontSize: 21,
          subFontSize: 15,
        }),
      },
      {
        x: 62.5,
        z: 54.0,
        tex: getLabelTexture('PANTRY & COFFEE BAR', 'AREA BREAKOUT KARYAWAN', {
          bg: '#9A3412',
          fg: '#FFFFFF',
          subFg: '#FED7AA',
          width: 360,
          height: 76,
          fontSize: 22,
          subFontSize: 15,
        }),
      },
      {
        x: 70.25,
        z: 52.0,
        tex: getLabelTexture('MUSHOLAH MINI LT.2', 'RUANG IBADAH & WUDHU', {
          bg: '#065F46',
          fg: '#FFFFFF',
          subFg: '#A7F3D0',
          width: 340,
          height: 76,
          fontSize: 22,
          subFontSize: 15,
        }),
      },
      {
        x: 76.1,
        z: 52.4,
        tex: getLabelTexture('TOILET PRIA LT.2', 'URINOIR · 2 BILIK · WASTAFEL', {
          bg: '#1D4ED8',
          fg: '#FFFFFF',
          subFg: '#DBEAFE',
          width: 320,
          height: 76,
          fontSize: 22,
          subFontSize: 14,
        }),
      },
      {
        x: 81.4,
        z: 52.4,
        tex: getLabelTexture('TOILET WANITA LT.2', '3 BILIK · WASTAFEL CERMIN', {
          bg: '#BE185D',
          fg: '#FFFFFF',
          subFg: '#FCE7F3',
          width: 320,
          height: 76,
          fontSize: 22,
          subFontSize: 14,
        }),
      },
    ],
    []
  );

  // Live ERP/KPI Dashboard texture for Boardroom 85" Display
  const boardroomScreenTex = useMemo(
    () =>
      getLabelTexture('KPI PABRIK BU RITA · Q4', 'OEE 94.2% · OTIF 98.7% · ZERO DEFECT', {
        bg: '#0F172A',
        fg: '#38BDF8',
        subFg: '#34D399',
        width: 512,
        height: 256,
        fontSize: 32,
        subFontSize: 22,
      }),
    []
  );

  // Revit-grade 4-Seat Collaborative Workstation Bench Island
  const renderBenchIsland = (cx: number, cz: number, key: string, screenAccent = '#0284C7') => (
    <group key={key} position={[cx, 0, cz]}>
      {/* Subtle acoustic carpet tile mat under workstation island */}
      <mesh position={[0, 0.044, 0]}>
        <boxGeometry args={[4.4, 0.008, 3.3]} />
        <meshStandardMaterial color="#CBD5E1" roughness={0.92} />
      </mesh>
      {/* Main light-oak architectural bench tabletop */}
      <mesh position={[0, 0.74, 0]}>
        <boxGeometry args={[3.5, 0.045, 1.56]} />
        <meshStandardMaterial color="#F8FAFC" roughness={0.32} />
      </mesh>
      {/* Beveled oak front/back edge trims */}
      {[-0.785, 0.785].map((ez, ei) => (
        <mesh key={ei} position={[0, 0.74, ez]}>
          <boxGeometry args={[3.5, 0.048, 0.022]} />
          <meshStandardMaterial color="#B47B44" roughness={0.45} />
        </mesh>
      ))}
      {/* Central aluminum power/data cable grommet channel */}
      <mesh position={[0, 0.766, 0]}>
        <boxGeometry args={[3.2, 0.01, 0.12]} />
        <meshStandardMaterial color="#94A3B8" metalness={0.78} roughness={0.28} />
      </mesh>
      {/* Upholstered acoustic fabric divider screen with brushed-aluminum trim */}
      <mesh position={[0, 0.945, 0]}>
        <boxGeometry args={[3.24, 0.34, 0.042]} />
        <meshStandardMaterial color={screenAccent} roughness={0.82} />
      </mesh>
      <mesh position={[0, 1.12, 0]}>
        <boxGeometry args={[3.26, 0.018, 0.05]} />
        <meshStandardMaterial color="#CBD5E1" metalness={0.75} roughness={0.28} />
      </mesh>
      {/* Angled powder-coated steel A-frame trestle legs + under-desk cable tray */}
      {[-1.56, 0, 1.56].map((lx, li) => (
        <group key={li} position={[lx, 0, 0]}>
          <mesh position={[0, 0.36, -0.64]} rotation={[0.14, 0, 0]}>
            <boxGeometry args={[0.055, 0.73, 0.055]} />
            <meshStandardMaterial color="#334155" metalness={0.65} roughness={0.35} />
          </mesh>
          <mesh position={[0, 0.36, 0.64]} rotation={[-0.14, 0, 0]}>
            <boxGeometry args={[0.055, 0.73, 0.055]} />
            <meshStandardMaterial color="#334155" metalness={0.65} roughness={0.35} />
          </mesh>
          <mesh position={[0, 0.69, 0]}>
            <boxGeometry args={[0.05, 0.045, 1.32]} />
            <meshStandardMaterial color="#334155" metalness={0.65} roughness={0.35} />
          </mesh>
        </group>
      ))}
      <mesh position={[0, 0.61, 0]}>
        <boxGeometry args={[3.1, 0.06, 0.22]} />
        <meshStandardMaterial color="#475569" metalness={0.55} roughness={0.4} />
      </mesh>

      {/* 4 Detailed Workstations (2 North, 2 South) */}
      {[-0.86, 0.86].map((mx, mi) =>
        [-1, 1].map((side, si) => (
          <group key={`ws-${mi}-${si}`} position={[mx, 0, side * 0.36]}>
            {/* Dark felt desk mat */}
            <mesh position={[0, 0.766, side * 0.14]}>
              <boxGeometry args={[0.78, 0.005, 0.34]} />
              <meshStandardMaterial color="#1E293B" roughness={0.85} />
            </mesh>
            {/* Slim wireless keyboard + mouse */}
            <mesh position={[-0.06, 0.775, side * 0.15]}>
              <boxGeometry args={[0.36, 0.014, 0.12]} />
              <meshStandardMaterial color="#334155" roughness={0.45} />
            </mesh>
            <mesh position={[0.21, 0.776, side * 0.15]}>
              <boxGeometry args={[0.06, 0.018, 0.1]} />
              <meshStandardMaterial color="#475569" roughness={0.4} />
            </mesh>
            {/* Articulated monitor base + stand + slim-bezel 27" monitor */}
            <mesh position={[0, 0.772, -side * 0.14]}>
              <boxGeometry args={[0.22, 0.014, 0.16]} />
              <meshStandardMaterial color="#475569" metalness={0.7} roughness={0.3} />
            </mesh>
            <mesh position={[0, 0.89, -side * 0.16]}>
              <boxGeometry args={[0.04, 0.24, 0.03]} />
              <meshStandardMaterial color="#475569" metalness={0.7} roughness={0.3} />
            </mesh>
            <mesh position={[0, 1.0, -side * 0.13]}>
              <boxGeometry args={[0.58, 0.34, 0.028]} />
              <meshStandardMaterial color="#0F172A" roughness={0.35} />
            </mesh>
            <mesh position={[0, 1.0, -side * 0.114]}>
              <boxGeometry args={[0.54, 0.3, 0.006]} />
              <meshStandardMaterial color="#0C4A6E" emissive="#38BDF8" emissiveIntensity={0.42} />
            </mesh>
            {/* Coffee mug */}
            <mesh position={[0.38, 0.81, side * 0.04]}>
              <cylinderGeometry args={[0.036, 0.032, 0.088, 10]} />
              <meshStandardMaterial color={si === 0 ? '#F97316' : '#E2E8F0'} roughness={0.32} />
            </mesh>
            {/* Under-desk 3-drawer rolling mobile pedestal */}
            <group position={[0.5, 0, side * 0.06]}>
              <mesh position={[0, 0.31, 0]}>
                <boxGeometry args={[0.4, 0.56, 0.48]} />
                <meshStandardMaterial color="#E2E8F0" roughness={0.38} />
              </mesh>
              {[0.14, 0.31, 0.48].map((py, pi) => (
                <mesh key={pi} position={[0, py, side * 0.245]}>
                  <boxGeometry args={[0.34, 0.14, 0.012]} />
                  <meshStandardMaterial color="#F8FAFC" roughness={0.32} />
                </mesh>
              ))}
            </group>
            {/* Full 5-star Ergonomic Office Chair */}
            <ErgonomicOfficeChair
              position={[0, 0.04, side * 0.78]}
              rotationY={side > 0 ? Math.PI : 0}
              seatColor="#1E293B"
              backColor="#334155"
            />
          </group>
        ))
      )}
    </group>
  );

  return (
    <StaticMeshBatcher name="batched-amenity-floor2" rebuildKey={FLOOR2_HMR_REV}>
      <group name="amenity-floor-2" position={[0, H_F2, 0]}>
      {/* ================= ARCHITECTURAL FLOORING & BASEBOARD SKIRTING ================= */}
      {/* Warm Light-Oak Wood Flooring for Executive, Boardroom & Open-Space Office (X: 0..58, Z: 48..60) */}
      <mesh position={[29, 0.02, 54.0]} receiveShadow>
        <boxGeometry args={[58, 0.04, 11.8]} />
        <meshStandardMaterial color="#DFCBB2" roughness={0.58} />
      </mesh>
      {/* Subtle architectural wood plank seam accents */}
      {[50.0, 52.0, 54.0, 56.0, 58.0].map((pz, pi) => (
        <mesh key={pi} position={[29, 0.041, pz]}>
          <boxGeometry args={[57.8, 0.004, 0.018]} />
          <meshStandardMaterial color="#C8B093" roughness={0.7} />
        </mesh>
      ))}
      {/* Polished Light-Grey Porcelain Tile for Pantry, Musholah & Expanded Toilet Wing (X: 58..84) */}
      <mesh position={[71, 0.02, 54.0]} receiveShadow>
        <boxGeometry args={[26, 0.04, 11.8]} />
        <meshStandardMaterial color="#E2E8F0" roughness={0.42} />
      </mesh>
      {/* Brushed-aluminum floor transition strip at X = 58 */}
      <mesh position={[58, 0.043, 54.0]}>
        <boxGeometry args={[0.06, 0.008, 11.8]} />
        <meshStandardMaterial color="#94A3B8" metalness={0.82} roughness={0.24} />
      </mesh>

      {/* ================= PANORAMIC NORTH OBSERVATION WALL ALONG MILESTONE BOUNDARY (Z = 48.12) ================= */}
      {/* Lower solid gypsum knee-wall + oak windowsill ledge (Y = 0..0.96 m) */}
      <mesh position={[42, 0.48, 48.12]}>
        <boxGeometry args={[84, 0.96, 0.16]} />
        <meshStandardMaterial color="#E2E8F0" roughness={0.45} />
      </mesh>
      <mesh position={[33.5, 0.975, 48.14]}>
        <boxGeometry args={[67, 0.04, 0.24]} />
        <meshStandardMaterial color="#B47B44" roughness={0.45} />
      </mesh>
      {/* Panoramic clear glazing overlooking Production Hall (X: 0..67, Y = 0.98..2.58 m) */}
      <mesh position={[33.5, 1.78, 48.12]}>
        <boxGeometry args={[66.8, 1.6, 0.04]} />
        <meshStandardMaterial color="#BAE6FD" transparent opacity={0.24} roughness={0.08} depthWrite={false} />
      </mesh>
      {/* Anodized aluminum vertical mullions every 3.5 m along panoramic glazing */}
      {Array.from({ length: 20 }).map((_, mi) => (
        <mesh key={mi} position={[Math.min(67, mi * 3.5), 1.78, 48.12]}>
          <boxGeometry args={[0.065, 1.64, 0.08]} />
          <meshStandardMaterial color="#1E293B" metalness={0.72} roughness={0.32} />
        </mesh>
      ))}
      {/* Solid Upper Architectural Bulkhead / MEP Soffit along North Wall (Y = 2.58..3.18 m) — mounts AC Splits cleanly! */}
      <mesh position={[33.5, 2.88, 48.16]}>
        <boxGeometry args={[67, 0.6, 0.24]} />
        <meshStandardMaterial color="#F1F5F9" roughness={0.45} />
      </mesh>
      {/* Solid North wall behind Musholah Mini & Expanded Men/Women Toilets (X: 67..84) */}
      <mesh position={[75.5, 1.98, 48.12]}>
        <boxGeometry args={[17.0, 2.28, 0.16]} />
        <meshStandardMaterial color="#F1F5F9" roughness={0.48} />
      </mesh>

      {/* Suspended Architectural Linear LED Pendant Light Fixtures (Y = 3.04 m) */}
      {[6, 18, 29.0, 39.5, 53.8, 62.5].map((lx, li) =>
        [51.2, 56.2].map((lz, lzi) => (
          <group key={`led-${li}-${lzi}`} position={[lx, 3.04, lz]}>
            <mesh>
              <boxGeometry args={[3.4, 0.048, 0.08]} />
              <meshStandardMaterial color="#1E293B" metalness={0.6} roughness={0.35} />
            </mesh>
            <mesh position={[0, -0.026, 0]}>
              <boxGeometry args={[3.32, 0.012, 0.062]} />
              <meshStandardMaterial color="#FFFBEB" emissive="#FEF3C7" emissiveIntensity={1.2} />
            </mesh>
          </group>
        ))
      )}

      {/* ================= 1. RUANG KEPALA PABRIK / PLANT MANAGER SUITE (X: 0..12, Z: 48..60) ================= */}
      {/* Private Acoustic Glass Wall at X = 12 separating Plant Manager from Boardroom (Z = 48.2..57.8) + Dedicated Executive Entrance Door at end of Executive Corridor (Z = 58.8)! */}
      <GlassPartitionWall x={12} zStart={48.2} zEnd={59.8} doorZ={58.8} doorWidth={1.35} />

      {/* Executive L-Desk with Walnut Modesty Panel, Dual Monitors & Desk Lamp */}
      <group position={[4.6, 0, 52.0]}>
        {/* Main walnut desktop + brushed brass inlay */}
        <mesh position={[0, 0.75, 0]}>
          <boxGeometry args={[2.6, 0.055, 1.05]} />
          <meshStandardMaterial color="#4A3222" roughness={0.36} />
        </mesh>
        {/* Front architectural modesty panel with horizontal brushed-steel accent */}
        <mesh position={[0, 0.37, 0.42]}>
          <boxGeometry args={[2.46, 0.7, 0.06]} />
          <meshStandardMaterial color="#3A2619" roughness={0.44} />
        </mesh>
        <mesh position={[0, 0.48, 0.455]}>
          <boxGeometry args={[2.3, 0.025, 0.012]} />
          <meshStandardMaterial color="#D97706" metalness={0.8} roughness={0.25} />
        </mesh>
        {/* Side leg pedestal + return credenza wing */}
        <mesh position={[1.18, 0.37, 0]}>
          <boxGeometry args={[0.18, 0.72, 0.96]} />
          <meshStandardMaterial color="#3A2619" roughness={0.44} />
        </mesh>
        <mesh position={[-1.12, 0.37, 0.62]}>
          <boxGeometry args={[0.66, 0.72, 1.56]} />
          <meshStandardMaterial color="#3A2619" roughness={0.44} />
        </mesh>
        <mesh position={[-1.12, 0.74, 0.62]}>
          <boxGeometry args={[0.7, 0.045, 1.6]} />
          <meshStandardMaterial color="#4A3222" roughness={0.36} />
        </mesh>
        {/* Leather desk blotter + keyboard + mouse */}
        <mesh position={[0.1, 0.782, -0.18]}>
          <boxGeometry args={[0.82, 0.008, 0.38]} />
          <meshStandardMaterial color="#0F172A" roughness={0.65} />
        </mesh>
        <mesh position={[0.05, 0.79, -0.18]}>
          <boxGeometry args={[0.38, 0.015, 0.13]} />
          <meshStandardMaterial color="#334155" roughness={0.4} />
        </mesh>
        {/* Dual Ultrawide Monitors on Aluminum Stand */}
        <mesh position={[0.1, 0.88, 0.18]}>
          <boxGeometry args={[0.05, 0.24, 0.04]} />
          <meshStandardMaterial color="#94A3B8" metalness={0.8} roughness={0.25} />
        </mesh>
        <mesh position={[-0.22, 1.0, 0.15]} rotation={[0, 0.18, 0]}>
          <boxGeometry args={[0.58, 0.34, 0.028]} />
          <meshStandardMaterial color="#0F172A" emissive="#0284C7" emissiveIntensity={0.42} />
        </mesh>
        <mesh position={[0.42, 1.0, 0.15]} rotation={[0, -0.18, 0]}>
          <boxGeometry args={[0.58, 0.34, 0.028]} />
          <meshStandardMaterial color="#0F172A" emissive="#10B981" emissiveIntensity={0.35} />
        </mesh>
        {/* Brass Executive Desk Lamp */}
        <mesh position={[0.92, 0.79, 0.16]}>
          <cylinderGeometry args={[0.08, 0.09, 0.025, 12]} />
          <meshStandardMaterial color="#D97706" metalness={0.82} roughness={0.24} />
        </mesh>
        <mesh position={[0.92, 0.98, 0.16]}>
          <cylinderGeometry args={[0.012, 0.012, 0.36, 8]} />
          <meshStandardMaterial color="#D97706" metalness={0.82} roughness={0.24} />
        </mesh>
        <mesh position={[0.85, 1.15, 0.16]} rotation={[0, 0, 0.3]}>
          <coneGeometry args={[0.1, 0.12, 12]} />
          <meshStandardMaterial color="#1E293B" roughness={0.4} />
        </mesh>
      </group>

      {/* Executive High-Back Leather Chair + 2 Guest Ergonomic Chairs */}
      <ErgonomicOfficeChair position={[4.7, 0.04, 50.95]} rotationY={0} seatColor="#1E293B" backColor="#0F172A" executive />
      <ErgonomicOfficeChair position={[4.0, 0.04, 53.35]} rotationY={Math.PI} seatColor="#334155" backColor="#475569" />
      <ErgonomicOfficeChair position={[5.4, 0.04, 53.35]} rotationY={Math.PI} seatColor="#334155" backColor="#475569" />

      {/* Executive Lemari Dokumen Kaca (2 Full-Height Archive Cabinets) + Steel 4-Drawer along West Wall (X = 0.45) */}
      <DocumentCabinet position={[0.48, 0.04, 51.4]} rotationY={Math.PI / 2} variant="glass_bookshelf" />
      <DocumentCabinet position={[0.48, 0.04, 52.8]} rotationY={Math.PI / 2} variant="glass_bookshelf" />
      <DocumentCabinet position={[0.48, 0.04, 54.0]} rotationY={Math.PI / 2} variant="steel_4drawer" />

      {/* Executive Wall-Mounted Split AC on West Wall (X = 0.20) */}
      <WallSplitAC position={[0.2, 2.58, 56.2]} rotationY={Math.PI / 2} />

      {/* Executive Lounge Area: Area Rug + 3-Seater Cushioned Sofa + Glass Coffee Table + Planter (shifted slightly West so East foyer Z=58.8 is clear!) */}
      <group position={[5.2, 0, 57.2]}>
        {/* Woven charcoal area rug */}
        <mesh position={[0, 0.046, 0]}>
          <boxGeometry args={[4.4, 0.012, 3.0]} />
          <meshStandardMaterial color="#64748B" roughness={0.94} />
        </mesh>
        {/* 3-Seater Executive Sofa (base + 3 seat cushions + 3 back cushions + padded armrests + throw pillows) */}
        <group position={[0, 0.05, 0.95]}>
          {/* Tapered walnut legs */}
          {[-1.25, 1.25].map((lx, li) =>
            [-0.36, 0.36].map((lz, lzi) => (
              <mesh key={`sl-${li}-${lzi}`} position={[lx, 0.07, lz]}>
                <cylinderGeometry args={[0.025, 0.018, 0.14, 8]} />
                <meshStandardMaterial color="#4A3222" roughness={0.45} />
              </mesh>
            ))
          )}
          {/* Lower sofa deck */}
          <mesh position={[0, 0.2, 0]}>
            <boxGeometry args={[2.76, 0.14, 0.88]} />
            <meshStandardMaterial color="#1E3A5F" roughness={0.72} />
          </mesh>
          {/* 3 individual plush seat cushions */}
          {[-0.82, 0, 0.82].map((cx, ci) => (
            <mesh key={ci} position={[cx, 0.33, 0.04]}>
              <boxGeometry args={[0.78, 0.14, 0.74]} />
              <meshStandardMaterial color="#254A75" roughness={0.75} />
            </mesh>
          ))}
          {/* Backrest frame + 3 individual back cushions */}
          <mesh position={[0, 0.56, 0.38]}>
            <boxGeometry args={[2.76, 0.58, 0.14]} />
            <meshStandardMaterial color="#1E3A5F" roughness={0.72} />
          </mesh>
          {[-0.82, 0, 0.82].map((cx, ci) => (
            <mesh key={ci} position={[cx, 0.58, 0.26]} rotation={[-0.14, 0, 0]}>
              <boxGeometry args={[0.76, 0.42, 0.14]} />
              <meshStandardMaterial color="#2B5688" roughness={0.78} />
            </mesh>
          ))}
          {/* Left & Right rolled armrests */}
          {[-1.32, 1.32].map((ax, ai) => (
            <mesh key={ai} position={[ax, 0.44, 0.02]}>
              <boxGeometry args={[0.18, 0.36, 0.84]} />
              <meshStandardMaterial color="#1E3A5F" roughness={0.72} />
            </mesh>
          ))}
          {/* 2 Ochre accent throw pillows */}
          {[-1.02, 1.02].map((px, pi) => (
            <mesh key={pi} position={[px, 0.52, 0.16]} rotation={[0, pi === 0 ? 0.35 : -0.35, pi === 0 ? -0.2 : 0.2]}>
              <boxGeometry args={[0.32, 0.32, 0.1]} />
              <meshStandardMaterial color="#D97706" roughness={0.82} />
            </mesh>
          ))}
        </group>
        {/* Architectural Steel & Tempered-Glass Coffee Table */}
        <group position={[0, 0.05, -0.45]}>
          {[-0.64, 0.64].map((lx, li) =>
            [-0.32, 0.32].map((lz, lzi) => (
              <mesh key={`ct-${li}-${lzi}`} position={[lx, 0.21, lz]}>
                <boxGeometry args={[0.032, 0.42, 0.032]} />
                <meshStandardMaterial color="#1E293B" metalness={0.75} roughness={0.3} />
              </mesh>
            ))
          )}
          <mesh position={[0, 0.43, 0]}>
            <boxGeometry args={[1.42, 0.025, 0.76]} />
            <meshStandardMaterial color="#E0F2FE" transparent opacity={0.48} roughness={0.08} />
          </mesh>
          {/* Decorative coffee table tray & ceramic cup */}
          <mesh position={[0, 0.455, 0]}>
            <boxGeometry args={[0.42, 0.02, 0.28]} />
            <meshStandardMaterial color="#78350F" roughness={0.45} />
          </mesh>
        </group>
      </group>
      <IndoorOfficePlanter position={[10.8, 0.04, 49.4]} scale={1.1} />

      {/* ================= 2. RUANG MEETING UTAMA / BOARDROOM (X: 12..24, Z: 48..57.8) + KORIDOR EKSEKUTIF (Z: 57.8..59.8) ================= */}
      {/* Dedicated Sunlit Executive Access Corridor along South Glass Curtain Wall (X: 12..24, Z: 57.8..59.8) so staff reach Ruang Kepala Pabrik WITHOUT passing through Ruang Meeting! */}
      <mesh position={[18.0, 0.044, 58.8]}>
        <boxGeometry args={[11.8, 0.008, 1.32]} />
        <meshStandardMaterial color="#94A3B8" roughness={0.85} />
      </mesh>
      {/* Corridor recessed linear LED light runner */}
      <mesh position={[18.0, 3.04, 58.8]}>
        <boxGeometry args={[10.5, 0.04, 0.07]} />
        <meshStandardMaterial color="#FFFBEB" emissive="#FEF3C7" emissiveIntensity={1.15} />
      </mesh>
      {/* Horizontal Aluminum-Framed Glass Wall separating Boardroom from Executive Corridor (Z = 57.8) with Boardroom's own swing door at X = 21.0 */}
      <GlassPartitionWallX z={57.8} xStart={12.0} xEnd={24.0} doorX={21.0} doorWidth={1.5} />
      {/* Boardroom East Glass Wall at X = 24.0 (Z = 48.2..57.8 — leaving Z = 57.8..59.8 completely open as Corridor Portal!) */}
      <GlassPartitionWall x={24} zStart={48.2} zEnd={57.8} />

      {/* Real Vertical Acoustic Wood-Slat Feature Wall on West Wall (X = 12.12, Z = 50.2..55.8) */}
      <group position={[12.12, 0, 53.0]}>
        {/* Dark acoustic felt backing panel */}
        <mesh position={[0, 1.55, 0]}>
          <boxGeometry args={[0.03, 2.7, 5.4]} />
          <meshStandardMaterial color="#1E293B" roughness={0.9} />
        </mesh>
        {/* 18 individual vertical oak wood slats */}
        {Array.from({ length: 18 }).map((_, si) => (
          <mesh key={si} position={[0.028, 1.55, -2.55 + si * 0.3]}>
            <boxGeometry args={[0.032, 2.66, 0.14]} />
            <meshStandardMaterial color="#A16207" roughness={0.55} />
          </mesh>
        ))}
        {/* 85" 4K Presentation Display + Soundbar + Live Factory KPI Texture */}
        <mesh position={[0.07, 1.66, 0]}>
          <boxGeometry args={[0.055, 1.32, 2.32]} />
          <meshStandardMaterial color="#0F172A" roughness={0.3} />
        </mesh>
        <mesh position={[0.102, 1.66, 0]} rotation={[0, Math.PI / 2, 0]} userData={{ dynamic: true }}>
          <planeGeometry args={[2.2, 1.2]} />
          <meshBasicMaterial map={boardroomScreenTex} />
        </mesh>
        {/* Video-conference soundbar & webcam */}
        <mesh position={[0.085, 0.94, 0]}>
          <boxGeometry args={[0.06, 0.07, 0.95]} />
          <meshStandardMaterial color="#334155" metalness={0.5} roughness={0.4} />
        </mesh>
      </group>

      {/* Boardroom 10-Seat Walnut Conference Table with Power Grommets & Spiderphone */}
      <group position={[18.2, 0, 53.0]}>
        {/* Main walnut tabletop with dark chamfered under-bevel */}
        <mesh position={[0, 0.74, 0]}>
          <boxGeometry args={[6.4, 0.06, 2.25]} />
          <meshStandardMaterial color="#5C4033" roughness={0.36} />
        </mesh>
        <mesh position={[0, 0.70, 0]}>
          <boxGeometry args={[6.2, 0.03, 2.05]} />
          <meshStandardMaterial color="#1E293B" metalness={0.6} roughness={0.35} />
        </mesh>
        {/* 3 Architectural Y-Pedestal Steel Table Bases */}
        {[-2.1, 0, 2.1].map((lx, li) => (
          <group key={li} position={[lx, 0, 0]}>
            <mesh position={[0, 0.36, 0]}>
              <boxGeometry args={[0.16, 0.68, 0.42]} />
              <meshStandardMaterial color="#1E293B" metalness={0.7} roughness={0.32} />
            </mesh>
            <mesh position={[0, 0.035, 0]}>
              <boxGeometry args={[0.32, 0.05, 1.48]} />
              <meshStandardMaterial color="#334155" metalness={0.75} roughness={0.28} />
            </mesh>
          </group>
        ))}
        {/* 3 Brushed Aluminum Power/HDMI Cable Grommet Boxes */}
        {[-1.8, 0, 1.8].map((gx, gi) => (
          <mesh key={gi} position={[gx, 0.774, 0]}>
            <boxGeometry args={[0.42, 0.012, 0.16]} />
            <meshStandardMaterial color="#94A3B8" metalness={0.85} roughness={0.22} />
          </mesh>
        ))}
        {/* Central Conference Spiderphone + Glass Water Carafe */}
        <mesh position={[0, 0.79, 0.28]}>
          <cylinderGeometry args={[0.14, 0.16, 0.04, 6]} />
          <meshStandardMaterial color="#0F172A" roughness={0.35} />
        </mesh>
        <mesh position={[-0.75, 0.87, 0.15]}>
          <cylinderGeometry args={[0.045, 0.06, 0.22, 10]} />
          <meshStandardMaterial color="#BAE6FD" transparent opacity={0.55} roughness={0.1} />
        </mesh>
        {/* 10 Full Ergonomic Conference Chairs (5 North, 5 South) */}
        {[-2.2, -1.1, 0, 1.1, 2.2].map((cx, ci) =>
          [-1.48, 1.48].map((cz, czi) => (
            <ErgonomicOfficeChair
              key={`mch-${ci}-${czi}`}
              position={[cx, 0.04, cz]}
              rotationY={cz > 0 ? Math.PI : 0}
              seatColor="#1E293B"
              backColor="#334155"
              executive
            />
          ))
        )}
      </group>

      {/* Boardroom Refreshment Credenza + Water Dispenser + Lemari Dokumen + Wall Clock + AC Split */}
      <DocumentCabinet position={[16.2, 0.04, 48.72]} rotationY={0} variant="low_credenza" />
      <WaterDispenser position={[22.8, 0.04, 48.88]} rotationY={0} />
      <DocumentCabinet position={[23.35, 0.04, 51.0]} rotationY={-Math.PI / 2} variant="glass_bookshelf" />
      <WallSplitAC position={[18.2, 2.86, 48.28]} rotationY={0} />
      <WallClock position={[12.24, 2.52, 49.8]} rotationY={Math.PI / 2} />
      <IndoorOfficePlanter position={[13.2, 0.04, 56.8]} />

      {/* ================= 3. OPEN-SPACE OFFICE DEPARTEMEN (X: 24..58, Z: 48..60) ================= */}
      {/* PPIC & Production Planning (X: 24..34) — 2 Detailed 4-Seat Bench Islands */}
      {renderBenchIsland(29.0, 51.2, 'ppic-north', '#0284C7')}
      {renderBenchIsland(29.0, 57.1, 'ppic-south', '#0284C7')}

      {/* Logistik & Supply Chain (X: 34..45) — 2 Detailed 4-Seat Bench Islands */}
      {renderBenchIsland(39.5, 51.2, 'log-north', '#0F4C81')}
      {renderBenchIsland(39.5, 57.1, 'log-south', '#0F4C81')}

      {/* QA/QC, HRGA & Finance (X: 50..58) — 2 Detailed 4-Seat Bench Islands */}
      {renderBenchIsland(53.8, 51.2, 'dept-north', '#0D9488')}
      {renderBenchIsland(53.8, 57.1, 'dept-south', '#0D9488')}

      {/* Freestanding Visual KPI / Kanban Glass Whiteboard between PPIC & Logistik (X = 34.3, Z = 54.0) */}
      <group position={[34.3, 0.04, 54.0]}>
        {[-0.65, 0.65].map((lz, li) => (
          <mesh key={li} position={[0, 0.92, lz]}>
            <boxGeometry args={[0.045, 1.84, 0.045]} />
            <meshStandardMaterial color="#334155" metalness={0.7} roughness={0.3} />
          </mesh>
        ))}
        <mesh position={[0, 1.25, 0]}>
          <boxGeometry args={[0.036, 1.12, 1.48]} />
          <meshStandardMaterial color="#F8FAFC" roughness={0.2} />
        </mesh>
        {/* Colorful magnetic Kanban sticky cards on board */}
        {[-0.45, -0.15, 0.15, 0.45].map((kz, ki) => (
          <mesh key={ki} position={[0.022, 1.38 - (ki % 2) * 0.22, kz]}>
            <boxGeometry args={[0.008, 0.16, 0.2]} />
            <meshStandardMaterial color={['#38BDF8', '#34D399', '#FBBF24', '#F87171'][ki]} roughness={0.4} />
          </mesh>
        ))}
      </group>

      {/* Open-Space Document Archive Banks (`Lemari Dokumen`) along North Knee-Wall & Department Boundaries */}
      <DocumentCabinet position={[25.8, 0.04, 48.62]} rotationY={0} variant="low_credenza" />
      <DocumentCabinet position={[34.0, 0.04, 48.66]} rotationY={0} variant="steel_4drawer" />
      <DocumentCabinet position={[34.6, 0.04, 48.66]} rotationY={0} variant="steel_4drawer" />
      <DocumentCabinet position={[36.4, 0.04, 48.62]} rotationY={0} variant="low_credenza" />
      <DocumentCabinet position={[52.0, 0.04, 48.62]} rotationY={0} variant="low_credenza" />
      <DocumentCabinet position={[57.35, 0.04, 51.0]} rotationY={-Math.PI / 2} variant="glass_bookshelf" />
      <DocumentCabinet position={[57.35, 0.04, 52.4]} rotationY={-Math.PI / 2} variant="glass_bookshelf" />

      {/* Open-Space Hydration Station: Standing Water Dispenser near Staircase/Logistik (X = 45.6, Z = 48.88) */}
      <WaterDispenser position={[45.6, 0.04, 48.88]} rotationY={0} />

      {/* 3 Wall-Mounted AC Split Units along North Architectural Bulkhead */}
      <WallSplitAC position={[29.0, 2.86, 48.28]} rotationY={0} />
      <WallSplitAC position={[39.5, 2.86, 48.28]} rotationY={0} />
      <WallSplitAC position={[53.8, 2.86, 48.28]} rotationY={0} />

      {/* Architectural Stainless & Glass Balustrade around Grand Staircase Landing (X: 46.6..49.6, Z: 51.2..56.0) */}
      <group position={[46.6, 0.04, 53.6]}>
        <mesh position={[0, 0.54, 0]}>
          <boxGeometry args={[0.024, 0.96, 4.76]} />
          <meshStandardMaterial color="#BAE6FD" transparent opacity={0.38} roughness={0.08} depthWrite={false} />
        </mesh>
        {/* Oak top handrail */}
        <mesh position={[0, 1.04, 0]}>
          <boxGeometry args={[0.075, 0.05, 4.86]} />
          <meshStandardMaterial color="#B47B44" roughness={0.42} />
        </mesh>
        {/* Stainless balusters */}
        {[-2.35, -1.18, 0, 1.18, 2.35].map((bz, bi) => (
          <mesh key={bi} position={[0, 0.52, bz]}>
            <cylinderGeometry args={[0.022, 0.022, 1.02, 8]} />
            <meshStandardMaterial color="#CBD5E1" metalness={0.85} roughness={0.22} />
          </mesh>
        ))}
      </group>
      <group position={[48.1, 0.04, 51.2]}>
        <mesh position={[0, 0.54, 0]}>
          <boxGeometry args={[2.96, 0.96, 0.024]} />
          <meshStandardMaterial color="#BAE6FD" transparent opacity={0.38} roughness={0.08} depthWrite={false} />
        </mesh>
        <mesh position={[0, 1.04, 0]}>
          <boxGeometry args={[3.04, 0.05, 0.075]} />
          <meshStandardMaterial color="#B47B44" roughness={0.42} />
        </mesh>
        {[-1.45, 0, 1.45].map((bx, bi) => (
          <mesh key={bi} position={[bx, 0.52, 0]}>
            <cylinderGeometry args={[0.022, 0.022, 1.02, 8]} />
            <meshStandardMaterial color="#CBD5E1" metalness={0.85} roughness={0.22} />
          </mesh>
        ))}
      </group>

      {/* Detailed Shared Multifunction Photocopier / Print Hub + Shredder (X = 50.8, Z = 57.6) */}
      <group position={[50.8, 0.04, 57.6]}>
        {/* Lower paper-tray pedestal */}
        <mesh position={[0, 0.34, 0]}>
          <boxGeometry args={[0.72, 0.68, 0.66]} />
          <meshStandardMaterial color="#F1F5F9" roughness={0.35} />
        </mesh>
        {[0.14, 0.32, 0.5].map((ty, ti) => (
          <mesh key={ti} position={[0, ty, 0.335]}>
            <boxGeometry args={[0.62, 0.14, 0.015]} />
            <meshStandardMaterial color="#E2E8F0" roughness={0.32} />
          </mesh>
        ))}
        {/* Dark output slot + scanner top + ADF feeder + angled touchscreen */}
        <mesh position={[0, 0.78, 0]}>
          <boxGeometry args={[0.74, 0.2, 0.68]} />
          <meshStandardMaterial color="#334155" roughness={0.45} />
        </mesh>
        <mesh position={[0, 0.94, 0]}>
          <boxGeometry args={[0.76, 0.12, 0.66]} />
          <meshStandardMaterial color="#F8FAFC" roughness={0.3} />
        </mesh>
        <mesh position={[0.26, 0.98, 0.36]} rotation={[-0.5, 0, 0]}>
          <boxGeometry args={[0.2, 0.12, 0.02]} />
          <meshStandardMaterial color="#0F172A" emissive="#38BDF8" emissiveIntensity={0.65} />
        </mesh>
        {/* Adjacent Document Shredder */}
        <mesh position={[0.62, 0.3, 0.04]}>
          <boxGeometry args={[0.34, 0.6, 0.28]} />
          <meshStandardMaterial color="#1E293B" roughness={0.5} />
        </mesh>
      </group>

      {/* Open-Space Indoor Planters & Full K3 Fire Safety Coverage (5 APARs <=15m, 2 Indoor Hydrant Boxes, 3 Illuminated EXIT Signs) */}
      <IndoorOfficePlanter position={[25.1, 0.04, 54.0]} />
      <IndoorOfficePlanter position={[45.4, 0.04, 54.2]} />
      <IndoorOfficePlanter position={[57.1, 0.04, 54.2]} />

      {/* 5 APARs across 84 m Floor 2 (Permenaker 04/1980 <= 15 m spacing) */}
      <OfficeAparUnit position={[1.2, 0.04, 57.1]} />
      <OfficeAparUnit position={[24.5, 0.04, 57.4]} />
      <OfficeAparUnit position={[49.5, 0.04, 51.05]} />
      <OfficeAparUnit position={[58.3, 0.04, 50.6]} />
      <OfficeAparUnit position={[73.2, 0.04, 56.5]} />

      {/* 2 Indoor Hydrant Boxes + Manual Call Point Fire Alarms (SNI 03-1745) */}
      <IndoorHydrantBox position={[24.5, 0.04, 48.25]} rotationY={0} />
      <IndoorHydrantBox position={[66.85, 0.04, 55.2]} rotationY={-Math.PI / 2} />

      {/* 3 Illuminated K3 Green EXIT Signs (West Fire Escape, Grand Staircase, East Fire Escape) */}
      <EmergencyExitSign position={[0.24, 2.52, 58.2]} rotationY={Math.PI / 2} />
      <EmergencyExitSign position={[48.1, 2.65, 51.2]} rotationY={0} />
      <EmergencyExitSign position={[83.76, 2.52, 58.2]} rotationY={-Math.PI / 2} />

      {/* ================= 4. PANTRY & COFFEE BAR MODERN (X: 58..67, Z: 48..60) ================= */}
      {/* North Kitchenette Counter: Oak lower cabinets + Quartz Countertop + Undermount Sink + Gooseneck Faucet + Espresso Machine + Microwave */}
      <group position={[62.2, 0.04, 48.88]}>
        {/* Lower oak cabinet bank */}
        <mesh position={[0, 0.42, 0]}>
          <boxGeometry args={[5.4, 0.84, 0.72]} />
          <meshStandardMaterial color="#92400E" roughness={0.48} />
        </mesh>
        {/* Individual cabinet doors + chrome pulls */}
        {[-2.0, -1.2, -0.4, 0.4, 1.2, 2.0].map((dx, di) => (
          <group key={di} position={[dx, 0.42, 0.365]}>
            <mesh>
              <boxGeometry args={[0.74, 0.76, 0.016]} />
              <meshStandardMaterial color="#A16207" roughness={0.45} />
            </mesh>
            <mesh position={[0.26, 0.18, 0.018]}>
              <boxGeometry args={[0.016, 0.16, 0.018]} />
              <meshStandardMaterial color="#E2E8F0" metalness={0.85} roughness={0.2} />
            </mesh>
          </group>
        ))}
        {/* White quartz countertop */}
        <mesh position={[0, 0.865, 0.02]}>
          <boxGeometry args={[5.5, 0.05, 0.78]} />
          <meshStandardMaterial color="#F8FAFC" roughness={0.2} />
        </mesh>
        {/* Stainless undermount sink + gooseneck chrome faucet */}
        <mesh position={[-1.2, 0.892, 0.02]}>
          <boxGeometry args={[0.72, 0.014, 0.46]} />
          <meshStandardMaterial color="#94A3B8" metalness={0.85} roughness={0.22} />
        </mesh>
        <mesh position={[-1.2, 1.05, -0.22]}>
          <cylinderGeometry args={[0.016, 0.022, 0.32, 8]} />
          <meshStandardMaterial color="#E2E8F0" metalness={0.9} roughness={0.18} />
        </mesh>
        <mesh position={[-1.2, 1.2, -0.14]} rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.014, 0.014, 0.18, 8]} />
          <meshStandardMaterial color="#E2E8F0" metalness={0.9} roughness={0.18} />
        </mesh>
        {/* Commercial Espresso Coffee Machine */}
        <group position={[0.45, 0.89, -0.04]}>
          <mesh position={[0, 0.22, 0]}>
            <boxGeometry args={[0.62, 0.44, 0.44]} />
            <meshStandardMaterial color="#1E293B" metalness={0.65} roughness={0.28} />
          </mesh>
          <mesh position={[0, 0.38, 0.225]}>
            <boxGeometry args={[0.56, 0.12, 0.018]} />
            <meshStandardMaterial color="#CBD5E1" metalness={0.85} roughness={0.2} />
          </mesh>
          {[-0.12, 0.12].map((cx, ci) => (
            <mesh key={ci} position={[cx, 0.08, 0.14]}>
              <cylinderGeometry args={[0.036, 0.03, 0.08, 10]} />
              <meshStandardMaterial color="#FFFFFF" roughness={0.25} />
            </mesh>
          ))}
        </group>
        {/* Stainless Microwave Oven */}
        <group position={[1.8, 0.89, -0.04]}>
          <mesh position={[0, 0.17, 0]}>
            <boxGeometry args={[0.56, 0.34, 0.4]} />
            <meshStandardMaterial color="#CBD5E1" metalness={0.7} roughness={0.28} />
          </mesh>
          <mesh position={[-0.07, 0.17, 0.205]}>
            <boxGeometry args={[0.36, 0.24, 0.012]} />
            <meshStandardMaterial color="#0F172A" roughness={0.2} />
          </mesh>
        </group>
        {/* Overhead matte-white pantry cabinets + warm under-cabinet LED strip */}
        <mesh position={[0, 2.02, -0.18]}>
          <boxGeometry args={[5.3, 0.72, 0.4]} />
          <meshStandardMaterial color="#F1F5F9" roughness={0.36} />
        </mesh>
        <mesh position={[0, 1.65, -0.16]}>
          <boxGeometry args={[5.0, 0.016, 0.04]} />
          <meshStandardMaterial color="#FEF3C7" emissive="#FDE68A" emissiveIntensity={1.2} />
        </mesh>
      </group>

      {/* Double-Door Stainless Refrigerator with Vertical Chrome Handles & Ice Dispenser */}
      <group position={[65.8, 0.04, 49.0]}>
        <mesh position={[0, 0.98, 0]}>
          <boxGeometry args={[0.96, 1.96, 0.8]} />
          <meshStandardMaterial color="#CBD5E1" metalness={0.76} roughness={0.24} />
        </mesh>
        <mesh position={[0, 0.98, 0.404]}>
          <boxGeometry args={[0.014, 1.92, 0.01]} />
          <meshStandardMaterial color="#334155" />
        </mesh>
        {[-0.06, 0.06].map((hx, hi) => (
          <mesh key={hi} position={[hx, 1.18, 0.435]}>
            <cylinderGeometry args={[0.014, 0.014, 0.72, 8]} />
            <meshStandardMaterial color="#F8FAFC" metalness={0.92} roughness={0.16} />
          </mesh>
        ))}
        <mesh position={[-0.26, 1.24, 0.404]}>
          <boxGeometry args={[0.24, 0.36, 0.014]} />
          <meshStandardMaterial color="#1E293B" roughness={0.35} />
        </mesh>
      </group>

      {/* Pantry Standing Water Dispenser (`Dispenser Air`) */}
      <WaterDispenser position={[58.8, 0.04, 48.92]} rotationY={0} />
      {/* Pantry Wall-Mounted AC Split */}
      <WallSplitAC position={[62.5, 2.86, 48.28]} rotationY={0} />

      {/* Architectural Ribbed-Wood Coffee Bar Island + 4 Detailed Barstools */}
      <group position={[62.4, 0.04, 52.8]}>
        <mesh position={[0, 0.5, 0]}>
          <boxGeometry args={[3.8, 1.0, 0.92]} />
          <meshStandardMaterial color="#3F2E21" roughness={0.46} />
        </mesh>
        {Array.from({ length: 14 }).map((_, si) => (
          <mesh key={si} position={[-1.72 + si * 0.26, 0.5, 0.47]}>
            <boxGeometry args={[0.08, 0.94, 0.025]} />
            <meshStandardMaterial color="#92400E" roughness={0.52} />
          </mesh>
        ))}
        <mesh position={[0, 1.025, 0.06]}>
          <boxGeometry args={[3.98, 0.055, 1.12]} />
          <meshStandardMaterial color="#F8FAFC" roughness={0.2} />
        </mesh>
        {[-1.35, -0.45, 0.45, 1.35].map((sx, si) => (
          <group key={si} position={[sx, 0, 0.88]}>
            {[
              [-0.14, -0.14],
              [0.14, -0.14],
              [-0.14, 0.14],
              [0.14, 0.14],
            ].map(([lx, lz], li) => (
              <mesh key={li} position={[lx, 0.36, lz]}>
                <cylinderGeometry args={[0.014, 0.012, 0.72, 8]} />
                <meshStandardMaterial color="#1E293B" metalness={0.7} roughness={0.35} />
              </mesh>
            ))}
            <mesh position={[0, 0.24, 0]} rotation={[Math.PI / 2, 0, 0]}>
              <torusGeometry args={[0.17, 0.01, 6, 14]} />
              <meshStandardMaterial color="#CBD5E1" metalness={0.85} roughness={0.2} />
            </mesh>
            <mesh position={[0, 0.74, 0]}>
              <cylinderGeometry args={[0.19, 0.17, 0.055, 14]} />
              <meshStandardMaterial color="#D97706" roughness={0.52} />
            </mesh>
            <mesh position={[0, 0.89, 0.16]} rotation={[-0.12, 0, 0]}>
              <boxGeometry args={[0.32, 0.2, 0.045]} />
              <meshStandardMaterial color="#B45309" roughness={0.55} />
            </mesh>
          </group>
        ))}
      </group>

      {/* 2 Casual Café Breakout Tables with 3 Scandinavian Chairs each (Z = 57.4) */}
      {[60.4, 64.6].map((tx, ti) => (
        <group key={`cafe-${ti}`} position={[tx, 0.04, 57.4]}>
          <mesh position={[0, 0.74, 0]}>
            <cylinderGeometry args={[0.65, 0.65, 0.048, 18]} />
            <meshStandardMaterial color="#E5C08D" roughness={0.42} />
          </mesh>
          <mesh position={[0, 0.37, 0]}>
            <cylinderGeometry args={[0.045, 0.055, 0.72, 10]} />
            <meshStandardMaterial color="#1E293B" metalness={0.7} roughness={0.32} />
          </mesh>
          <mesh position={[0, 0.025, 0]}>
            <cylinderGeometry args={[0.28, 0.3, 0.04, 14]} />
            <meshStandardMaterial color="#1E293B" metalness={0.7} roughness={0.32} />
          </mesh>
          {[0, (Math.PI * 2) / 3, (Math.PI * 4) / 3].map((ang, ci) => (
            <group key={ci} position={[Math.cos(ang) * 0.9, 0, Math.sin(ang) * 0.9]} rotation={[0, -ang - Math.PI / 2, 0]}>
              <mesh position={[0, 0.22, 0]}>
                <cylinderGeometry args={[0.022, 0.16, 0.44, 4]} />
                <meshStandardMaterial color="#78350F" roughness={0.55} />
              </mesh>
              <mesh position={[0, 0.45, 0]}>
                <boxGeometry args={[0.42, 0.045, 0.4]} />
                <meshStandardMaterial color="#F8FAFC" roughness={0.4} />
              </mesh>
              <mesh position={[0, 0.68, -0.19]} rotation={[-0.12, 0, 0]}>
                <boxGeometry args={[0.42, 0.38, 0.04]} />
                <meshStandardMaterial color="#F8FAFC" roughness={0.4} />
              </mesh>
            </group>
          ))}
        </group>
      ))}

      {/* ================= 5. MUSHOLAH MINI LANTAI 2 (X: 67..73.5, Z: 48..56.2 + Wudhu Z: 57.6..59.5) ================= */}
      {/* Open-Concept Musholah — ZERO unnecessary front/internal sekat! Only West Qibla Mihrab Wall (X = 67) & East Toilet Wall (X = 73.5) */}
      <mesh position={[67.0, 1.55, 52.1]}>
        <boxGeometry args={[0.14, 3.1, 8.2]} />
        <meshStandardMaterial color="#F1F5F9" roughness={0.48} />
      </mesh>
      <mesh position={[73.5, 1.55, 52.1]}>
        <boxGeometry args={[0.14, 3.1, 8.2]} />
        <meshStandardMaterial color="#F1F5F9" roughness={0.48} />
      </mesh>

      {/* Emerald Prayer Carpet with Golden Directional Shaf Lines facing Qibla (West -X) */}
      <mesh position={[70.25, 0.05, 52.1]}>
        <boxGeometry args={[5.9, 0.03, 7.4]} />
        <meshStandardMaterial color="#065F46" roughness={0.88} />
      </mesh>
      {[68.6, 70.1, 71.6].map((rx, ri) => (
        <group key={ri}>
          <mesh position={[rx, 0.07, 52.1]}>
            <boxGeometry args={[0.92, 0.012, 6.6]} />
            <meshStandardMaterial color="#047857" roughness={0.86} />
          </mesh>
          <mesh position={[rx - 0.45, 0.074, 52.1]}>
            <boxGeometry args={[0.045, 0.01, 6.6]} />
            <meshStandardMaterial color="#FACC15" roughness={0.5} />
          </mesh>
        </group>
      ))}

      {/* Architectural Timber Mihrab Arch Niche with Warm Backlit Golden Halo (West Qibla Wall X = 67.14) */}
      <group position={[67.14, 0.04, 52.1]}>
        <mesh position={[0, 1.48, 0]}>
          <boxGeometry args={[0.12, 2.8, 2.5]} />
          <meshStandardMaterial color="#78350F" roughness={0.5} />
        </mesh>
        <mesh position={[0.065, 1.42, 0]}>
          <boxGeometry args={[0.03, 2.32, 1.78]} />
          <meshStandardMaterial color="#FEF3C7" emissive="#F59E0B" emissiveIntensity={0.35} roughness={0.4} />
        </mesh>
        {[-1.08, -0.96, 0.96, 1.08].map((mz, mi) => (
          <mesh key={mi} position={[0.07, 1.45, mz]}>
            <boxGeometry args={[0.04, 2.5, 0.05]} />
            <meshStandardMaterial color="#D97706" metalness={0.65} roughness={0.35} />
          </mesh>
        ))}
        <mesh position={[0.085, 2.24, 0]}>
          <boxGeometry args={[0.02, 0.36, 1.1]} />
          <meshStandardMaterial color="#064E3B" roughness={0.45} />
        </mesh>
      </group>

      {/* Wooden Lemari Mukena / Sajadah & Al-Qur'an Cabinet (X = 73.05, Z = 50.4) */}
      <DocumentCabinet position={[73.05, 0.04, 50.4]} rotationY={-Math.PI / 2} variant="glass_bookshelf" />
      <WallSplitAC position={[70.25, 2.66, 48.26]} rotationY={0} />
      <WallClock position={[73.38, 2.35, 53.5]} rotationY={-Math.PI / 2} />

      {/* Detailed Wudhu Area (South of Musholah: X: 67.5..73.0, Z: 57.6..59.5) */}
      <group position={[70.25, 0.04, 58.6]}>
        <mesh position={[0, 0.08, 0]}>
          <boxGeometry args={[5.2, 0.16, 1.75]} />
          <meshStandardMaterial color="#CBD5E1" roughness={0.45} />
        </mesh>
        <mesh position={[0, 0.166, -0.25]}>
          <boxGeometry args={[4.6, 0.015, 0.42]} />
          <meshStandardMaterial color="#475569" metalness={0.65} roughness={0.38} />
        </mesh>
        {[-1.7, -0.58, 0.58, 1.7].map((wx, wi) => (
          <group key={wi} position={[wx, 0.72, 0.72]}>
            <mesh position={[0, 0, 0.04]}>
              <cylinderGeometry args={[0.04, 0.04, 0.04, 10]} />
              <meshStandardMaterial color="#E2E8F0" metalness={0.88} roughness={0.2} />
            </mesh>
            <mesh position={[0, 0, -0.06]} rotation={[Math.PI / 2, 0, 0]}>
              <cylinderGeometry args={[0.016, 0.016, 0.18, 8]} />
              <meshStandardMaterial color="#E2E8F0" metalness={0.9} roughness={0.18} />
            </mesh>
          </group>
        ))}
      </group>

      {/* ================= 6. EXPANDED TOILET LANTAI 2 — PRIA & WANITA (X: 73.5..84.0, Z: 48..60) ================= */}
      {/* Solid Full-Height Center Dividing Wall separating TOILET PRIA (73.5..78.75) & TOILET WANITA (78.75..84.0) */}
      <mesh position={[78.75, 1.55, 52.15]}>
        <boxGeometry args={[0.16, 3.1, 8.1]} />
        <meshStandardMaterial color="#F1F5F9" roughness={0.48} />
      </mesh>
      {/* Solid South Restroom Entrance Wall at Z = 56.2 (leaving two 1.05 m framed doorways at X = 75.2 PRIA & X = 80.4 WANITA) */}
      {/* Wall segment West of Pria Door: X = 73.5..74.67 */}
      <mesh position={[74.08, 1.55, 56.2]}>
        <boxGeometry args={[1.18, 3.1, 0.16]} />
        <meshStandardMaterial color="#F1F5F9" roughness={0.48} />
      </mesh>
      {/* Header above Pria Door: X = 74.67..75.73 */}
      <mesh position={[75.2, 2.66, 56.2]}>
        <boxGeometry args={[1.12, 0.88, 0.16]} />
        <meshStandardMaterial color="#F1F5F9" roughness={0.48} />
      </mesh>
      {/* Wall segment between Pria & Wanita Doors: X = 75.73..79.87 */}
      <mesh position={[77.8, 1.55, 56.2]}>
        <boxGeometry args={[4.16, 3.1, 0.16]} />
        <meshStandardMaterial color="#F1F5F9" roughness={0.48} />
      </mesh>
      {/* Header above Wanita Door: X = 79.87..80.93 */}
      <mesh position={[80.4, 2.66, 56.2]}>
        <boxGeometry args={[1.12, 0.88, 0.16]} />
        <meshStandardMaterial color="#F1F5F9" roughness={0.48} />
      </mesh>
      {/* Wall segment East of Wanita Door: X = 80.93..84.0 */}
      <mesh position={[82.46, 1.55, 56.2]}>
        <boxGeometry args={[3.08, 3.1, 0.16]} />
        <meshStandardMaterial color="#F1F5F9" roughness={0.48} />
      </mesh>

      {/* Two Framed Restroom Entrance Doors with Handles, Kickplates & Color-Coded Illuminated Plaques */}
      <RestroomEntranceDoor x={75.2} z={56.2} accentColor="#2563EB" doorWidth={1.05} />
      <RestroomEntranceDoor x={80.4} z={56.2} accentColor="#DB2777" doorWidth={1.05} />

      {/* ----- 6A. TOILET PRIA (X: 73.5..78.75, Z: 48.1..56.2) ----- */}
      {/* 3 Wall-Hung Ceramic Urinals with Frosted Glass Privacy Dividers along West Wall (X = 73.75) */}
      {[51.8, 53.0, 54.2].map((uz, ui) => (
        <group key={`urin-${ui}`} position={[73.76, 0.04, uz]}>
          {/* Ceramic urinal bowl */}
          <mesh position={[0.12, 0.86, 0]}>
            <boxGeometry args={[0.26, 0.62, 0.34]} />
            <meshStandardMaterial color="#FFFFFF" roughness={0.18} />
          </mesh>
          {/* Chrome auto-flush valve */}
          <mesh position={[0.08, 1.24, 0]}>
            <cylinderGeometry args={[0.02, 0.02, 0.14, 8]} />
            <meshStandardMaterial color="#CBD5E1" metalness={0.9} roughness={0.18} />
          </mesh>
          {/* Frosted privacy divider between urinals */}
          {ui < 2 && (
            <mesh position={[0.24, 1.0, 0.6]}>
              <boxGeometry args={[0.46, 1.1, 0.035]} />
              <meshStandardMaterial color="#E2E8F0" roughness={0.35} />
            </mesh>
          )}
        </group>
      ))}
      {/* 2 Clean HPL Toilet Cubicles along North Wall of Toilet Pria (X = 73.58..78.67) — ONLY 1 center divider, zero stray side walls! */}
      <mesh position={[76.12, 1.15, 49.4]}>
        <boxGeometry args={[0.05, 1.92, 2.2]} />
        <meshStandardMaterial color="#94A3B8" roughness={0.42} />
      </mesh>
      {/* Continuous brushed aluminum headrail across both stalls */}
      <mesh position={[76.12, 2.13, 50.48]}>
        <boxGeometry args={[5.05, 0.05, 0.06]} />
        <meshStandardMaterial color="#64748B" metalness={0.78} roughness={0.28} />
      </mesh>
      {[74.85, 77.4].map((tx, ti) => (
        <group key={`pria-wc-${ti}`} position={[tx, 0.04, 49.4]}>
          {/* Front cubicle door raised 18 cm off floor */}
          <mesh position={[0, 1.12, 1.06]}>
            <boxGeometry args={[2.35, 1.88, 0.045]} />
            <meshStandardMaterial color="#CBD5E1" roughness={0.4} />
          </mesh>
          <mesh position={[0.82, 1.05, 1.1]}>
            <cylinderGeometry args={[0.018, 0.018, 0.06, 8]} />
            <meshStandardMaterial color="#475569" metalness={0.85} roughness={0.22} />
          </mesh>
          <CeramicToiletUnit position={[0, 0, -0.52]} rotationY={-Math.PI / 2} />
        </group>
      ))}
      {/* Toilet Pria Quartz Vanity Counter (2 Oval Basins + Faucets + Backlit Mirror + Jet Hand Dryer) along East Wall (X = 78.22) */}
      <group position={[78.22, 0.04, 53.0]}>
        <mesh position={[0, 0.8, 0]}>
          <boxGeometry args={[0.7, 0.12, 3.6]} />
          <meshStandardMaterial color="#F8FAFC" roughness={0.2} />
        </mesh>
        <mesh position={[-0.06, 0.72, 0]}>
          <boxGeometry args={[0.54, 0.14, 3.52]} />
          <meshStandardMaterial color="#CBD5E1" roughness={0.38} />
        </mesh>
        {[-0.85, 0.85].map((bz, bi) => (
          <group key={bi} position={[-0.04, 0.865, bz]}>
            <mesh>
              <cylinderGeometry args={[0.21, 0.17, 0.025, 14]} />
              <meshStandardMaterial color="#FFFFFF" roughness={0.15} />
            </mesh>
            <mesh position={[0.2, 0.12, 0]}>
              <cylinderGeometry args={[0.014, 0.018, 0.22, 8]} />
              <meshStandardMaterial color="#E2E8F0" metalness={0.9} roughness={0.18} />
            </mesh>
            <mesh position={[0.14, 0.22, 0]} rotation={[0, 0, Math.PI / 2]}>
              <cylinderGeometry args={[0.012, 0.012, 0.14, 8]} />
              <meshStandardMaterial color="#E2E8F0" metalness={0.9} roughness={0.18} />
            </mesh>
            <mesh position={[0.16, 0.08, 0.2]}>
              <cylinderGeometry args={[0.03, 0.03, 0.14, 10]} />
              <meshStandardMaterial color="#38BDF8" roughness={0.25} />
            </mesh>
          </group>
        ))}
        {/* Backlit Vanity Mirror */}
        <mesh position={[0.4, 1.62, 0]}>
          <boxGeometry args={[0.024, 1.2, 3.45]} />
          <meshStandardMaterial color="#FEF3C7" emissive="#FDE68A" emissiveIntensity={0.85} />
        </mesh>
        <mesh position={[0.37, 1.62, 0]}>
          <boxGeometry args={[0.032, 1.1, 3.34]} />
          <meshStandardMaterial color="#E0F2FE" metalness={0.88} roughness={0.1} />
        </mesh>
        <mesh position={[0.32, 1.24, 2.2]}>
          <boxGeometry args={[0.18, 0.34, 0.26]} />
          <meshStandardMaterial color="#F8FAFC" roughness={0.25} />
        </mesh>
        <mesh position={[-0.05, 0.24, 2.2]}>
          <cylinderGeometry args={[0.12, 0.1, 0.46, 12]} />
          <meshStandardMaterial color="#94A3B8" metalness={0.78} roughness={0.28} />
        </mesh>
      </group>

      {/* ----- 6B. TOILET WANITA (X: 78.75..84.0, Z: 48.1..56.2) ----- */}
      {/* 3 Clean HPL Toilet Cubicles along East Wall (X = 82.6, Z = 49.2, 51.2, 53.2) — ONLY interior dividers between stalls, zero stray North wall! */}
      {[50.2, 52.2, 54.2].map((dz, di) => (
        <mesh key={`wanita-div-${di}`} position={[82.75, 1.15, dz]}>
          <boxGeometry args={[2.15, 1.92, 0.05]} />
          <meshStandardMaterial color="#94A3B8" roughness={0.42} />
        </mesh>
      ))}
      {/* Continuous brushed aluminum headrail along Women's stall fronts */}
      <mesh position={[81.66, 2.13, 51.2]}>
        <boxGeometry args={[0.06, 0.05, 6.0]} />
        <meshStandardMaterial color="#64748B" metalness={0.78} roughness={0.28} />
      </mesh>
      {[49.2, 51.2, 53.2].map((tz, ti) => (
        <group key={`wanita-wc-${ti}`} position={[82.7, 0.04, tz]}>
          <mesh position={[-1.04, 1.12, 0]}>
            <boxGeometry args={[0.045, 1.88, 1.86]} />
            <meshStandardMaterial color="#CBD5E1" roughness={0.4} />
          </mesh>
          <mesh position={[-1.08, 1.05, 0.65]}>
            <cylinderGeometry args={[0.018, 0.018, 0.06, 8]} />
            <meshStandardMaterial color="#475569" metalness={0.85} roughness={0.22} />
          </mesh>
          <CeramicToiletUnit position={[0.55, 0, 0]} rotationY={0} />
        </group>
      ))}
      {/* Full-Width Quartz Washbasin Vanity Counter (3 Oval Basins + Faucets + Backlit Mirror + Hand Dryer) along West Wall (X = 79.32) */}
      <group position={[79.32, 0.04, 52.0]}>
        <mesh position={[0, 0.8, 0]}>
          <boxGeometry args={[0.72, 0.12, 5.2]} />
          <meshStandardMaterial color="#F8FAFC" roughness={0.2} />
        </mesh>
        <mesh position={[0.08, 0.72, 0]}>
          <boxGeometry args={[0.54, 0.14, 5.12]} />
          <meshStandardMaterial color="#CBD5E1" roughness={0.38} />
        </mesh>
        {[-1.65, 0, 1.65].map((bz, bi) => (
          <group key={bi} position={[0.04, 0.865, bz]}>
            <mesh>
              <cylinderGeometry args={[0.22, 0.18, 0.025, 14]} />
              <meshStandardMaterial color="#FFFFFF" roughness={0.15} />
            </mesh>
            <mesh position={[-0.22, 0.12, 0]}>
              <cylinderGeometry args={[0.014, 0.018, 0.22, 8]} />
              <meshStandardMaterial color="#E2E8F0" metalness={0.9} roughness={0.18} />
            </mesh>
            <mesh position={[-0.16, 0.22, 0]} rotation={[0, 0, Math.PI / 2]}>
              <cylinderGeometry args={[0.012, 0.012, 0.14, 8]} />
              <meshStandardMaterial color="#E2E8F0" metalness={0.9} roughness={0.18} />
            </mesh>
            <mesh position={[-0.18, 0.08, 0.22]}>
              <cylinderGeometry args={[0.032, 0.032, 0.14, 10]} />
              <meshStandardMaterial color="#EC4899" roughness={0.25} />
            </mesh>
          </group>
        ))}
        {/* Large Backlit Vanity Mirror with Warm LED Halo */}
        <mesh position={[-0.44, 1.62, 0]}>
          <boxGeometry args={[0.024, 1.24, 5.04]} />
          <meshStandardMaterial color="#FEF3C7" emissive="#FDE68A" emissiveIntensity={0.85} />
        </mesh>
        <mesh position={[-0.41, 1.62, 0]}>
          <boxGeometry args={[0.032, 1.14, 4.92]} />
          <meshStandardMaterial color="#E0F2FE" metalness={0.88} roughness={0.1} />
        </mesh>
        {/* Wall-mounted Jet Hand Dryer + Stainless Pedal Trash Bin */}
        <mesh position={[-0.36, 1.24, 3.05]}>
          <boxGeometry args={[0.18, 0.34, 0.26]} />
          <meshStandardMaterial color="#F8FAFC" roughness={0.25} />
        </mesh>
        <mesh position={[0.05, 0.24, 3.05]}>
          <cylinderGeometry args={[0.13, 0.11, 0.48, 12]} />
          <meshStandardMaterial color="#94A3B8" metalness={0.78} roughness={0.28} />
        </mesh>
      </group>

      {/* Floor 2 Zone Identification Signs (visible inside Floor 2 & from overview) */}
      {showLabels &&
        floor2Signs.map((lbl, idx) => (
          <mesh
            key={`f2lbl-${idx}`}
            position={[lbl.x, 2.86, lbl.z]}
            rotation={[-Math.PI / 2, 0, 0]}
            userData={{ dynamic: true }}
          >
            <planeGeometry args={[4.4, 0.96]} />
            <meshBasicMaterial map={lbl.tex} />
          </mesh>
        ))}
      </group>
    </StaticMeshBatcher>
  );
}
