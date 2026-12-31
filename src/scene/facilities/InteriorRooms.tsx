import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { MASTERPLAN } from '../../config/masterplan';
import { useBakeryStore } from '../../store';
import { StaticMeshBatcher } from '../StaticMeshBatcher';
import { AmenityFloor2 } from './AmenityFloor2';
import { getLabelTexture } from './sceneTextures';

/** Floor 1: Men's & Women's Locker Rooms + Toilets (dual-corridor step-over design) */
function LockerAndToiletWing({
  x0,
  width,
  accentColor,
}: {
  x0: number;
  width: number;
  accentColor: string;
}) {
  const toiletStart = x0 + width - 6.0;
  const lockerCount = Math.floor((width - 7.5) / 1.4);

  return (
    <group>
      {/* Locker banks */}
      {Array.from({ length: lockerCount }).map((_, idx) => {
        const lx = x0 + 1.2 + idx * 1.35;
        return (
          <group key={idx} position={[lx, 0, 52.6]}>
            <mesh position={[0, 0.95, 0]}>
              <boxGeometry args={[0.9, 1.9, 0.55]} />
              <meshStandardMaterial color={accentColor} roughness={0.45} metalness={0.25} />
            </mesh>
            <mesh position={[0, 0.95, 2.8]}>
              <boxGeometry args={[0.9, 1.9, 0.55]} />
              <meshStandardMaterial color="#CBD5E1" roughness={0.45} metalness={0.25} />
            </mesh>
          </group>
        );
      })}
      {/* Step-over hygiene bench separating dirty shoes vs clean boots */}
      <mesh position={[x0 + (width - 6.5) / 2, 0.24, 54.0]}>
        <boxGeometry args={[width - 8.0, 0.46, 0.45]} />
        <meshStandardMaterial color="#D97706" roughness={0.55} />
      </mesh>
      {/* Full-height solid partition wall separating Locker zone from Toilet zone, with framed restroom entrance door */}
      <group position={[toiletStart - 0.12, 0, 0]}>
        {/* North wall segment (Z = 51.0..54.5) */}
        <mesh position={[0, 1.57, 52.75]}>
          <boxGeometry args={[0.14, 3.14, 3.5]} />
          <meshStandardMaterial color="#F1F5F9" roughness={0.48} />
        </mesh>
        {/* Overhead door header (Z = 54.5..55.7, Y = 2.18..3.14) */}
        <mesh position={[0, 2.66, 55.1]}>
          <boxGeometry args={[0.14, 0.96, 1.2]} />
          <meshStandardMaterial color="#F1F5F9" roughness={0.48} />
        </mesh>
        {/* South wall segment (Z = 55.7..57.0) */}
        <mesh position={[0, 1.57, 56.35]}>
          <boxGeometry args={[0.14, 3.14, 1.3]} />
          <meshStandardMaterial color="#F1F5F9" roughness={0.48} />
        </mesh>
        {/* Door frame jambs & header */}
        <mesh position={[0, 1.09, 54.52]}>
          <boxGeometry args={[0.18, 2.18, 0.06]} />
          <meshStandardMaterial color="#334155" metalness={0.4} roughness={0.4} />
        </mesh>
        <mesh position={[0, 1.09, 55.68]}>
          <boxGeometry args={[0.18, 2.18, 0.06]} />
          <meshStandardMaterial color="#334155" metalness={0.4} roughness={0.4} />
        </mesh>
        <mesh position={[0, 2.18, 55.1]}>
          <boxGeometry args={[0.18, 0.06, 1.22]} />
          <meshStandardMaterial color="#334155" metalness={0.4} roughness={0.4} />
        </mesh>
        {/* Framed laminated restroom door (slightly ajar into toilet) + handle + badge */}
        <group position={[0.02, 0, 54.56]} rotation={[0, -0.32, 0]}>
          <mesh position={[0, 1.08, 0.54]}>
            <boxGeometry args={[0.045, 2.14, 1.08]} />
            <meshStandardMaterial color="#E2E8F0" roughness={0.4} />
          </mesh>
          <mesh position={[-0.03, 1.52, 0.54]}>
            <boxGeometry args={[0.012, 0.22, 0.22]} />
            <meshStandardMaterial color={accentColor} roughness={0.35} />
          </mesh>
          <mesh position={[-0.035, 1.02, 0.94]}>
            <boxGeometry args={[0.05, 0.028, 0.12]} />
            <meshStandardMaterial color="#94A3B8" metalness={0.85} roughness={0.22} />
          </mesh>
        </group>
      </group>
      {/* Toilet Cubicles (never opening directly into production!) */}
      {[0, 1, 2].map((i) => (
        <group key={`wc-${i}`} position={[toiletStart + 1.0 + i * 1.65, 0, 52.3]}>
          <mesh position={[0, 1.0, -0.7]}>
            <boxGeometry args={[1.55, 2.0, 0.08]} />
            <meshStandardMaterial color="#E2E8F0" roughness={0.5} />
          </mesh>
          <mesh position={[-0.76, 1.0, 0]}>
            <boxGeometry args={[0.08, 2.0, 1.5]} />
            <meshStandardMaterial color="#CBD5E1" roughness={0.5} />
          </mesh>
          {/* Ceramic toilet */}
          <mesh position={[0, 0.28, -0.25]}>
            <boxGeometry args={[0.42, 0.44, 0.58]} />
            <meshStandardMaterial color="#FFFFFF" roughness={0.22} />
          </mesh>
        </group>
      ))}
      {/* Washbasin vanity counter */}
      <mesh position={[toiletStart + 2.8, 0.78, 56.1]}>
        <boxGeometry args={[4.4, 0.12, 0.6]} />
        <meshStandardMaterial color="#F8FAFC" roughness={0.25} />
      </mesh>
    </group>
  );
}

