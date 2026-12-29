import { memo, useState } from 'react';
import { BookOpen, ChevronDown, ChevronUp } from 'lucide-react';
import {
  FLOOR_TAPE_HEX,
  MEP_COLORS,
  STATE_COLORS,
  STATE_LABELS_ID,
  TOOL_COLOR_HEX,
  TOOL_COLOR_LABELS_ID,
  UTILITY_PIPE_HEX,
  ZONE_COLORS,
} from '../config/constants';
import type { StationState, ToolColorCode } from '../types';

const ZONE_ITEMS = [
  { label: 'Black · Low Care (+5 Pa)', color: ZONE_COLORS.black },
  { label: 'Grey · Medium Care (+10 Pa)', color: ZONE_COLORS.grey },
  { label: 'White · High Care (+15 Pa)', color: ZONE_COLORS.white },
  { label: 'FG · Clean Storage (+8 Pa)', color: ZONE_COLORS.fg },
  { label: 'Dapur Filling (+10 Pa)', color: ZONE_COLORS.filling },
  { label: 'TPS Limbah', color: ZONE_COLORS.waste },
];

interface TapeLegendItem {
  label: string;
  color: string;
  swatchStyle?: 'solid' | 'evac' | 'pedestrian' | 'hazard' | 'crossover';
}

const TAPE_ITEMS: TapeLegendItem[] = [
  {
    label: 'Hijau ISO — Jalur Evakuasi & Titik Kumpul',
    color: FLOOR_TAPE_HEX.evacuation,
    swatchStyle: 'evac',
  },
  {
    label: 'Kuning — Jalur Pejalan Kaki & Zebra Cross',
    color: FLOOR_TAPE_HEX.yellow,
    swatchStyle: 'pedestrian',
  },
  {
    label: 'Jembatan Penyeberangan Conveyor (K3)',
    color: '#FACC15',
    swatchStyle: 'crossover',
  },
  {
    label: 'Kuning-Hitam — Zona Bahaya Listrik / Panas / Dock',
    color: FLOOR_TAPE_HEX.hazard,
    swatchStyle: 'hazard',
  },
  { label: 'Putih — Slot Kanban & Footprint Mesin', color: FLOOR_TAPE_HEX.white },
  { label: 'Biru — Area Bahan Baku (RM)', color: FLOOR_TAPE_HEX.blue },
  { label: 'Hijau — Area Produk Jadi (FG)', color: FLOOR_TAPE_HEX.green },
  { label: 'Merah — Karantina / Clearance APAR & Hidran', color: FLOOR_TAPE_HEX.red },
];

interface MepLegendItem {
  label: string;
  color: string;
  swatchStyle?: 'solid' | 'returnExhaust' | 'utilityRack';
}

const MEP_ITEMS: MepLegendItem[] = [
  { label: 'Ducting Supply / HEPA H13', color: MEP_COLORS.hvacSupply },
  {
    label: 'Ducting Return / Exhaust',
    color: MEP_COLORS.hvacReturn,
    swatchStyle: 'returnExhaust',
  },
  { label: 'Rack Kabel Listrik & Panel SDP', color: MEP_COLORS.cableTray },
  { label: 'Pipa Hidran & Sprinkler NFPA', color: MEP_COLORS.firePipe },
  {
    label: 'Pipa Utilitas Atas Plafon (Steam/Udara/Refrig/Air)',
    color: UTILITY_PIPE_HEX.steam,
    swatchStyle: 'utilityRack',
  },
];

const TOOL_CODES: ToolColorCode[] = ['white', 'blue', 'yellow', 'red', 'green'];
const MACHINE_STATES: StationState[] = [
  'running',
  'idle',
  'starved',
  'blocked',
  'down',
  'cleaning',
  'ccp_hold',
];

