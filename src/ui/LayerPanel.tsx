import { memo } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Eye,
  GitCompareArrows,
  Layers,
  Scissors,
  Search,
  X,
} from 'lucide-react';
import { MEP_COLORS } from '../config/constants';
import { HACCP_POINTS } from '../config/haccp';
import { STATIONS } from '../config/stations';
import { playUiClick } from '../sim/audio';
import { runGmpCrossCheck } from '../sim/gmpCheck';
import { useBakeryStore } from '../store';
import type { HaccpId, LayerVisibility, Vec3 } from '../types';

interface LayerItem {
  key: keyof LayerVisibility;
  label: string;
  swatch: string;
}

const LAYER_GROUPS: { title: string; items: LayerItem[] }[] = [
  {
    title: 'GMP & Alur Higiene',
    items: [
      { key: 'zones', label: 'Zona Higiene', swatch: '#10b981' },
      { key: 'materialFlow', label: 'Alur Material', swatch: '#2563eb' },
      { key: 'cookedFlow', label: 'Alur Produk Matang', swatch: '#10b981' },
      { key: 'personnelFlow', label: 'Alur Personel', swatch: '#7c3aed' },
      { key: 'wasteFlow', label: 'Alur Limbah', swatch: '#7c2d12' },
      { key: 'airPressure', label: 'Tekanan Udara', swatch: '#0284c7' },
      { key: 'pestControl', label: 'Pest Control', swatch: '#475569' },
      { key: 'utilities', label: 'Utilitas Pipa', swatch: '#ef4444' },
    ],
  },
  {
    title: 'MEP, HVAC & UTILITAS',
    items: [
      { key: 'hvacDucts', label: 'HVAC & Ducting (Suhu/RH)', swatch: MEP_COLORS.hvacSupply },
      { key: 'electricalTray', label: 'Rack Kabel & Panel SDP', swatch: MEP_COLORS.cableTray },
      { key: 'firePiping', label: 'Pipa Hidran & Sprinkler', swatch: MEP_COLORS.firePipe },
    ],
  },
  {
    title: '5S, HACCP & Visual',
    items: [
      { key: 'colorCode', label: 'Kode Warna Alat', swatch: '#eab308' },
      { key: 'floorTape', label: 'Marka Lantai 5S', swatch: '#facc15' },
      { key: 'fiveS', label: 'Objek 5S', swatch: '#0f4c81' },
      { key: 'haccpBadges', label: 'Badge HACCP', swatch: '#dc2626' },
      { key: 'labels', label: 'Label Ruang & Aset', swatch: '#334155' },
      { key: 'workers', label: 'Pekerja APD', swatch: '#64748b' },
      { key: 'products', label: 'Produk Mengalir', swatch: '#c6823f' },
    ],
  },
];