/** Floor 1: Spacious Open Clinic P3K Room (X: 20..28, Z: 51..57) — No divider, no lactation room, solid rear wall! */
function ClinicRoom() {
  return (
    <group name="clinic-room">
      {/* Two medical examination beds along West side */}
      {[52.6, 54.8].map((bz, bi) => (
        <group key={`bed-${bi}`} position={[21.8, 0, bz]}>
          <mesh position={[0, 0.44, 0]}>
            <boxGeometry args={[2.1, 0.36, 0.88]} />
            <meshStandardMaterial color="#FFFFFF" roughness={0.38} />
          </mesh>
          <mesh position={[-0.78, 0.68, 0]}>
            <boxGeometry args={[0.45, 0.16, 0.8]} />
            <meshStandardMaterial color="#BAE6FD" roughness={0.45} />
          </mesh>
          {/* Steel bed legs */}
          {[-0.92, 0.92].map((lx, li) =>
            [-0.36, 0.36].map((lz, lzi) => (
              <mesh key={`${li}-${lzi}`} position={[lx, 0.14, lz]}>
                <cylinderGeometry args={[0.03, 0.03, 0.28, 6]} />
                <meshStandardMaterial color="#94A3B8" metalness={0.7} roughness={0.3} />
              </mesh>
            ))
          )}
        </group>
      ))}
      {/* Large Medical & First-Aid Cabinet with Red Cross on solid North wall (Z = 51.4) */}
      <mesh position={[24.4, 1.1, 51.42]}>
        <boxGeometry args={[1.6, 1.9, 0.42]} />
        <meshStandardMaterial color="#F8FAFC" roughness={0.35} />
      </mesh>
      <mesh position={[24.4, 1.45, 51.65]}>
        <boxGeometry args={[0.46, 0.14, 0.03]} />
        <meshStandardMaterial color="#DC2626" roughness={0.4} />
      </mesh>
      <mesh position={[24.4, 1.45, 51.65]}>
        <boxGeometry args={[0.14, 0.46, 0.03]} />
        <meshStandardMaterial color="#DC2626" roughness={0.4} />
      </mesh>
      {/* Doctor / Paramedic Consultation Desk & Monitor on East side */}
      <mesh position={[26.4, 0.42, 53.0]}>
        <boxGeometry args={[1.7, 0.78, 0.85]} />
        <meshStandardMaterial color="#E2E8F0" roughness={0.42} />
      </mesh>
      <mesh position={[26.4, 0.82, 53.0]}>
        <boxGeometry args={[1.76, 0.06, 0.92]} />
        <meshStandardMaterial color="#FFFFFF" roughness={0.28} />
      </mesh>
      <mesh position={[26.6, 1.1, 52.82]}>
        <boxGeometry args={[0.52, 0.34, 0.05]} />
        <meshStandardMaterial color="#0F172A" emissive="#0284C7" emissiveIntensity={0.45} />
      </mesh>
      {/* Doctor swivel chair & patient stool */}
      <mesh position={[26.4, 0.46, 52.0]}>
        <boxGeometry args={[0.52, 0.1, 0.52]} />
        <meshStandardMaterial color="#1E3A5F" roughness={0.6} />
      </mesh>
      <mesh position={[26.4, 0.42, 54.0]}>
        <cylinderGeometry args={[0.2, 0.2, 0.08, 12]} />
        <meshStandardMaterial color="#0284C7" roughness={0.5} />
      </mesh>
      {/* Medical handwash sink on East wall */}
      <mesh position={[27.5, 0.82, 55.4]}>
        <boxGeometry args={[0.56, 0.18, 0.76]} />
        <meshStandardMaterial color="#F8FAFC" roughness={0.22} />
      </mesh>
    </group>
  );
}