export const Legend = memo(function Legend() {
  const [open, setOpen] = useState(false);

  return (
    <div
      className="hud-interactive"
      style={{
        position: 'fixed',
        bottom: 12,
        left: 10,
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'flex-start',
        gap: 6,
        zIndex: 14,
      }}
    >
      {open && (
        <div
          className="panel"
          style={{
            width: 274,
            maxHeight: '58vh',
            overflowY: 'auto',
            overflowX: 'hidden',
            padding: '10px 12px',
            background: 'rgba(255, 255, 255, 0.94)',
            border: '1px solid #e2e8f0',
            fontSize: 11,
          }}
        >
          <div style={{ fontWeight: 700, fontSize: 12, marginBottom: 8, color: '#0f172a' }}>
            Legenda Visual Pabrik
          </div>

          <SectionTitle>Zona Higiene</SectionTitle>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 3, marginBottom: 8 }}>
            {ZONE_ITEMS.map((item) => (
              <LegendRow key={item.label} color={item.color} label={item.label} />
            ))}
          </div>

          <SectionTitle>Marka Lantai 5S &amp; K3</SectionTitle>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 3, marginBottom: 8 }}>
            {TAPE_ITEMS.map((item) => (
              <LegendRow
                key={item.label}
                color={item.color}
                label={item.label}
                swatchStyle={item.swatchStyle}
              />
            ))}
          </div>

          <SectionTitle>Kode Warna Alat Kebersihan</SectionTitle>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 3, marginBottom: 8 }}>
            {TOOL_CODES.map((code) => (
              <LegendRow
                key={code}
                color={TOOL_COLOR_HEX[code]}
                label={TOOL_COLOR_LABELS_ID[code]}
              />
            ))}
          </div>

          <SectionTitle>MEP, HVAC &amp; Plafon</SectionTitle>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 3, marginBottom: 8 }}>
            {MEP_ITEMS.map((item) => (
              <LegendRow
                key={item.label}
                color={item.color}
                label={item.label}
                swatchStyle={item.swatchStyle}
              />
            ))}
          </div>

          <SectionTitle>Status Mesin</SectionTitle>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 3 }}>
            {MACHINE_STATES.map((st) => (
              <LegendRow key={st} color={STATE_COLORS[st]} label={STATE_LABELS_ID[st]} round />
            ))}
          </div>
        </div>
      )}

      <button
        type="button"
        className="panel btn btn-sm"
        onClick={() => setOpen((v) => !v)}
        style={{
          padding: '6px 10px',
          background: 'rgba(255, 255, 255, 0.92)',
          border: '1px solid #e2e8f0',
          fontWeight: 600,
        }}
      >
        <BookOpen size={13} color="#0f4c81" />
        <span>Legenda</span>
        {open ? <ChevronDown size={13} /> : <ChevronUp size={13} />}
      </button>
    </div>
  );
});

function SectionTitle({ children }: { children: string }) {
  return (
    <div
      style={{
        fontSize: 10,
        fontWeight: 700,
        textTransform: 'uppercase',
        letterSpacing: '0.04em',
        color: '#64748b',
        marginBottom: 4,
      }}
    >
      {children}
    </div>
  );
}

function LegendRow({
  color,
  label,
  round = false,
  swatchStyle = 'solid',
}: {
  color: string;
  label: string;
  round?: boolean;
  swatchStyle?:
    | 'solid'
    | 'evac'
    | 'pedestrian'
    | 'hazard'
    | 'crossover'
    | 'returnExhaust'
    | 'utilityRack';
}) {
  const swatchBg =
    swatchStyle === 'hazard'
      ? `repeating-linear-gradient(-45deg, ${color}, ${color} 3px, #0f172a 3px, #0f172a 6px)`
      : swatchStyle === 'pedestrian'
        ? `linear-gradient(90deg, #0f172a 0 18%, ${color} 18% 82%, #0f172a 82% 100%)`
        : swatchStyle === 'crossover'
          ? `linear-gradient(180deg, ${color} 0 42%, #94a3b8 42% 100%)`
          : swatchStyle === 'returnExhaust'
          ? `linear-gradient(135deg, ${MEP_COLORS.hvacReturn} 0 50%, ${MEP_COLORS.hvacExhaust} 50% 100%)`
          : swatchStyle === 'utilityRack'
            ? `linear-gradient(90deg, ${UTILITY_PIPE_HEX.steam} 0 25%, ${UTILITY_PIPE_HEX.air} 25% 50%, ${UTILITY_PIPE_HEX.refrigeration} 50% 75%, ${UTILITY_PIPE_HEX.water} 75% 100%)`
            : color;

  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 6, color: '#334155' }}>
      <span
        style={{
          width: 11,
          height: 11,
          borderRadius: round ? 999 : 2,
          background: swatchBg,
          border: '1px solid rgba(15,23,42,0.28)',
          flexShrink: 0,
          display: 'inline-flex',
          alignItems: 'center',
          justifyContent: 'center',
          color: '#ffffff',
          fontSize: 8,
          fontWeight: 800,
          lineHeight: 1,
        }}
      >
        {swatchStyle === 'evac' ? '›' : null}
      </span>
      <span style={{ lineHeight: 1.25, minWidth: 0 }}>{label}</span>
    </div>
  );
}