export const LayerPanel = memo(function LayerPanel() {
  const layers = useBakeryStore((s) => s.layers);
  const cutaway = useBakeryStore((s) => s.cutaway);
  const amenityFloorView = useBakeryStore((s) => s.amenityFloorView);
  const layerPanelOpen = useBakeryStore((s) => s.layerPanelOpen);
  const gmpCheckResult = useBakeryStore((s) => s.gmpCheckResult);
  const stationSearchQuery = useBakeryStore((s) => s.stationSearchQuery);
  const soundEnabled = useBakeryStore((s) => s.soundEnabled);
  const toggleLayer = useBakeryStore((s) => s.toggleLayer);
  const toggleCutaway = useBakeryStore((s) => s.toggleCutaway);
  const setAmenityFloorView = useBakeryStore((s) => s.setAmenityFloorView);
  const setLayerPanelOpen = useBakeryStore((s) => s.setLayerPanelOpen);
  const setGmpCheckResult = useBakeryStore((s) => s.setGmpCheckResult);
  const setActiveModal = useBakeryStore((s) => s.setActiveModal);
  const setStationSearchQuery = useBakeryStore((s) => s.setStationSearchQuery);
  const selectStation = useBakeryStore((s) => s.selectStation);
  const selectHaccp = useBakeryStore((s) => s.selectHaccp);
  const flyToCamera = useBakeryStore((s) => s.flyToCamera);

  const normalizedQuery = stationSearchQuery.trim().toLowerCase();
  const searchResults: (
    | { kind: 'station'; id: string; code: string; label: string; pos: Vec3 }
    | { kind: 'haccp'; id: HaccpId; code: string; label: string; pos: Vec3 }
  )[] = [];

  if (normalizedQuery.length > 0) {
    for (const st of STATIONS) {
      if (searchResults.length >= 6) break;
      const hay = `${st.id} ${st.assetCode} ${st.name} ${st.zone}`.toLowerCase();
      if (hay.includes(normalizedQuery)) {
        searchResults.push({
          kind: 'station',
          id: st.id,
          code: st.id,
          label: st.name,
          pos: st.position,
        });
      }
    }
    for (const hp of HACCP_POINTS) {
      if (searchResults.length >= 6) break;
      const hay = `${hp.id} ${hp.kind} ${hp.stage} ${hp.hazardType}`.toLowerCase();
      if (hay.includes(normalizedQuery)) {
        searchResults.push({
          kind: 'haccp',
          id: hp.id,
          code: hp.id,
          label: hp.stage,
          pos: hp.badgePosition,
        });
      }
    }
  }

  const handleCrossCheck = () => {
    const result = runGmpCrossCheck();
    setGmpCheckResult(result);
    setActiveModal('gmpCheck');
  };

  if (!layerPanelOpen) {
    return (
      <button
        type="button"
        className="hud-interactive panel btn btn-sm"
        onClick={() => setLayerPanelOpen(true)}
        style={{
          position: 'fixed',
          top: 72,
          left: 10,
          padding: '7px 10px',
          background: 'rgba(255,255,255,0.92)',
          border: '1px solid #e2e8f0',
          fontWeight: 600,
        }}
      >
        <Layers size={14} color="#0f4c81" />
        <span>Layer</span>
        <ChevronRight size={14} />
      </button>
    );
  }

  return (
    <aside
      className="hud-interactive panel"
      style={{
        position: 'fixed',
        top: 72,
        left: 10,
        width: 232,
        maxHeight: 'calc(100vh - 134px)',
        display: 'flex',
        flexDirection: 'column',
        background: 'rgba(255, 255, 255, 0.92)',
        border: '1px solid #e2e8f0',
      }}
    >
      <div className="panel-header" style={{ padding: '8px 11px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          <Layers size={14} color="#0f4c81" />
          <span>Kontrol Layer</span>
        </div>
        <button
          type="button"
          className="btn btn-ghost btn-icon"
          style={{ width: 24, height: 24 }}
          onClick={() => setLayerPanelOpen(false)}
          title="Sembunyikan Panel Layer"
        >
          <ChevronLeft size={14} />
        </button>
      </div>

      <div className="panel-body" style={{ padding: '8px 10px', overflowY: 'auto', overflowX: 'hidden' }}>
        {/* Quick Station & CCP Search */}
        <div style={{ position: 'relative', marginBottom: 8 }}>
          <Search
            size={12.5}
            color="#64748b"
            style={{
              position: 'absolute',
              left: 8,
              top: '50%',
              transform: 'translateY(-50%)',
              pointerEvents: 'none',
            }}
          />
          <input
            type="text"
            className="input"
            value={stationSearchQuery}
            onChange={(e) => setStationSearchQuery(e.target.value)}
            placeholder="Cari stasiun / CCP..."
            style={{
              padding: '5px 24px 5px 26px',
              fontSize: 11.5,
              borderRadius: 7,
            }}
          />
          {stationSearchQuery.length > 0 && (
            <button
              type="button"
              onClick={() => setStationSearchQuery('')}
              title="Hapus pencarian"
              style={{
                position: 'absolute',
                right: 5,
                top: '50%',
                transform: 'translateY(-50%)',
                border: 'none',
                background: 'transparent',
                color: '#64748b',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                padding: 2,
              }}
            >
              <X size={12} />
            </button>
          )}
        </div>

        {normalizedQuery.length > 0 && (
          <div
            style={{
              marginBottom: 8,
              borderRadius: 7,
              border: '1px solid #cbd5e1',
              background: '#ffffff',
              maxHeight: 168,
              overflowY: 'auto',
              boxShadow: '0 4px 12px rgba(15,23,42,0.08)',
            }}
          >
            {searchResults.length === 0 ? (
              <div style={{ padding: '7px 9px', fontSize: 11, color: '#64748b' }}>
                Tidak ditemukan stasiun / CCP.
              </div>
            ) : (
              searchResults.map((item) => (
                <button
                  key={`${item.kind}-${item.id}`}
                  type="button"
                  onClick={() => {
                    if (soundEnabled) playUiClick();
                    const [x, y, z] = item.pos;
                    if (item.kind === 'station') {
                      selectStation(item.id);
                      flyToCamera([x + 4, y + 7, z + 9], [x, y + 1, z]);
                    } else {
                      selectHaccp(item.id);
                      flyToCamera([x + 4, y + 5, z + 9], [x, Math.max(1, y - 2), z]);
                    }
                    setStationSearchQuery('');
                  }}
                  style={{
                    width: '100%',
                    textAlign: 'left',
                    padding: '6px 8px',
                    border: 'none',
                    borderBottom: '1px solid #f1f5f9',
                    background: 'transparent',
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    gap: 6,
                    fontSize: 11,
                  }}
                >
                  <span
                    className={`badge ${item.kind === 'haccp' ? 'badge-danger' : 'badge-info'}`}
                    style={{ fontSize: 9.5, padding: '1px 5px', flexShrink: 0 }}
                  >
                    {item.code}
                  </span>
                  <span
                    style={{
                      color: '#0f172a',
                      fontWeight: 500,
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                      whiteSpace: 'nowrap',
                    }}
                  >
                    {item.label}
                  </span>
                </button>
              ))
            )}
          </div>
        )}

        {/* Cutaway toggle */}
        <button
          type="button"
          className={`btn btn-sm ${cutaway ? 'btn-active' : ''}`}
          onClick={toggleCutaway}
          style={{
            width: '100%',
            justifyContent: 'space-between',
            marginBottom: cutaway ? 8 : 6,
            padding: '6px 9px',
            fontWeight: 600,
          }}
        >
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
            <Scissors size={13} />
            <span>Potong Atap/Dinding</span>
          </span>
          <span
            className={`badge ${cutaway ? 'badge-info' : 'badge-neutral'}`}
            style={{ fontSize: 10, padding: '1px 6px' }}
          >
            {cutaway ? 'ON' : 'OFF'}
          </span>
        </button>

        {/* Floor 1 / Floor 2 Selector when Potong Atap/Dinding is OFF */}
        {!cutaway && (
          <div
            style={{
              marginBottom: 8,
              padding: '6px 8px',
              borderRadius: 7,
              background: '#f8fafc',
              border: '1px solid #e2e8f0',
            }}
          >
            <div
              style={{
                fontSize: 10,
                fontWeight: 700,
                color: '#475569',
                textTransform: 'uppercase',
                letterSpacing: '0.03em',
                marginBottom: 5,
              }}
            >
              Tampilan Lantai Kantor
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 4 }}>
              {(
                [
                  ['full', 'Utuh'],
                  ['floor1', 'Lantai 1'],
                  ['floor2', 'Lantai 2'],
                ] as const
              ).map(([id, label]) => {
                const active = amenityFloorView === id;
                return (
                  <button
                    key={id}
                    type="button"
                    className={`btn btn-sm ${active ? 'btn-primary' : 'btn-ghost'}`}
                    onClick={() => {
                      if (soundEnabled) playUiClick();
                      setAmenityFloorView(id);
                    }}
                    style={{
                      padding: '4px 4px',
                      fontSize: 10.5,
                      fontWeight: active ? 700 : 500,
                      justifyContent: 'center',
                      borderRadius: 6,
                    }}
                  >
                    {label}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Cross-check GMP button */}
        <button
          type="button"
          className="btn btn-primary btn-sm"
          onClick={handleCrossCheck}
          style={{
            width: '100%',
            marginBottom: 10,
            padding: '7px 10px',
            fontWeight: 600,
          }}
        >
          <GitCompareArrows size={13} />
          <span>Cek Persilangan</span>
        </button>

        {gmpCheckResult && (
          <button
            type="button"
            onClick={() => setActiveModal('gmpCheck')}
            style={{
              width: '100%',
              marginBottom: 10,
              padding: '5px 8px',
              borderRadius: 6,
              border: `1px solid ${gmpCheckResult.passed ? '#a7f3d0' : '#fecaca'}`,
              background: gmpCheckResult.passed ? '#ecfdf5' : '#fef2f2',
              color: gmpCheckResult.passed ? '#047857' : '#b91c1c',
              fontSize: 10.5,
              fontWeight: 600,
              textAlign: 'left',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
            }}
          >
            <span>
              {gmpCheckResult.passed
                ? '✓ Zero Cross-Contamination'
                : `⚠ ${gmpCheckResult.conflicts.length} Persilangan`}
            </span>
            <Eye size={11} />
          </button>
        )}

        {/* Layer checkboxes */}
        {LAYER_GROUPS.map((group) => (
          <div key={group.title} style={{ marginBottom: 9 }}>
            <div
              style={{
                fontSize: 10,
                fontWeight: 700,
                textTransform: 'uppercase',
                letterSpacing: '0.04em',
                color: '#64748b',
                marginBottom: 4,
                paddingLeft: 2,
              }}
            >
              {group.title}
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
              {group.items.map((item) => {
                const checked = layers[item.key];
                return (
                  <label
                    key={item.key}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: 7,
                      padding: '3.5px 6px',
                      borderRadius: 6,
                      cursor: 'pointer',
                      background: checked ? 'rgba(239, 246, 255, 0.7)' : 'transparent',
                      fontSize: 11.5,
                      color: checked ? '#0f172a' : '#475569',
                      transition: 'background-color 0.12s ease',
                    }}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggleLayer(item.key)}
                      style={{ margin: 0, cursor: 'pointer', accentColor: '#0f4c81' }}
                    />
                    <span
                      style={{
                        width: 8,
                        height: 8,
                        borderRadius: 2,
                        background: item.swatch,
                        border: '1px solid rgba(15,23,42,0.18)',
                        flexShrink: 0,
                      }}
                    />
                    <span style={{ lineHeight: 1.25, minWidth: 0 }}>{item.label}</span>
                  </label>
                );
              })}
            </div>
          </div>
        ))}
      </div>
    </aside>
  );
});