/** Floor 1: Hall of Certificates, Factory Awards & Production Access Vestibule (X: 28..34, Z: 51..57) */
function CertificatesAndAwardsHall() {
  const certTextures = useMemo(
    () => [
      getLabelTexture('FSSC 22000 v6', 'FOOD SAFETY CERTIFIED', {
        bg: '#FEF9C3',
        fg: '#0F172A',
        subFg: '#0F4C81',
        border: '#CA8A04',
        width: 256,
        height: 180,
        fontSize: 26,
        subFontSize: 14,
      }),
      getLabelTexture('HALAL MUI', 'LPPOM · SERTIFIKAT HALAL', {
        bg: '#ECFDF5',
        fg: '#065F46',
        subFg: '#047857',
        border: '#059669',
        width: 256,
        height: 180,
        fontSize: 28,
        subFontSize: 14,
      }),
      getLabelTexture('BPOM RI · CPPOB', 'CARA PRODUKSI PANGAN BAIK', {
        bg: '#EFF6FF',
        fg: '#1E3A8A',
        subFg: '#2563EB',
        border: '#1D4ED8',
        width: 256,
        height: 180,
        fontSize: 24,
        subFontSize: 14,
      }),
      getLabelTexture('ZERO ACCIDENT K3', 'PENGHARGAAN KEMNAKER RI', {
        bg: '#FEF3C7',
        fg: '#92400E',
        subFg: '#B45309',
        border: '#D97706',
        width: 256,
        height: 180,
        fontSize: 23,
        subFontSize: 14,
      }),
    ],
    []
  );

  return (
    <group name="certificates-awards-hall">
      {/* Open center walkable aisle (X = 29.2..32.8) leading directly to production access door! */}
      {/* West Wall Display Cabinet: Glass-Fronted Dark Walnut & Brass Trophy/Certificate Showcase (X = 28.42) */}
      <group position={[28.42, 0, 54.0]}>
        <mesh position={[0, 1.05, 0]}>
          <boxGeometry args={[0.48, 2.1, 4.2]} />
          <meshStandardMaterial color="#3F2E21" roughness={0.5} />
        </mesh>
        {/* Warm lit display shelves */}
        {[0.55, 1.05, 1.55].map((sy, si) => (
          <mesh key={`ws-${si}`} position={[0.06, sy, 0]}>
            <boxGeometry args={[0.38, 0.04, 3.95]} />
            <meshStandardMaterial color="#FEF3C7" emissive="#FEF3C7" emissiveIntensity={0.28} />
          </mesh>
        ))}
        {/* Golden & Silver Trophies / Plaques inside cabinet */}
        {[-1.35, -0.45, 0.45, 1.35].map((tz, ti) => (
          <group key={`tr-${ti}`} position={[0.08, 0.58, tz]}>
            <mesh position={[0, 0.16, 0]}>
              <cylinderGeometry args={[0.09, 0.05, 0.24, 10]} />
              <meshStandardMaterial
                color={ti % 2 === 0 ? '#FACC15' : '#E2E8F0'}
                metalness={0.85}
                roughness={0.22}
              />
            </mesh>
            <mesh position={[0, 0.03, 0]}>
              <boxGeometry args={[0.14, 0.06, 0.14]} />
              <meshStandardMaterial color="#1E293B" roughness={0.4} />
            </mesh>
            {/* Second-shelf framed brass plaque */}
            <mesh position={[0, 0.66, 0]}>
              <boxGeometry args={[0.05, 0.34, 0.26]} />
              <meshStandardMaterial color="#D97706" metalness={0.72} roughness={0.28} />
            </mesh>
          </group>
        ))}
        {/* Glass showcase front doors */}
        <mesh position={[0.25, 1.05, 0]}>
          <boxGeometry args={[0.03, 1.98, 4.05]} />
          <meshStandardMaterial
            color="#E0F2FE"
            transparent
            opacity={0.26}
            roughness={0.08}
            metalness={0.25}
            depthWrite={false}
          />
        </mesh>
      </group>

      {/* East Wall Display Cabinet: Framed Factory Certificates & Awards Showcase (X = 33.58) */}
      <group position={[33.58, 0, 54.0]}>
        <mesh position={[0, 1.05, 0]}>
          <boxGeometry args={[0.48, 2.1, 4.2]} />
          <meshStandardMaterial color="#3F2E21" roughness={0.5} />
        </mesh>
        {/* Warm lit display shelves */}
        {[0.55, 1.05, 1.55].map((sy, si) => (
          <mesh key={`es-${si}`} position={[-0.06, sy, 0]}>
            <boxGeometry args={[0.38, 0.04, 3.95]} />
            <meshStandardMaterial color="#FEF3C7" emissive="#FEF3C7" emissiveIntensity={0.28} />
          </mesh>
        ))}
        {/* Framed glass display front */}
        <mesh position={[-0.25, 1.05, 0]}>
          <boxGeometry args={[0.03, 1.98, 4.05]} />
          <meshStandardMaterial
            color="#E0F2FE"
            transparent
            opacity={0.26}
            roughness={0.08}
            metalness={0.25}
            depthWrite={false}
          />
        </mesh>
      </group>

      {/* Framed Certificate Plaques mounted on West & East Showcase Walls (dynamic textured planes) */}
      {certTextures.map((tex, idx) => {
        const isWest = idx < 2;
        const zPos = idx % 2 === 0 ? 53.0 : 55.0;
        return (
          <mesh
            key={`cert-${idx}`}
            position={[isWest ? 28.69 : 33.31, 1.78, zPos]}
            rotation={[0, isWest ? Math.PI / 2 : -Math.PI / 2, 0]}
            userData={{ dynamic: true }}
          >
            <planeGeometry args={[0.92, 0.64]} />
            <meshBasicMaterial map={tex} />
          </mesh>
        );
      })}

      {/* Ornamental Ceramic Potted Ficus Plants flanking the room corners */}
      {[
        [28.7, 56.4],
        [33.3, 56.4],
        [28.7, 51.6],
        [33.3, 51.6],
      ].map(([px, pz], pi) => (
        <group key={`pot-${pi}`} position={[px, 0, pz]}>
          <mesh position={[0, 0.24, 0]}>
            <cylinderGeometry args={[0.22, 0.16, 0.48, 10]} />
            <meshStandardMaterial color="#F8FAFC" roughness={0.35} />
          </mesh>
          <mesh position={[0, 0.72, 0]}>
            <dodecahedronGeometry args={[0.32, 1]} />
            <meshStandardMaterial color="#15803D" roughness={0.8} />
          </mesh>
        </group>
      ))}
    </group>
  );
}

