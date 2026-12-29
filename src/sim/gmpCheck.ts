import { FACILITY_CONFIG } from '../config/facilities';
import type { FlowPathDef, GmpCheckResult, GmpConflict, Vec2 } from '../types';

const EPS = 1e-6;

function cross2D(ax: number, az: number, bx: number, bz: number): number {
  return ax * bz - az * bx;
}

function pointOnSegment(px: number, pz: number, ax: number, az: number, bx: number, bz: number): boolean {
  return (
    px >= Math.min(ax, bx) - EPS &&
    px <= Math.max(ax, bx) + EPS &&
    pz >= Math.min(az, bz) - EPS &&
    pz <= Math.max(az, bz) + EPS
  );
}

/**
 * Returns intersection point in 2D (X, Z) if segment AB and segment CD intersect,
 * otherwise returns null. Handles both proper crossings and collinear overlaps.
 */
function segmentIntersection2D(
  a: Vec2,
  b: Vec2,
  c: Vec2,
  d: Vec2
): Vec2 | null {
  const rX = b[0] - a[0];
  const rZ = b[1] - a[1];
  const sX = d[0] - c[0];
  const sZ = d[1] - c[1];

  const denom = cross2D(rX, rZ, sX, sZ);
  const qmpX = c[0] - a[0];
  const qmpZ = c[1] - a[1];
  const qmpCrossR = cross2D(qmpX, qmpZ, rX, rZ);

  if (Math.abs(denom) < EPS && Math.abs(qmpCrossR) < EPS) {
    // Collinear — check overlap
    const rLenSq = rX * rX + rZ * rZ;
    if (rLenSq < EPS) {
      return pointOnSegment(a[0], a[1], c[0], c[1], d[0], d[1]) ? [a[0], a[1]] : null;
    }
    const t0 = ((c[0] - a[0]) * rX + (c[1] - a[1]) * rZ) / rLenSq;
    const t1 = ((d[0] - a[0]) * rX + (d[1] - a[1]) * rZ) / rLenSq;
    const tMin = Math.max(0, Math.min(t0, t1));
    const tMax = Math.min(1, Math.max(t0, t1));
    if (tMin <= tMax + EPS) {
      const tMid = (tMin + tMax) * 0.5;
      return [a[0] + tMid * rX, a[1] + tMid * rZ];
    }
    return null;
  }

  if (Math.abs(denom) < EPS) {
    // Parallel, non-intersecting
    return null;
  }

  const t = cross2D(qmpX, qmpZ, sX, sZ) / denom;
  const u = qmpCrossR / denom;
  if (t >= -EPS && t <= 1 + EPS && u >= -EPS && u <= 1 + EPS) {
    return [a[0] + t * rX, a[1] + t * rZ];
  }
  return null;
}

interface ConflictRule {
  severity: 'warning' | 'critical';
  message: string;
}

function getConflictRule(a: FlowPathDef, b: FlowPathDef): ConflictRule | null {
  if (a.type === b.type) {
    // Special personnel segregation check: High Care (White) must never cross Grey/Filling staff
    if (a.type === 'personnel') {
      const aWhite = a.subType === 'white_staff';
      const bWhite = b.subType === 'white_staff';
      if (aWhite !== bWhite) {
        return {
          severity: 'critical',
          message:
            'Alur personel High Care (White) bersilangan dengan personel Grey/Filling (risiko kontaminasi silang mikrobiologis).',
        };
      }
    }
    return null;
  }

  const pair = [a.type, b.type].sort().join(':');
  if (pair === 'cooked:material') {
    return {
      severity: 'critical',
      message:
        'Alur bahan baku mentah bersilangan langsung dengan alur produk matang (risiko kontaminasi silang pasca kill-step).',
    };
  }
  if (pair === 'cooked:waste') {
    return {
      severity: 'critical',
      message:
        'Alur produk matang bersilangan dengan jalur limbah (pelanggaran kritis GMP zona White).',
    };
  }
  if (pair === 'material:waste') {
    return {
      severity: 'critical',
      message:
        'Alur bahan baku bersilangan dengan jalur pembuangan limbah (risiko kontaminasi fisik/biologis).',
    };
  }
  if (pair === 'personnel:waste') {
    return {
      severity: 'warning',
      message:
        'Alur personel bersilangan dengan jalur limbah. Pisahkan pintu & jadwal pembuangan limbah.',
    };
  }

  // Personnel vs product care-zone checks
  const pers = a.type === 'personnel' ? a : b.type === 'personnel' ? b : null;
  const prod = a.type === 'material' || a.type === 'cooked' ? a : b.type === 'material' || b.type === 'cooked' ? b : null;
  if (pers && prod) {
    if (pers.subType === 'white_staff' && prod.type === 'material') {
      return {
        severity: 'warning',
        message:
          'Personel High Care (White) melintasi jalur bahan baku mentah. Wajib melalui airlock terpisah.',
      };
    }
    if ((pers.subType === 'grey_staff' || pers.subType === 'filling_staff') && prod.type === 'cooked') {
      return {
        severity: 'critical',
        message:
          'Personel Grey/Filling melintasi jalur produk matang zona White (pelanggaran pemisahan zona higiene).',
      };
    }
  }

  return null;
}

/**
 * Performs 2D geometric segment-segment intersection validation across
 * all FACILITY_CONFIG.flowPaths to guarantee zero cross-contamination crossings.
 */
export function runGmpCrossCheck(): GmpCheckResult {
  const paths = FACILITY_CONFIG.flowPaths;
  const conflicts: GmpConflict[] = [];
  let checksRun = 0;

  for (let i = 0; i < paths.length; i++) {
    const pathA = paths[i];
    for (let j = i + 1; j < paths.length; j++) {
      const pathB = paths[j];
      const rule = getConflictRule(pathA, pathB);
      if (!rule) continue;

      let reportedForPair = false;
      for (let sa = 0; sa < pathA.points.length - 1 && !reportedForPair; sa++) {
        const a1: Vec2 = [pathA.points[sa][0], pathA.points[sa][2]];
        const a2: Vec2 = [pathA.points[sa + 1][0], pathA.points[sa + 1][2]];
        for (let sb = 0; sb < pathB.points.length - 1; sb++) {
          const b1: Vec2 = [pathB.points[sb][0], pathB.points[sb][2]];
          const b2: Vec2 = [pathB.points[sb + 1][0], pathB.points[sb + 1][2]];
          checksRun++;

          const hit = segmentIntersection2D(a1, a2, b1, b2);
          if (hit) {
            conflicts.push({
              id: `gmp-conflict-${pathA.id}-${pathB.id}-${sa}-${sb}`,
              severity: rule.severity,
              pathA: pathA.label,
              pathB: pathB.label,
              typeA: pathA.type,
              typeB: pathB.type,
              point: [Number(hit[0].toFixed(2)), Number(hit[1].toFixed(2))],
              message: rule.message,
            });
            reportedForPair = true;
            break;
          }
        }
      }
    }
  }

  const passed = conflicts.length === 0;
  const criticalCount = conflicts.filter((c) => c.severity === 'critical').length;
  const summary = passed
    ? `Lulus validasi GMP: tidak ditemukan persilangan cross-contamination pada ${paths.length} jalur (${checksRun} uji segmen 2D).`
    : `Ditemukan ${conflicts.length} potensi persilangan alur (${criticalCount} kritis) dari ${checksRun} uji segmen 2D. Tinjau kembali pemisahan jalur.`;

  return {
    checkedAt: Date.now(),
    passed,
    summary,
    conflicts,
    checksRun,
  };
}
