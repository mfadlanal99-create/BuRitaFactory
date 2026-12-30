import { Factory, Info, ShieldCheck, X } from 'lucide-react';
import { FACTORY_DIMENSIONS, HACCP_DISCLAIMER, SHIFT_DEFAULTS } from '../config/constants';
import { useBakeryStore } from '../store';
import { formatNumberId } from './format';

const REFERENCES = [
  {
    code: 'CPPOB / Permenperin 75/2010',
    desc: 'Pedoman Cara Produksi Pangan Olahan yang Baik (GMP) serta regulasi keamanan pangan BPOM RI terkait.',
  },
  {
    code: 'SNI CXC 1-1969:2021',
    desc: 'Prinsip Umum Higiene Pangan (General Principles of Food Hygiene — adopsi Codex termasuk GHP & HACCP).',
  },
  {
    code: 'ISO 22000 / FSSC 22000',
    desc: 'Sistem Manajemen Keamanan Pangan & program prasyarat spesifik industri pangan ISO/TS 22002-1.',
  },
  {
    code: 'SJPH Halal (BPJPH)',
    desc: 'Sistem Jaminan Produk Halal: pemisahan bahan, fasilitas, utilitas, dan ketertelusuran bebas najis/babi.',
  },
];

export function AboutModal() {
  const activeModal = useBakeryStore((s) => s.activeModal);
  const setActiveModal = useBakeryStore((s) => s.setActiveModal);

  if (activeModal !== 'about') return null;

  return (
    <div className="modal-backdrop" onClick={() => setActiveModal('none')}>
      <div
        className="modal-card"
        style={{ width: 'min(720px, 94vw)' }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="panel-header" style={{ padding: '12px 16px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <Info size={16} color="#0f4c81" />
            <span style={{ fontSize: 14 }}>Tentang Digital Twin &amp; Rujukan Regulasi</span>
          </div>
          <button
            type="button"
            className="btn btn-ghost btn-icon"
            onClick={() => setActiveModal('none')}
          >
            <X size={16} />
          </button>
        </div>

        <div className="panel-body" style={{ padding: 16, display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <div
              style={{
                width: 44,
                height: 44,
                borderRadius: 12,
                background: '#0f4c81',
                color: '#fff',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                flexShrink: 0,
              }}
            >
              <Factory size={22} />
            </div>
            <div>
              <div style={{ fontSize: 15, fontWeight: 700, color: '#0f172a' }}>
                Pabrik Roti &amp; Bakpao 3D Interactive Digital Twin
              </div>
              <div style={{ fontSize: 12, color: '#475569' }}>
                Simulasi One Piece Flow (OPF) terintegrasi GMP, HACCP, dan 5S — skala 1 unit = 1 meter.
              </div>
            </div>
          </div>

          {/* Default plant parameters */}
          <div>
            <div style={{ fontSize: 11, fontWeight: 700, textTransform: 'uppercase', color: '#64748b', marginBottom: 6 }}>
              Parameter Default Pabrik
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 8 }}>
              <ParamCard
                label="Dimensi Bangunan"
                value={`${FACTORY_DIMENSIONS.lengthX} × ${FACTORY_DIMENSIONS.totalDepthZ} m`}
                sub={`Hall ${FACTORY_DIMENSIONS.hallDepthZ} m + Amenity 2 Lt (${FACTORY_DIMENSIONS.personnelDepthZ} m)`}
              />
              <ParamCard
                label="Target Lini Roti"
                value={`${formatNumberId(SHIFT_DEFAULTS.rotiDemandPerShift)} pcs/shift`}
                sub={`Takt ${formatNumberId(SHIFT_DEFAULTS.rotiTaktSec, 1)} dtk · ${SHIFT_DEFAULTS.rotiWeightGram} g`}
              />
              <ParamCard
                label="Target Lini Bakpao"
                value={`${formatNumberId(SHIFT_DEFAULTS.bakpaoDemandPerShift)} pcs/shift`}
                sub={`Takt ${formatNumberId(SHIFT_DEFAULTS.bakpaoTaktSec, 1)} dtk · ${SHIFT_DEFAULTS.bakpaoWeightGram} g`}
              />
              <ParamCard
                label="Jam Kerja Efektif"
                value={`${SHIFT_DEFAULTS.availableSec / 3600} jam/shift`}
                sub={`${SHIFT_DEFAULTS.shiftsPerDay} shift / hari`}
              />
              <ParamCard
                label="Kill-Step Wall"
                value={`X = ${FACTORY_DIMENSIONS.killStepX} m`}
                sub="Tunnel Oven & Steamer"
              />
              <ParamCard
                label="Tekanan Bertingkat"
                value="+15 / +10 / +5 Pa"
                sub="White > Grey > Black"
              />
            </div>
          </div>

          {/* Compliance references */}
          <div>
            <div style={{ fontSize: 11, fontWeight: 700, textTransform: 'uppercase', color: '#64748b', marginBottom: 6 }}>
              Rujukan Standar &amp; Kepatuhan
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              {REFERENCES.map((ref) => (
                <div
                  key={ref.code}
                  style={{
                    display: 'flex',
                    alignItems: 'flex-start',
                    gap: 8,
                    padding: '8px 10px',
                    borderRadius: 7,
                    background: '#f8fafc',
                    border: '1px solid #e2e8f0',
                  }}
                >
                  <ShieldCheck size={15} color="#047857" style={{ flexShrink: 0, marginTop: 1 }} />
                  <div>
                    <div style={{ fontWeight: 700, fontSize: 12, color: '#0f172a' }}>{ref.code}</div>
                    <div style={{ fontSize: 11.5, color: '#475569' }}>{ref.desc}</div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Disclaimer */}
          <div
            style={{
              padding: '9px 12px',
              borderRadius: 8,
              background: '#fffbeb',
              border: '1px solid #fde68a',
              color: '#92400e',
              fontSize: 11.5,
              lineHeight: 1.45,
            }}
          >
            {HACCP_DISCLAIMER}
          </div>
        </div>
      </div>
    </div>
  );
}

function ParamCard({ label, value, sub }: { label: string; value: string; sub: string }) {
  return (
    <div
      style={{
        padding: '8px 10px',
        borderRadius: 7,
        background: '#f8fafc',
        border: '1px solid #e2e8f0',
      }}
    >
      <div style={{ fontSize: 10, fontWeight: 600, color: '#64748b', textTransform: 'uppercase' }}>
        {label}
      </div>
      <div className="tabular-nums" style={{ fontSize: 13, fontWeight: 700, color: '#0f172a', marginTop: 2 }}>
        {value}
      </div>
      <div style={{ fontSize: 10.5, color: '#64748b' }}>{sub}</div>
    </div>
  );
}