/** Floor 1: Bu Rita Factory Year-by-Year Milestone Gallery Wall in Corridor Behind Receptionist (X: 36.6..51.4, Z = 48.22) */
function FactoryMilestoneWall() {
  const milestones = useMemo(
    () => [
      {
        year: '2008',
        title: 'AWAL BERDIRI',
        sub: 'Dapur Roti Rumahan Bu Rita · 500 pcs/hari',
        accent: '#38BDF8',
      },
      {
        year: '2012',
        title: 'LINI BAKPAO & HALAL',
        sub: 'Ekspansi Bakpao & Sertifikasi Halal MUI',
        accent: '#34D399',
      },
      {
        year: '2016',
        title: 'MODERNISASI BPOM',
        sub: 'Pabrik Semi-Otomatis & Izin Edar BPOM MD',
        accent: '#FBBF24',
      },
      {
        year: '2020',
        title: 'GMP · HACCP · 5S',
        sub: 'Zona High Care HEPA H14 & Kill-Step Barrier',
        accent: '#FB923C',
      },
      {
        year: '2023',
        title: 'FSSC 22000 v6',
        sub: 'Standar Pangan Internasional & Rantai Dingin',
        accent: '#A78BFA',
      },
      {
        year: '2026',
        title: 'SMART FACTORY 2,4 HA',
        sub: 'Digital Twin One-Piece Flow · 18.000 pcs/shift',
        accent: '#FACC15',
      },
    ],
    []
  );

  const headerTex = useMemo(
    () =>
      getLabelTexture(
        'MILESTONE PERJALANAN PABRIK BU RITA',
        'DEDIKASI KUALITAS & KEAMANAN PANGAN DARI TAHUN KE TAHUN (2008 – 2026)',
        {
          bg: '#0F172A',
          fg: '#FACC15',
          subFg: '#E2E8F0',
          border: '#38BDF8',
          width: 768,
          height: 92,
          fontSize: 30,
          subFontSize: 16,
        }
      ),
    []
  );

  const cardTextures = useMemo(
    () =>
      milestones.map((m) =>
        getLabelTexture(`${m.year} · ${m.title}`, m.sub, {
          bg: '#1E293B',
          fg: '#FFFFFF',
          subFg: '#CBD5E1',
          border: m.accent,
          width: 320,
          height: 150,
          fontSize: 22,
          subFontSize: 14,
        })
      ),
    [milestones]
  );

  return (
    <group name="factory-milestone-wall" position={[44.0, 0, 48.2]}>
      {/* Architectural Navy Acoustic Backdrop Wall Panel */}
      <mesh position={[0, 1.55, 0]}>
        <boxGeometry args={[14.8, 2.5, 0.06]} />
        <meshStandardMaterial color="#0F172A" roughness={0.45} metalness={0.2} />
      </mesh>
      {/* Brushed Gold Horizontal Timeline Rail */}
      <mesh position={[0, 1.02, 0.05]}>
        <boxGeometry args={[13.6, 0.05, 0.04]} />
        <meshStandardMaterial color="#FACC15" metalness={0.82} roughness={0.24} />
      </mesh>
      {/* Linear Warm Gallery Accent Light Strip along Top of Milestone Wall */}
      <mesh position={[0, 2.76, 0.14]}>
        <boxGeometry args={[14.4, 0.05, 0.08]} />
        <meshStandardMaterial
          color="#FFFFFF"
          emissive="#FEF3C7"
          emissiveIntensity={1.6}
          toneMapped={false}
        />
      </mesh>
      {/* Milestone Header Banner */}
      <mesh position={[0, 2.42, 0.055]} userData={{ dynamic: true }}>
        <planeGeometry args={[7.2, 0.56]} />
        <meshBasicMaterial map={headerTex} />
      </mesh>
      {/* 6 Year-by-Year Milestone Nodes & Framed Story Plaques */}
      {cardTextures.map((tex, idx) => {
        const mx = -5.75 + idx * 2.3;
        return (
          <group key={`ms-${idx}`} position={[mx, 0, 0.06]}>
            {/* Glowing gold timeline node */}
            <mesh position={[0, 1.02, 0.02]}>
              <cylinderGeometry args={[0.1, 0.1, 0.04, 14]} />
              <meshStandardMaterial
                color="#FACC15"
                emissive="#FACC15"
                emissiveIntensity={1.1}
              />
            </mesh>
            {/* Vertical gold stem connecting timeline to card */}
            <mesh position={[0, 1.24, 0]}>
              <boxGeometry args={[0.03, 0.36, 0.02]} />
              <meshStandardMaterial color="#FACC15" metalness={0.8} roughness={0.25} />
            </mesh>
            {/* Framed Milestone Card */}
            <mesh position={[0, 1.68, 0.01]} userData={{ dynamic: true }}>
              <planeGeometry args={[2.06, 0.96]} />
              <meshBasicMaterial map={tex} />
            </mesh>
          </group>
        );
      })}
    </group>
  );
}

