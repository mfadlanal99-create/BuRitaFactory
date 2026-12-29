import { memo } from 'react';
import {
  Activity,
  AlertTriangle,
  BarChart2,
  BarChart3,
  CheckSquare,
  Compass,
  Factory,
  Info,
  PackageSearch,
  SearchCheck,
  ShieldAlert,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { SHIFT_DEFAULTS } from '../config/constants';
import { playUiClick } from '../sim/audio';
import { useBakeryStore } from '../store';
import { formatNumberId, formatPercent, formatSimClock } from './format';

export const KpiBar = memo(function KpiBar() {
  const simTimeSec = useBakeryStore((s) => s.simTimeSec);
  const simSnapshot = useBakeryStore((s) => s.simSnapshot);
  const activeDeviations = useBakeryStore((s) => s.activeDeviations);
  const activeModal = useBakeryStore((s) => s.activeModal);
  const violationGameActive = useBakeryStore((s) => s.violationGameActive);
  const soundEnabled = useBakeryStore((s) => s.soundEnabled);
  const setActiveModal = useBakeryStore((s) => s.setActiveModal);
  const setViolationGameActive = useBakeryStore((s) => s.setViolationGameActive);
  const toggleSoundEnabled = useBakeryStore((s) => s.toggleSoundEnabled);

  const kpi = simSnapshot?.kpi;
  const rotiOut = kpi?.roti.outputPcs ?? 0;
  const rotiTarget = kpi?.roti.targetShiftPcs ?? SHIFT_DEFAULTS.rotiDemandPerShift;
  const bakpaoOut = kpi?.bakpao.outputPcs ?? 0;
  const bakpaoTarget = kpi?.bakpao.targetShiftPcs ?? SHIFT_DEFAULTS.bakpaoDemandPerShift;
  const throughputHr = (kpi?.roti.throughputPerHour ?? 0) + (kpi?.bakpao.throughputPerHour ?? 0);
  const avgLeadMin =
    kpi && (kpi.roti.avgLeadTimeSec > 0 || kpi.bakpao.avgLeadTimeSec > 0)
      ? ((kpi.roti.avgLeadTimeSec + kpi.bakpao.avgLeadTimeSec) /
          ((kpi.roti.avgLeadTimeSec > 0 ? 1 : 0) + (kpi.bakpao.avgLeadTimeSec > 0 ? 1 : 0))) /
        60
      : 0;
  const totalWip = kpi?.totalWip ?? 0;
  const globalOee = kpi?.globalOee ?? 0;
  const hasAndon = activeDeviations.length > 0 || Boolean(simSnapshot?.andonActive);

  const oeeColor =
    globalOee >= 0.85 ? '#047857' : globalOee >= 0.65 ? '#b45309' : '#b91c1c';

  const openModal = (modal: typeof activeModal) => {
    if (soundEnabled) playUiClick();
    setActiveModal(activeModal === modal ? 'none' : modal);
  };

  return (
    <header
      className="hud-interactive panel"
      style={{
        position: 'fixed',
        top: 10,
        left: 10,
        right: 10,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: 6,
        padding: '6px 8px',
        background: 'rgba(255, 255, 255, 0.92)',
        border: '1px solid #e2e8f0',
        maxWidth: 'calc(100vw - 20px)',
        overflow: 'hidden',
      }}
    >
      {/* Brand + Clock */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: 8,
          paddingRight: 8,
          borderRight: '1px solid #e2e8f0',
          flexShrink: 0,
        }}
      >
        <div
          style={{
            width: 30,
            height: 30,
            borderRadius: 8,
            background: '#0f4c81',
            color: '#fff',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            flexShrink: 0,
          }}
        >
          <Factory size={16} />
        </div>
        <div style={{ lineHeight: 1.15 }}>
          <div style={{ fontSize: 12.5, fontWeight: 700, color: '#0f172a', whiteSpace: 'nowrap' }}>
            Pabrik Roti &amp; Bakpao 3D
          </div>
          <div
            className="tabular-nums"
            style={{
              fontSize: 11,
              fontWeight: 600,
              color: '#475569',
              display: 'flex',
              alignItems: 'center',
              gap: 4,
              marginTop: 2,
            }}
          >
            <Activity size={11} color="#10b981" />
            <span>{formatSimClock(simTimeSec)}</span>
          </div>
        </div>
      </div>

      {/* Live KPI strip */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          minWidth: 0,
          flexShrink: 1,
          overflow: 'hidden',
        }}
      >
        <div className="kpi-card" style={{ minWidth: 74, padding: '2px 6px' }}>
          <span className="kpi-label">Roti</span>
          <span className="kpi-value" style={{ fontSize: 12.5 }}>
            {formatNumberId(rotiOut)}
          </span>
          <span className="kpi-sub">/{formatNumberId(rotiTarget)}</span>
        </div>

        <div className="kpi-card" style={{ minWidth: 72, padding: '2px 6px' }}>
          <span className="kpi-label">Bakpao</span>
          <span className="kpi-value" style={{ fontSize: 12.5 }}>
            {formatNumberId(bakpaoOut)}
          </span>
          <span className="kpi-sub">/{formatNumberId(bakpaoTarget)}</span>
        </div>

        <div className="kpi-card" style={{ minWidth: 68, padding: '2px 6px' }}>
          <span className="kpi-label">Laju</span>
          <span className="kpi-value" style={{ fontSize: 12.5 }}>
            {formatNumberId(throughputHr)}
          </span>
          <span className="kpi-sub">pcs/jam</span>
        </div>

        <div className="kpi-card" style={{ minWidth: 64, padding: '2px 6px' }}>
          <span className="kpi-label">Lead</span>
          <span className="kpi-value" style={{ fontSize: 12.5 }}>
            {formatNumberId(avgLeadMin, 1)}
          </span>
          <span className="kpi-sub">menit</span>
        </div>

        <div className="kpi-card" style={{ minWidth: 50, padding: '2px 6px' }}>
          <span className="kpi-label">WIP</span>
          <span className="kpi-value" style={{ fontSize: 12.5 }}>
            {formatNumberId(totalWip)}
          </span>
          <span className="kpi-sub">pcs</span>
        </div>

        <div className="kpi-card" style={{ minWidth: 60, padding: '2px 6px', borderRight: 'none' }}>
          <span className="kpi-label">OEE</span>
          <span className="kpi-value" style={{ fontSize: 12.5, color: oeeColor }}>
            {formatPercent(globalOee, 1)}
          </span>
          <span className="kpi-sub">total</span>
        </div>
      </div>

      {/* Andon Alarm + Quick Action Buttons */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: 3.5,
          flexShrink: 0,
        }}
      >
        <button
          type="button"
          className={`btn btn-sm ${hasAndon ? 'pulse-alert' : ''}`}
          onClick={() => openModal('deviations')}
          title="Lihat Status Andon & Deviasi CCP"
          style={{
            background: hasAndon ? '#dc2626' : '#ecfdf5',
            borderColor: hasAndon ? '#b91c1c' : '#a7f3d0',
            color: hasAndon ? '#ffffff' : '#047857',
            fontWeight: 600,
            padding: '4px 7px',
          }}
        >
          <AlertTriangle size={13} />
          <span className="tabular-nums">
            {hasAndon ? `ANDON (${activeDeviations.length || 1})` : 'Andon OK'}
          </span>
        </button>

        <button
          type="button"
          className={`btn btn-sm ${activeModal === 'analytics' ? 'btn-active' : ''}`}
          onClick={() => openModal('analytics')}
          title="Analitik Eksekutif, Utilitas, COPQ & Ekspor CSV"
          style={{ padding: '4px 6px' }}
        >
          <BarChart3 size={13} />
          <span>Analitik</span>
        </button>

        <button
          type="button"
          className={`btn btn-sm ${activeModal === 'yamazumi' ? 'btn-active' : ''}`}
          onClick={() => openModal('yamazumi')}
          title="Grafik Yamazumi & Bottleneck"
          style={{ padding: '4px 6px' }}
        >
          <BarChart2 size={13} />
          <span>Yamazumi</span>
        </button>

        <button
          type="button"
          className={`btn btn-sm ${activeModal === 'deviations' ? 'btn-active' : ''}`}
          onClick={() => openModal('deviations')}
          title="Simulasi & Log Deviasi CCP"
          style={{ padding: '4px 6px' }}
        >
          <ShieldAlert size={13} />
          <span>Deviasi</span>
        </button>

        <button
          type="button"
          className={`btn btn-sm ${activeModal === 'trace' ? 'btn-active' : ''}`}
          onClick={() => openModal('trace')}
          title="Ketertelusuran Produk End-to-End"
          style={{ padding: '4px 6px' }}
        >
          <PackageSearch size={13} />
          <span>Trace</span>
        </button>

        <button
          type="button"
          className={`btn btn-sm ${activeModal === 'audit5s' ? 'btn-active' : ''}`}
          onClick={() => openModal('audit5s')}
          title="Checklist Audit 5S"
          style={{ padding: '4px 6px' }}
        >
          <CheckSquare size={13} />
          <span>Audit 5S</span>
        </button>

        <button
          type="button"
          className={`btn btn-sm ${violationGameActive ? 'btn-active' : ''}`}
          onClick={() => {
            if (soundEnabled) playUiClick();
            if (violationGameActive) {
              setViolationGameActive(false);
            } else {
              setViolationGameActive(true);
              setActiveModal('none');
            }
          }}
          title="Mode Temukan Pelanggaran 5S/GMP"
          style={{ padding: '4px 6px' }}
        >
          <SearchCheck size={13} />
          <span>Pelanggaran</span>
        </button>

        <button
          type="button"
          className={`btn btn-sm ${activeModal === 'tour' ? 'btn-active' : ''}`}
          onClick={() => openModal('tour')}
          title="Panduan Tour 11 Titik"
          style={{ padding: '4px 6px' }}
        >
          <Compass size={13} />
          <span>Tour</span>
        </button>

        <button
          type="button"
          className={`btn btn-sm btn-icon ${soundEnabled ? 'btn-active' : ''}`}
          onClick={toggleSoundEnabled}
          title="Suara Pabrik & Alarm Andon (Default: Nonaktif)"
          style={{ width: 27, height: 27 }}
        >
          {soundEnabled ? <Volume2 size={14} /> : <VolumeX size={14} />}
        </button>

        <button
          type="button"
          className={`btn btn-sm btn-icon ${activeModal === 'about' ? 'btn-active' : ''}`}
          onClick={() => openModal('about')}
          title="Tentang & Rujukan Regulasi"
          style={{ width: 27, height: 27 }}
        >
          <Info size={14} />
        </button>
      </div>
    </header>
  );
});
