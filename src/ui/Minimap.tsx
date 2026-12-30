import { memo, useCallback, useMemo } from 'react';
import { Map as MapIcon } from 'lucide-react';
import { FACTORY_DIMENSIONS, STATE_COLORS } from '../config/constants';
import { FIVE_S_CONFIG } from '../config/fiveS';
import { ZONES } from '../config/layout';
import { STATIONS } from '../config/stations';
import { useBakeryStore } from '../store';
import type { ZoneId } from '../types';

const WORLD_W = FACTORY_DIMENSIONS.lengthX; // 84 m
const WORLD_D = FACTORY_DIMENSIONS.totalDepthZ; // 60 m

const AREA_ZONE_RECTS: Record<string, { x: number; z: number; w: number; d: number }> = {
  'area-black': { x: 0.4, z: 0.4, w: 17.2, d: 47.2 },
  'area-roti': { x: 18.4, z: 0.4, w: 33.2, d: 18.4 },
  'area-bakpao': { x: 18.4, z: 19.6, w: 33.2, d: 28.0 },
  'area-white': { x: 52.4, z: 0.4, w: 17.2, d: 47.2 },
  'area-fg': { x: 70.4, z: 0.4, w: 13.2, d: 47.2 },
};

const ZONE_FILL: Record<ZoneId, string> = {
  black: '#e5e7eb',
  grey: '#fef3c7',
  white: '#d1fae5',
  fg: '#dbeafe',
  personnel: '#f1f5f9',
  waste: '#fed7aa',
  filling: '#fde68a',
  utilities: '#e2e8f0',
};

const STATIC_ZONES = ZONES.filter((z) => z.id !== 'utilities' && z.id !== 'waste');

const MinimapStaticLayer = memo(function MinimapStaticLayer() {
  return (
    <>
      {/* Zones */}
      {STATIC_ZONES.map((z) => (
        <rect
          key={z.id}
          x={z.x}
          y={z.z}
          width={z.width}
          height={z.depth}
          fill={ZONE_FILL[z.id]}
          stroke="#94a3b8"
          strokeWidth={0.3}
        />
      ))}

      {/* Kill-step wall line X=52 */}
      <line x1={FACTORY_DIMENSIONS.killStepX} y1={0} x2={FACTORY_DIMENSIONS.killStepX} y2={FACTORY_DIMENSIONS.hallDepthZ} stroke="#b91c1c" strokeWidth={0.75} />
    </>
  );
});

export const Minimap = memo(function Minimap() {
  const simSnapshot = useBakeryStore((s) => s.simSnapshot);
  const activeDeviations = useBakeryStore((s) => s.activeDeviations);
  const auditScores = useBakeryStore((s) => s.auditScores);
  const selectedStationId = useBakeryStore((s) => s.selectedStationId);
  const flyToCamera = useBakeryStore((s) => s.flyToCamera);
  const selectStation = useBakeryStore((s) => s.selectStation);

  // Determine 5S audit areas scored < 70%
  const lowAuditAreas = useMemo(
    () =>
      FIVE_S_CONFIG.auditAreas.filter((area) => {
        const scored = area.criteria.filter((c) => auditScores[c.id] !== undefined);
        if (scored.length === 0) return false;
        const total = area.criteria.reduce((acc, c) => acc + (auditScores[c.id] ?? 0), 0);
        const pct = (total / (area.criteria.length * 4)) * 100;
        return pct < 70;
      }),
    [auditScores],
  );

  const deviatingStationIds = useMemo(
    () => new Set(activeDeviations.map((d) => d.stationId)),
    [activeDeviations],
  );

  const handleMapClick = useCallback(
    (e: React.MouseEvent<SVGSVGElement>) => {
      const rect = e.currentTarget.getBoundingClientRect();
      const nx = (e.clientX - rect.left) / rect.width;
      const nz = (e.clientY - rect.top) / rect.height;
      const worldX = Math.max(0, Math.min(WORLD_W, nx * WORLD_W));
      const worldZ = Math.max(0, Math.min(WORLD_D, nz * WORLD_D));
      flyToCamera([worldX, 16, worldZ + 16], [worldX, 1, worldZ]);
    },
    [flyToCamera],
  );

  return (
    <div
      className="hud-interactive panel"
      style={{
        position: 'fixed',
        bottom: 12,
        right: 10,
        width: 204,
        background: 'rgba(255, 255, 255, 0.92)',
        border: '1px solid #e2e8f0',
        overflow: 'hidden',
      }}
    >
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          padding: '4px 8px',
          borderBottom: '1px solid #e2e8f0',
          fontSize: 10.5,
          fontWeight: 600,
          color: '#334155',
        }}
      >
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
          <MapIcon size={11} color="#0f4c81" />
          Peta {WORLD_W}×{WORLD_D} m
        </span>
        {lowAuditAreas.length > 0 && (
          <span style={{ color: '#c2410c', fontSize: 9.5 }}>
            {lowAuditAreas.length} area 5S &lt;70%
          </span>
        )}
      </div>

      <div style={{ padding: 6 }}>
        <svg
          viewBox={`0 0 ${WORLD_W} ${WORLD_D}`}
          onClick={handleMapClick}
          style={{
            width: '100%',
            height: 'auto',
            display: 'block',
            borderRadius: 4,
            border: '1px solid #cbd5e1',
            cursor: 'crosshair',
            background: '#f8fafc',
          }}
        >
          <MinimapStaticLayer />

          {/* 5S Audit areas < 70% orange outline */}
          {lowAuditAreas.map((area) => {
            const box = AREA_ZONE_RECTS[area.id];
            if (!box) return null;
            return (
              <rect
                key={area.id}
                x={box.x}
                y={box.z}
                width={box.w}
                height={box.d}
                fill="none"
                stroke="#f97316"
                strokeWidth={0.75}
                strokeDasharray="1.8 1.2"
              />
            );
          })}

          {/* Stations */}
          {STATIONS.map((st) => {
            const rt = simSnapshot?.stations[st.id];
            const state = rt?.state ?? 'idle';
            const fill = STATE_COLORS[state];
            const isSelected = selectedStationId === st.id;
            const isDeviating = deviatingStationIds.has(st.id) || state === 'ccp_hold';
            const cx = st.position[0];
            const cz = st.position[2];

            return (
              <g
                key={st.id}
                onClick={(e) => {
                  e.stopPropagation();
                  selectStation(st.id);
                  flyToCamera([cx + 2, 11, cz + 11], [cx, 1, cz]);
                }}
                style={{ cursor: 'pointer' }}
              >
                {isDeviating && (
                  <circle
                    cx={cx}
                    cy={cz}
                    r={2.2}
                    fill="none"
                    stroke="#dc2626"
                    strokeWidth={0.55}
                    opacity={0.85}
                  >
                    <animate
                      attributeName="r"
                      values="1.4;3.2;1.4"
                      dur="1.2s"
                      repeatCount="indefinite"
                    />
                    <animate
                      attributeName="opacity"
                      values="0.9;0.1;0.9"
                      dur="1.2s"
                      repeatCount="indefinite"
                    />
                  </circle>
                )}
                <circle
                  cx={cx}
                  cy={cz}
                  r={isSelected ? 1.5 : 1.05}
                  fill={fill}
                  stroke={isSelected ? '#0f172a' : '#ffffff'}
                  strokeWidth={isSelected ? 0.5 : 0.25}
                />
                <title>{`${st.id} — ${st.name}`}</title>
              </g>
            );
          })}
        </svg>
      </div>
    </div>
  );
});