/** Floor 1: Main Reception Lobby, Biometric Turnstiles & Grand Staircase to Floor 2 (X: 34..50, Z: 51..60) */
function MainReceptionLobby() {
  const lobbyBrandTex = useMemo(
    () =>
      getLabelTexture('BU RITA BAKERY', 'INTERNATIONAL FOOD SAFETY FACILITY · FSSC 22000', {
        bg: '#0F172A',
        fg: '#F8FAFC',
        subFg: '#FACC15',
        border: '#38BDF8',
        width: 512,
        height: 112,
        fontSize: 36,
        subFontSize: 16,
      }),
    []
  );

  return (
    <group name="main-reception-lobby">
      {/* Warm wood-tone reception desk */}
      <mesh position={[42.0, 0.58, 54.6]}>
        <boxGeometry args={[4.8, 1.16, 1.0]} />
        <meshStandardMaterial color="#1E3A5F" roughness={0.38} metalness={0.15} />
      </mesh>
      <mesh position={[42.0, 1.18, 54.6]}>
        <boxGeometry args={[5.0, 0.08, 1.12]} />
        <meshStandardMaterial color="#F8FAFC" roughness={0.22} />
      </mesh>
      {/* Visitor lounge sofas */}
      <mesh position={[36.4, 0.42, 57.2]}>
        <boxGeometry args={[2.8, 0.72, 0.95]} />
        <meshStandardMaterial color="#334155" roughness={0.65} />
      </mesh>
      <mesh position={[47.6, 0.42, 57.2]}>
        <boxGeometry args={[2.8, 0.72, 0.95]} />
        <meshStandardMaterial color="#334155" roughness={0.65} />
      </mesh>
      {/* Biometric turnstiles flanking reception */}
      {[35.2, 48.8].map((tx, i) => (
        <mesh key={i} position={[tx, 0.55, 53.0]}>
          <boxGeometry args={[1.4, 1.0, 0.45]} />
          <meshStandardMaterial color="#94A3B8" metalness={0.75} roughness={0.3} />
        </mesh>
      ))}
      {/* Staircase rising to Floor 2 Offices, Canteen & Visitor Gallery (X: 46.8..49.4, Z: 51.4..55.8) */}
      {Array.from({ length: 12 }).map((_, s) => (
        <mesh key={`step-${s}`} position={[48.0, 0.14 + s * 0.27, 55.6 - s * 0.34]}>
          <boxGeometry args={[2.0, 0.12, 0.36]} />
          <meshStandardMaterial color="#CBD5E1" roughness={0.45} metalness={0.3} />
        </mesh>
      ))}
      {/* Corporate Lobby Backwall Sign */}
      <mesh position={[42.0, 2.25, 51.22]} userData={{ dynamic: true }}>
        <planeGeometry args={[5.2, 1.14]} />
        <meshBasicMaterial map={lobbyBrandTex} />
      </mesh>
    </group>
  );
}

