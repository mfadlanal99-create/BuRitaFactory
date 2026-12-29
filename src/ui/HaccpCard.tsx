import { AlertTriangle, ShieldCheck, ShieldAlert, X } from 'lucide-react';
import {
  CartesianGrid,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { HACCP_DISCLAIMER } from '../config/constants';
import { HACCP_BY_ID } from '../config/haccp';
import { useBakeryStore } from '../store';
import { formatNumberId } from './format';

export function HaccpCard() {
  const selectedHaccpId = useBakeryStore((s) => s.selectedHaccpId);
  const simSnapshot = useBakeryStore((s) => s.simSnapshot);
  const selectHaccp = useBakeryStore((s) => s.selectHaccp);
  const setActiveModal = useBakeryStore((s) => s.setActiveModal);

  if (!selectedHaccpId) return null;
  const point = HACCP_BY_ID[selectedHaccpId];
  if (!point) return null;

  const live = simSnapshot?.haccpLive[selectedHaccpId];
  const status = live?.status ?? 'ok';
  const liveValue = live?.value ?? point.nominalValue;
  const history = live?.history ?? [];

  const statusMeta =
    status === 'deviation'
      ? { label: 'DEVIASI', bg: '#fef2f2', border: '#fecaca', color: '#b91c1c', badge: 'badge-danger' }
      : status === 'warning'
        ? { label: 'PERINGATAN', bg: '#fffbeb', border: '#fde68a', color: '#b45309', badge: 'badge-warn' }
        : { label: 'AMAN / OK', bg: '#ecfdf5', border: '#a7f3d0', color: '#047857', badge: 'badge-ok' };

  return (
    <aside
      className="hud-interactive panel"
      style={{
        position: 'fixed',
        top: 72,
        right: 10,
        width: 344,
        maxHeight: 'calc(100vh - 338px)',
        display: 'flex',
        flexDirection: 'column',
        background: 'rgba(255, 255, 255, 0.94)',
        border: `1px solid ${status === 'deviation' ? '#fca5a5' : '#e2e8f0'}`,
        zIndex: 19,
      }}
    >
      {/* Header */}
      <div className="panel-header" style={{ alignItems: 'flex-start', padding: '10px 12px' }}>
        <div style={{ minWidth: 0 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
            <span
              className="badge"
              style={{
                background: point.kind === 'CCP' ? '#0f4c81' : '#334155',
                color: '#ffffff',
                border: 'none',
              }}
            >
              {status === 'deviation' ? <ShieldAlert size={11} /> : <ShieldCheck size={11} />}
              {point.id} ({point.kind})
            </span>
            <span className={`badge ${statusMeta.badge}`}>{statusMeta.label}</span>
            <span className="badge badge-neutral">{point.hazardType}</span>
          </div>
          <div style={{ fontSize: 13, fontWeight: 700, color: '#0f172a', marginTop: 4 }}>
            {point.stage}
          </div>
        </div>
        <button
          type="button"
          className="btn btn-ghost btn-icon"
          style={{ width: 26, height: 26 }}
          onClick={() => selectHaccp(null)}
          title="Tutup Kartu HACCP"
        >
          <X size={15} />
        </button>
      </div>

      {/* Body */}
      <div className="panel-body" style={{ padding: '10px 12px', display: 'flex', flexDirection: 'column', gap: 9 }}>
        {/* Live Reading Box */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            padding: '8px 10px',
            borderRadius: 8,
            background: statusMeta.bg,
            border: `1px solid ${statusMeta.border}`,
          }}
        >
          <div>
            <div style={{ fontSize: 10, fontWeight: 700, color: statusMeta.color, textTransform: 'uppercase' }}>
              Nilai Live Terukur
            </div>
            <div className="tabular-nums" style={{ fontSize: 20, fontWeight: 700, color: statusMeta.color }}>
              {formatNumberId(liveValue, 1)} <span style={{ fontSize: 12 }}>{point.unit}</span>
            </div>
          </div>
          <button
            type="button"
            className="btn btn-danger btn-sm"
            onClick={() => setActiveModal('deviations')}
            style={{ fontWeight: 600 }}
          >
            <AlertTriangle size={12} />
            Simulasi Deviasi
          </button>
        </div>

        {/* 60-minute rolling trend chart */}
        <div
          style={{
            padding: '8px 8px 4px',
            borderRadius: 8,
            background: '#f8fafc',
            border: '1px solid #e2e8f0',
          }}
        >
          <div style={{ fontSize: 10.5, fontWeight: 600, color: '#475569', marginBottom: 4 }}>
            Riwayat 60 Menit Terakhir ({point.unit})
          </div>
          {history.length > 1 ? (
            <div style={{ width: '100%', height: 130 }}>
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={history} margin={{ top: 6, right: 8, left: -18, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis
                    dataKey="timeMin"
                    tick={{ fontSize: 10, fill: '#64748b' }}
                    tickFormatter={(v) => `${Math.round(Number(v))}m`}
                  />
                  <YAxis tick={{ fontSize: 10, fill: '#64748b' }} domain={['auto', 'auto']} />
                  <Tooltip
                    formatter={(val) => [`${formatNumberId(Number(val), 1)} ${point.unit}`, point.id]}
                    labelFormatter={(l) => `Menit ke-${formatNumberId(Number(l), 1)}`}
                    contentStyle={{ fontSize: 11, borderRadius: 6, border: '1px solid #cbd5e1' }}
                  />
                  {point.limitMin !== undefined && (
                    <ReferenceLine
                      y={point.limitMin}
                      stroke="#dc2626"
                      strokeDasharray="4 4"
                      label={{ value: `Min ${point.limitMin}`, fontSize: 9, fill: '#dc2626', position: 'insideTopRight' }}
                    />
                  )}
                  {point.limitMax !== undefined && (
                    <ReferenceLine
                      y={point.limitMax}
                      stroke="#dc2626"
                      strokeDasharray="4 4"
                      label={{ value: `Max ${point.limitMax}`, fontSize: 9, fill: '#dc2626', position: 'insideBottomRight' }}
                    />
                  )}
                  <Line
                    type="monotone"
                    dataKey="value"
                    stroke={status === 'deviation' ? '#dc2626' : '#0f4c81'}
                    strokeWidth={2}
                    dot={false}
                    isAnimationActive={false}
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <div style={{ padding: '18px 8px', textAlign: 'center', fontSize: 11, color: '#64748b' }}>
              Menunggu data deret waktu simulasi...
            </div>
          )}
        </div>

        {/* Detail fields */}
        <DetailRow label="Bahaya Utama" value={point.hazardDescription} />
        <DetailRow label="Batas Kritis" value={point.criticalLimit} highlight />
        <DetailRow label="Monitoring" value={`${point.monitoring} (${point.monitoringFrequency})`} />
        <DetailRow label="PIC" value={point.pic} />
        <DetailRow label="Tindakan Koreksi" value={point.correctiveAction} />
        <DetailRow label="Verifikasi" value={point.verification} />
        <DetailRow label="Dokumen Rekaman" value={point.records} />

        {/* Disclaimer */}
        <div
          style={{
            padding: '7px 9px',
            borderRadius: 6,
            background: '#fffbeb',
            border: '1px solid #fde68a',
            fontSize: 10.5,
            color: '#92400e',
            lineHeight: 1.4,
          }}
        >
          {point.disclaimer || HACCP_DISCLAIMER}
        </div>
      </div>
    </aside>
  );
}

function DetailRow({ label, value, highlight = false }: { label: string; value: string; highlight?: boolean }) {
  return (
    <div style={{ fontSize: 11.5 }}>
      <div style={{ fontSize: 10, fontWeight: 700, textTransform: 'uppercase', color: '#64748b' }}>
        {label}
      </div>
      <div
        style={{
          color: highlight ? '#0f4c81' : '#334155',
          fontWeight: highlight ? 600 : 400,
          marginTop: 1,
        }}
      >
        {value}
      </div>
    </div>
  );
}