/** Floor 1: QC Chemistry & Negative-Pressure Micro Lab (X: 68..84, Z: 51..57) */
function QcLabRoom() {
  return (
    <group name="qc-lab-room">
      {/* Lab divider between Chemistry (68..76) and Negative-Pressure Micro Lab (76..84) */}
      <mesh position={[76.0, 1.25, 54.0]}>
        <boxGeometry args={[0.14, 2.5, 5.6]} />
        <meshStandardMaterial color="#E0F2FE" transparent opacity={0.4} roughness={0.2} />
      </mesh>
      {/* Black epoxy chemical-resistant lab islands */}
      <mesh position={[72.0, 0.46, 53.5]}>
        <boxGeometry args={[5.2, 0.88, 1.3]} />
        <meshStandardMaterial color="#F8FAFC" roughness={0.4} />
      </mesh>
      <mesh position={[72.0, 0.92, 53.5]}>
        <boxGeometry args={[5.3, 0.06, 1.38]} />
        <meshStandardMaterial color="#1E293B" roughness={0.25} />
      </mesh>
      {/* Micro lab laminar flow hood & incubators */}
      <mesh position={[79.8, 1.1, 52.2]}>
        <boxGeometry args={[2.4, 2.1, 0.95]} />
        <meshStandardMaterial color="#E2E8F0" metalness={0.3} roughness={0.35} />
      </mesh>
      <mesh position={[82.4, 0.95, 53.8]}>
        <boxGeometry args={[1.0, 1.9, 0.9]} />
        <meshStandardMaterial color="#CBD5E1" metalness={0.45} roughness={0.32} />
      </mesh>
      {/* Sample shelf & testing instruments */}
      {[70.4, 71.8, 73.2].map((bx, i) => (
        <mesh key={i} position={[bx, 1.12, 53.5]}>
          <boxGeometry args={[0.45, 0.36, 0.38]} />
          <meshStandardMaterial color={i === 1 ? '#0284C7' : '#64748B'} roughness={0.35} />
        </mesh>
      ))}
    </group>
  );
}

/** Animated vertical air-curtain streaks above all 3 West RM Docks & 5 East FG/Crate Docks */
function AirCurtainStreaks() {
  const meshRef = useRef<THREE.InstancedMesh>(null);
  const docks = useMemo(() => {
    const list: { x: number; z: number; h: number }[] = [];
    for (const d of MASTERPLAN.docks.rm) {
      list.push({ x: 0.35, z: d.z, h: d.height });
    }
    for (const d of MASTERPLAN.docks.fg) {
      list.push({ x: MASTERPLAN.building.lengthX - 0.35, z: d.z, h: d.height });
    }
    return list;
  }, []);

  const dummy = useMemo(() => new THREE.Object3D(), []);
  const streaksPerDock = 4;

  useFrame(({ clock }) => {
    if (!meshRef.current) return;
    const t = clock.getElapsedTime();
    let idx = 0;
    for (const d of docks) {
      for (let s = 0; s < streaksPerDock; s++) {
        const phase = (t * 1.4 + s / streaksPerDock) % 1;
        const y = d.h - phase * (d.h - 0.2);
        const zOff = (s - (streaksPerDock - 1) / 2) * 0.65;
        dummy.position.set(d.x, y, d.z + zOff);
        dummy.scale.set(0.06, 0.55, 0.08);
        dummy.updateMatrix();
        meshRef.current.setMatrixAt(idx++, dummy.matrix);
      }
    }
    meshRef.current.instanceMatrix.needsUpdate = true;
  });

  return (
    <instancedMesh
      ref={meshRef}
      args={[undefined, undefined, docks.length * streaksPerDock]}
      frustumCulled={false}
      userData={{ dynamic: true }}
    >
      <boxGeometry args={[1, 1, 1]} />
      <meshBasicMaterial color="#7DD3FC" transparent opacity={0.38} depthWrite={false} />
    </instancedMesh>
  );
}

export function InteriorRooms() {
  const cutaway = useBakeryStore((s) => s.cutaway);
  const walkMode = useBakeryStore((s) => s.walkMode);
  const amenityFloorView = useBakeryStore((s) => s.amenityFloorView);
  const effectiveCutaway = cutaway && !walkMode;
  // Smart occlusion culling: skip rendering ~120k Floor 2 furniture tris while Floor 2 roof is closed ('full') in Orbit mode
  const showFloor2 = !effectiveCutaway && (walkMode || amenityFloorView === 'floor2');

  return (
    <group name="interior-rooms-v2">
      <StaticMeshBatcher name="batched-amenity-floor1">
        <LockerAndToiletWing x0={0} width={20} accentColor="#3B82F6" />
        <ClinicRoom />
        <CertificatesAndAwardsHall />
        <MainReceptionLobby />
        <FactoryMilestoneWall />
        <LockerAndToiletWing x0={50} width={18} accentColor="#EC4899" />
        <QcLabRoom />
      </StaticMeshBatcher>

      {/* Floor 2 Open-Space Office, Meeting, Pantry, Musholah Mini & Toilet (self-batched with HMR-safe rebuildKey) */}
      {showFloor2 && <AmenityFloor2 />}

      <AirCurtainStreaks />
    </group>
  );
}
