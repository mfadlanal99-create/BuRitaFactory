/**
 * Shared realistic truck kinematics, C¹ arc-filleted path compiler,
 * Ackermann steering model, and synchronized 60-FPS visual clock.
 *
 * Segregated International Campus Road Architecture (zero conflicts):
 * - Heavy Truck IN  (Lane 1): Z = 30.5 (24 m clear staging from West Gate X = -52)
 *     -> Turn North onto 60T N-S Weighbridge Bay (X = -28.0, Z = 21 -> 10 -> -1)
 * - Heavy Truck OUT (Lane 2): Z = 37.5 <- West Exit Return Lane (X = -18.5 / -20.5)
 * - Staff Vehicles: Front South Campus (Z > 60) [ZERO TRUCKS]
 * - North Logistics 2-Lane Corridor (Z = -12..-4):
 *     Eastbound IN:  Z = -9.8
 *     Westbound OUT: Z = -6.2
 *
 * Coordinate convention (Three.js right-handed):
 * - Truck origin is at the rear bumper center [x, y, z].
 * - Local forward axis is +X (cab nose faces +X when rotY = 0).
 * - rotY = atan2(-dz, dx): East = 0, North = +PI/2, West = PI, South = -PI/2.
 */

export interface TruckKinematicState {
  x: number;
  y: number;
  z: number;
  rotY: number;
  /** Radians: positive = nose UP (ramp climb / accel squat), negative = nose DOWN (braking dip) */
  pitch: number;
  /** Radians: local X-axis lean (centrifugal body roll in turns) */
  roll: number;
  /** Radians: cumulative forward tire rolling angle (apply as rotation.z = -wheelAngle) */
  wheelAngle: number;
  /** Radians: Ackermann front-wheel steering angle (apply as rotation.y = steerAngle) */
  steerAngle: number;
  docked: boolean;
  entryGateOpenRatio: number;
  exitGateOpenRatio: number;
  gateOpenRatio: number;
  phaseLabel: string;
  brakeOn: boolean;
  reversing: boolean;
  /** -1 = right, 1 = left, 2 = hazard (both), 0 = off */
  turnSignal: -1 | 0 | 1 | 2;
  speedMps: number;
}

export const REAR_AXLE_OFFSET = 2.45; // local X of rear tandem axle from rear bumper
export const WHEELBASE = 5.8; // rear tandem axle (2.45) to front steer axle (8.25)
export const WHEEL_RADIUS = 0.46;
export const CAB_FRONT_OFFSET = 9.39; // rear bumper to front bumper (8.25 + 1.14)

export const RM_TRUCK_CYCLE_SEC = 180;
export const FG_TRUCK_CYCLE_SEC = 180;

// --- Shared 60-FPS visual clock decoupled from 6 Hz / ×10..×300 sim snapshots ---
let visualTruckTimeSec = 0;

/**
 * Scales real-time truck motion gently with sim speed so trucks always move at
 * realistic yard speeds (7-13 km/h) & docking speeds (3.5-4.5 km/h) at 60 FPS.
 */
export function advanceVisualTruckTime(dt: number, simSpeed: number, running: boolean): number {
  if (running) {
    const scale =
      simSpeed <= 1 ? 1.0 : simSpeed <= 10 ? 1.25 : simSpeed <= 60 ? 1.5 : 1.75;
    visualTruckTimeSec += dt * scale;
  }
  return visualTruckTimeSec;
}

export function getVisualTruckTime(): number {
  return visualTruckTimeSec;
}

export function resetVisualTruckTime(): void {
  visualTruckTimeSec = 0;
}

// --- C¹ Smooth Path Primitives (Line + Circular Arc) ---
interface LinePrimitive {
  kind: 'line';
  x1: number;
  z1: number;
  x2: number;
  z2: number;
  length: number;
  sStart: number;
  heading: number;
}

interface ArcPrimitive {
  kind: 'arc';
  cx: number;
  cz: number;
  radius: number;
  startAngle: number;
  deltaAngle: number;
  length: number;
  sStart: number;
  curvature: number;
}

type PathPrimitive = LinePrimitive | ArcPrimitive;

export interface SmoothPath {
  segments: PathPrimitive[];
  totalLength: number;
  reverse: boolean;
}

interface AxleSample {
  ax: number;
  az: number;
  rotY: number;
  curvatureYaw: number;
}

const AXLE_SCRATCH: AxleSample = { ax: 0, az: 0, rotY: 0, curvatureYaw: 0 };

function clamp(v: number, lo: number, hi: number): number {
  return v < lo ? lo : v > hi ? hi : v;
}

function normalizeAngle(a: number): number {
  return ((a + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
}

function compileSmoothPath(
  waypoints: [number, number][],
  cornerRadius: number,
  reverse = false
): SmoothPath {
  const n = waypoints.length;
  const trimIn = new Array<number>(n).fill(0);
  const trimOut = new Array<number>(n).fill(0);
  const segLengths = new Array<number>(Math.max(0, n - 1)).fill(0);

  for (let i = 0; i < n - 1; i++) {
    segLengths[i] = Math.hypot(
      waypoints[i + 1][0] - waypoints[i][0],
      waypoints[i + 1][1] - waypoints[i][1]
    );
  }

  interface FilletInfo {
    cx: number;
    cz: number;
    radius: number;
    startAngle: number;
    deltaAngle: number;
    arcLen: number;
    curvature: number;
  }

  const fillets: (FilletInfo | null)[] = new Array(n).fill(null);

  for (let i = 1; i < n - 1; i++) {
    const p0 = waypoints[i - 1];
    const p1 = waypoints[i];
    const p2 = waypoints[i + 1];
    const l1 = segLengths[i - 1];
    const l2 = segLengths[i];
    if (l1 < 1e-4 || l2 < 1e-4) continue;

    const ux1 = (p1[0] - p0[0]) / l1;
    const uz1 = (p1[1] - p0[1]) / l1;
    const ux2 = (p2[0] - p1[0]) / l2;
    const uz2 = (p2[1] - p1[1]) / l2;

    const dot = clamp(ux1 * ux2 + uz1 * uz2, -1, 1);
    const turnAngle = Math.acos(dot);
    if (turnAngle < 0.02 || turnAngle > Math.PI - 0.02) continue;

    const halfTan = Math.tan(turnAngle * 0.5);
    const maxTrim = Math.min(l1, l2) * 0.48;
    const desiredTrim = cornerRadius * halfTan;
    const trim = Math.min(desiredTrim, maxTrim);
    const effRadius = trim / Math.max(1e-5, halfTan);
    if (effRadius < 0.25) continue;

    trimIn[i] = trim;
    trimOut[i] = trim;

    const h1 = Math.atan2(-uz1, ux1);
    const h2 = Math.atan2(-uz2, ux2);
    const dh = normalizeAngle(h2 - h1);
    const isLeft = dh > 0;

    const t1x = p1[0] - ux1 * trim;
    const t1z = p1[1] - uz1 * trim;

    const nx = isLeft ? uz1 : -uz1;
    const nz = isLeft ? -ux1 : ux1;

    const cx = t1x + nx * effRadius;
    const cz = t1z + nz * effRadius;

    const t2x = p1[0] + ux2 * trim;
    const t2z = p1[1] + uz2 * trim;

    const startAngle = Math.atan2(t1z - cz, t1x - cx);
    const endAngle = Math.atan2(t2z - cz, t2x - cx);
    const deltaAngle = normalizeAngle(endAngle - startAngle);
    const arcLen = Math.abs(deltaAngle) * effRadius;

    fillets[i] = {
      cx,
      cz,
      radius: effRadius,
      startAngle,
      deltaAngle,
      arcLen,
      curvature: (isLeft ? 1 : -1) / effRadius,
    };
  }

  const segments: PathPrimitive[] = [];
  let sAcc = 0;

  for (let i = 0; i < n - 1; i++) {
    const p0 = waypoints[i];
    const p1 = waypoints[i + 1];
    const l = segLengths[i];
    const ux = l > 1e-5 ? (p1[0] - p0[0]) / l : 1;
    const uz = l > 1e-5 ? (p1[1] - p0[1]) / l : 0;

    const startDist = trimOut[i];
    const endDist = l - trimIn[i + 1];
    const straightLen = endDist - startDist;
    if (straightLen > 0.01) {
      segments.push({
        kind: 'line',
        x1: p0[0] + ux * startDist,
        z1: p0[1] + uz * startDist,
        x2: p0[0] + ux * endDist,
        z2: p0[1] + uz * endDist,
        length: straightLen,
        sStart: sAcc,
        heading: Math.atan2(-uz, ux),
      });
      sAcc += straightLen;
    }

    const fillet = fillets[i + 1];
    if (fillet && fillet.arcLen > 0.01) {
      segments.push({
        kind: 'arc',
        cx: fillet.cx,
        cz: fillet.cz,
        radius: fillet.radius,
        startAngle: fillet.startAngle,
        deltaAngle: fillet.deltaAngle,
        length: fillet.arcLen,
        sStart: sAcc,
        curvature: fillet.curvature,
      });
      sAcc += fillet.arcLen;
    }
  }

  return {
    segments,
    totalLength: Math.max(0.001, sAcc),
    reverse,
  };
}

function compileAlleyDockReverse(
  arcCenter: [number, number],
  radius: number,
  startPolarAngle: number,
  deltaPolarAngle: number,
  endPoint: [number, number]
): SmoothPath {
  const [cx, cz] = arcCenter;
  const arcLen = Math.abs(deltaPolarAngle) * radius;
  const endAngle = startPolarAngle + deltaPolarAngle;
  const ex = cx + radius * Math.cos(endAngle);
  const ez = cz + radius * Math.sin(endAngle);

  const travelCurv = (deltaPolarAngle < 0 ? 1 : -1) / radius;

  const dx = endPoint[0] - ex;
  const dz = endPoint[1] - ez;
  const straightLen = Math.hypot(dx, dz);

  const segments: PathPrimitive[] = [
    {
      kind: 'arc',
      cx,
      cz,
      radius,
      startAngle: startPolarAngle,
      deltaAngle: deltaPolarAngle,
      length: arcLen,
      sStart: 0,
      curvature: travelCurv,
    },
  ];

  let totalLength = arcLen;
  if (straightLen > 0.01) {
    segments.push({
      kind: 'line',
      x1: ex,
      z1: ez,
      x2: endPoint[0],
      z2: endPoint[1],
      length: straightLen,
      sStart: arcLen,
      heading: Math.atan2(-dz, dx),
    });
    totalLength += straightLen;
  }

  return { segments, totalLength: Math.max(0.001, totalLength), reverse: true };
}

function sampleRawCurvature(path: SmoothPath, s: number): number {
  const segs = path.segments;
  for (let i = 0; i < segs.length; i++) {
    const seg = segs[i];
    if (s <= seg.sStart + seg.length || i === segs.length - 1) {
      return seg.kind === 'arc' ? seg.curvature : 0;
    }
  }
  return 0;
}

function sampleSmoothPath(path: SmoothPath, dist: number, out: AxleSample): AxleSample {
  const s = clamp(dist, 0, path.totalLength);
  const segs = path.segments;
  let ax = 0;
  let az = 0;
  let travelHeading = 0;

  for (let i = 0; i < segs.length; i++) {
    const seg = segs[i];
    if (s <= seg.sStart + seg.length || i === segs.length - 1) {
      const localS = clamp(s - seg.sStart, 0, seg.length);
      if (seg.kind === 'line') {
        const u = localS / Math.max(1e-6, seg.length);
        ax = seg.x1 + (seg.x2 - seg.x1) * u;
        az = seg.z1 + (seg.z2 - seg.z1) * u;
        travelHeading = seg.heading;
      } else {
        const u = localS / Math.max(1e-6, seg.length);
        const angle = seg.startAngle + seg.deltaAngle * u;
        ax = seg.cx + seg.radius * Math.cos(angle);
        az = seg.cz + seg.radius * Math.sin(angle);
        const dirSign = seg.deltaAngle >= 0 ? 1 : -1;
        const tx = -Math.sin(angle) * dirSign;
        const tz = Math.cos(angle) * dirSign;
        travelHeading = Math.atan2(-tz, tx);
      }
      break;
    }
  }

  const k1 = sampleRawCurvature(path, clamp(s - 0.6, 0, path.totalLength));
  const k2 = sampleRawCurvature(path, s);
  const k3 = sampleRawCurvature(path, clamp(s + 0.6, 0, path.totalLength));
  const smoothTravelCurv = 0.25 * k1 + 0.5 * k2 + 0.25 * k3;

  out.ax = ax;
  out.az = az;
  out.rotY = path.reverse ? normalizeAngle(travelHeading + Math.PI) : travelHeading;
  out.curvatureYaw = path.reverse ? -smoothTravelCurv : smoothTravelCurv;
  return out;
}

// --- Trapezoidal S-Curve Motion Profile ---
interface MotionSample {
  dist: number;
  speedMps: number;
  accelMps2: number;
}

const MOTION_SCRATCH: MotionSample = { dist: 0, speedMps: 0, accelMps2: 0 };

function evalTrapezoid(
  localT: number,
  duration: number,
  totalLen: number,
  rampFrac = 0.22,
  out: MotionSample = MOTION_SCRATCH
): MotionSample {
  const T = Math.max(0.001, duration);
  const t = clamp(localT, 0, T);
  const tr = clamp(rampFrac, 0.05, 0.45) * T;
  const vMax = totalLen / (T - tr);
  const aMax = vMax / tr;

  if (t < tr) {
    const u = t / tr;
    const sCurve = 0.5 - 0.5 * Math.cos(Math.PI * u);
    const speed = vMax * sCurve;
    const dist = vMax * (0.5 * t - (tr / (2 * Math.PI)) * Math.sin(Math.PI * u));
    const accel = aMax * (Math.PI * 0.5) * Math.sin(Math.PI * u);
    out.dist = clamp(dist, 0, totalLen);
    out.speedMps = speed;
    out.accelMps2 = accel;
  } else if (t <= T - tr) {
    const distAccel = 0.5 * vMax * tr;
    out.dist = clamp(distAccel + vMax * (t - tr), 0, totalLen);
    out.speedMps = vMax;
    out.accelMps2 = 0;
  } else {
    const td = T - t;
    const u = td / tr;
    const sCurve = 0.5 - 0.5 * Math.cos(Math.PI * u);
    const distRemaining = vMax * (0.5 * td - (tr / (2 * Math.PI)) * Math.sin(Math.PI * u));
    out.dist = clamp(totalLen - distRemaining, 0, totalLen);
    out.speedMps = vMax * sCurve;
    out.accelMps2 = -aMax * (Math.PI * 0.5) * Math.sin(Math.PI * u);
  }
  return out;
}

// --- Masterplan v2 60-Ton North-South Weighbridge Elevation Helper (X = -28.0, Z = 1..19, ramps Z = 19..21 & -1..1) ---
function weighbridgeHeightAt(px: number, pz: number): number {
  if (px < -30.0 || px > -26.0) return 0;
  if (pz >= 1.0 && pz <= 19.0) return 0.24;
  if (pz > 19.0 && pz <= 21.0) return 0.24 * ((21.0 - pz) / 2.0);
  if (pz >= -1.0 && pz < 1.0) return 0.24 * ((pz - -1.0) / 2.0);
  return 0;
}

function applyAxleToState(
  axle: AxleSample,
  speedMps: number,
  accelMps2: number,
  reversing: boolean,
  wheelDist: number,
  out: TruckKinematicState
): void {
  const cosY = Math.cos(axle.rotY);
  const sinY = Math.sin(axle.rotY);

  out.x = axle.ax - REAR_AXLE_OFFSET * cosY;
  out.z = axle.az + REAR_AXLE_OFFSET * sinY;
  out.rotY = axle.rotY;

  const frontX = axle.ax + WHEELBASE * cosY;
  const frontZ = axle.az - WHEELBASE * sinY;
  const hRear = weighbridgeHeightAt(axle.ax, axle.az);
  const hFront = weighbridgeHeightAt(frontX, frontZ);
  out.y = (hRear + hFront) * 0.5;

  const rampPitch = Math.atan2(hFront - hRear, WHEELBASE);
  const signedAccel = reversing ? -accelMps2 : accelMps2;
  const suspPitch = clamp(signedAccel * 0.012, -0.028, 0.028);
  out.pitch = rampPitch + suspPitch;

  out.roll = clamp(axle.curvatureYaw * speedMps * speedMps * 0.032, -0.045, 0.045);
  out.steerAngle = clamp(Math.atan(WHEELBASE * axle.curvatureYaw), -0.58, 0.58);
  out.wheelAngle = wheelDist / WHEEL_RADIUS;
  out.speedMps = speedMps;
  out.reversing = reversing;

  if (reversing) {
    out.turnSignal = 2;
  } else if (axle.curvatureYaw > 0.06) {
    out.turnSignal = 1;
  } else if (axle.curvatureYaw < -0.06) {
    out.turnSignal = -1;
  } else {
    out.turnSignal = 0;
  }
}

/**
 * Independent West Logistics Gate boom clearance helpers (X = -52):
 * - Entry Boom Gate: Lane IN  (Z = 30.5), X = -52.0
 * - Exit Boom Gate:  Lane OUT (Z = 37.5), X = -52.0
 */
function computeLaneGateRatio(
  x: number,
  z: number,
  rotY: number,
  laneZ: number
): number {
  if (Math.abs(z - laneZ) > 2.4) return 0;
  const cosY = Math.cos(rotY);
  const xFront = x + (cosY >= 0 ? CAB_FRONT_OFFSET * cosY : 0);
  const xRear = x + (cosY < 0 ? CAB_FRONT_OFFSET * cosY : 0);
  const minX = Math.min(xFront, xRear);
  const maxX = Math.max(xFront, xRear);
  const openStart = -59.5;
  const openEnd = -45.5;
  if (maxX < openStart || minX > openEnd) return 0;
  const lead = clamp((maxX - openStart) / 3.8, 0, 1);
  const trail = clamp((openEnd - minX) / 4.2, 0, 1);
  return Math.min(lead, trail);
}

// --- Precompiled Masterplan v2 Segregated Logistics Routes (Rear-Axle Coordinates) ---

// RM Truck (T = 180 s): West Gate IN (Z=30.5) -> 24 m straight East -> N-S Weighbridge 60T (X=-28.0, Z=21..10..-1) -> Dock RM-1 (X=0, Z=10.0) -> West Gate OUT (Z=37.5)
const RM_APPROACH_GATE = compileSmoothPath(
  [
    [-64.0, 30.5],
    [-58.0, 30.5],
  ],
  4.0
);

const RM_GATE_TO_WEIGH = compileSmoothPath(
  [
    [-58.0, 30.5],
    [-28.0, 30.5],
    [-28.0, 12.25],
  ],
  5.5
);

// Descend North ramp (Z = 1..-1), loop cleanly East & South along RM Apron (X = -16.5) to Southbound staging (-16.5, 16.0)
const RM_WEIGH_TO_STAGING = compileSmoothPath(
  [
    [-28.0, 12.25],
    [-28.0, -6.2],
    [-16.5, -6.2],
    [-16.5, 16.0],
  ],
  5.0
);

// Quarter-circle centered (-10.5, 16.0), R=6.0:
// start (-16.5, 16.0) [polar = PI, facing South], sweep +PI/2 -> (-10.5, 10.0) [polar = 3*PI/2, facing West], then straight East to (-3.0, 10.0)
const RM_ALLEY_DOCK_REVERSE = compileAlleyDockReverse(
  [-10.5, 16.0],
  6.0,
  Math.PI,
  Math.PI / 2,
  [-3.0, 10.0]
);

// Exit strictly via West Apron Spine (X = -18.5) -> West Logistics Gate OUT Lane (Z = 37.5)
const RM_EXIT_TO_GATE = compileSmoothPath(
  [
    [-3.0, 10.0],
    [-18.5, 10.0],
    [-18.5, 37.5],
    [-64.0, 37.5],
  ],
  6.0
);

// FG Cold-Chain Truck (T = 180 s):
// Exit strictly via East FG Apron (X=100.5) -> North Westbound (Z=-6.2) -> West Spine (X=-20.5) -> West Gate OUT (Z=37.5)
const FG_EXIT_TO_GATE = compileSmoothPath(
  [
    [87.0, 7.5],
    [100.5, 7.5],
    [100.5, -6.2],
    [-20.5, -6.2],
    [-20.5, 37.5],
    [-64.0, 37.5],
  ],
  6.5
);

const FG_APPROACH_GATE = compileSmoothPath(
  [
    [-64.0, 30.5],
    [-58.0, 30.5],
  ],
  4.0
);

// Enter via West Gate IN (Z=30.5) -> 24 m straight East -> turn North onto N-S Weighbridge 60T (X=-28.0, Z=12.25)
const FG_GATE_TO_WEIGH = compileSmoothPath(
  [
    [-58.0, 30.5],
    [-28.0, 30.5],
    [-28.0, 12.25],
  ],
  5.5
);

// Descend North ramp (Z = 1..-1) -> North Eastbound Service Road (Z=-9.8) -> East FG 32 m Apron (X=102.5)
const FG_WEIGH_TO_STAGING = compileSmoothPath(
  [
    [-28.0, 12.25],
    [-28.0, -9.8],
    [102.5, -9.8],
    [102.5, 13.5],
  ],
  6.5
);

// Quarter-circle centered (96.5, 13.5), R=6.0:
// start (102.5, 13.5) [polar = 0], sweep -PI/2 -> (96.5, 7.5) [polar = -PI/2], then straight West to (87.0, 7.5)
const FG_ALLEY_DOCK_REVERSE = compileAlleyDockReverse(
  [96.5, 13.5],
  6.0,
  0,
  -Math.PI / 2,
  [87.0, 7.5]
);

const RM_D1 = RM_APPROACH_GATE.totalLength;
const RM_D2 = RM_D1 + RM_GATE_TO_WEIGH.totalLength;
const RM_D3 = RM_D2 + RM_WEIGH_TO_STAGING.totalLength;
const RM_D4 = RM_D3 - RM_ALLEY_DOCK_REVERSE.totalLength;

const FG_D1 = FG_EXIT_TO_GATE.totalLength;
const FG_D2 = FG_D1 + FG_APPROACH_GATE.totalLength;
const FG_D3 = FG_D2 + FG_GATE_TO_WEIGH.totalLength;
const FG_D4 = FG_D3 + FG_WEIGH_TO_STAGING.totalLength;

function createEmptyState(): TruckKinematicState {
  return {
    x: 0,
    y: 0,
    z: 0,
    rotY: 0,
    pitch: 0,
    roll: 0,
    wheelAngle: 0,
    steerAngle: 0,
    docked: false,
    entryGateOpenRatio: 0,
    exitGateOpenRatio: 0,
    gateOpenRatio: 0,
    phaseLabel: '',
    brakeOn: false,
    reversing: false,
    turnSignal: 0,
    speedMps: 0,
  };
}

function finalizeGates(
  res: TruckKinematicState,
  entryRatio: number,
  exitRatio: number
): TruckKinematicState {
  res.entryGateOpenRatio = entryRatio;
  res.exitGateOpenRatio = exitRatio;
  res.gateOpenRatio = Math.max(entryRatio, exitRatio);
  return res;
}

/**
 * Evaluates segregated physical kinematics of the active RM delivery truck (T = 180 s).
 */
export function evalRmTruckState(timeSec: number, out?: TruckKinematicState): TruckKinematicState {
  const res = out ?? createEmptyState();
  const t = ((timeSec % RM_TRUCK_CYCLE_SEC) + RM_TRUCK_CYCLE_SEC) % RM_TRUCK_CYCLE_SEC;
  res.docked = false;
  res.brakeOn = false;
  res.reversing = false;
  res.turnSignal = 0;

  if (t < 7) {
    res.phaseLabel = 'Tiba di Jalur Truk Masuk';
    const m = evalTrapezoid(t, 7, RM_APPROACH_GATE.totalLength, 0.3);
    const axle = sampleSmoothPath(RM_APPROACH_GATE, m.dist, AXLE_SCRATCH);
    applyAxleToState(axle, m.speedMps, m.accelMps2, false, m.dist, res);
    res.brakeOn = m.accelMps2 < -0.15;
    return finalizeGates(res, 0, 0);
  }
  if (t < 10) {
    res.phaseLabel = 'Pemeriksaan Pos Satpam (IN)';
    const axle = sampleSmoothPath(RM_APPROACH_GATE, RM_APPROACH_GATE.totalLength, AXLE_SCRATCH);
    applyAxleToState(axle, 0, 0, false, RM_D1, res);
    res.brakeOn = true;
    return finalizeGates(res, clamp((t - 7.5) / 2.2, 0, 1), 0);
  }
  if (t < 27) {
    res.phaseLabel = 'Disinfeksi Roda & Naik Timbangan';
    const m = evalTrapezoid(t - 10, 17, RM_GATE_TO_WEIGH.totalLength, 0.2);
    const axle = sampleSmoothPath(RM_GATE_TO_WEIGH, m.dist, AXLE_SCRATCH);
    applyAxleToState(axle, m.speedMps, m.accelMps2, false, RM_D1 + m.dist, res);
    res.brakeOn = m.accelMps2 < -0.15;
    const entry = Math.max(
      t < 14 ? clamp(1 - (t - 12.5) / 1.5, 0, 1) : 0,
      computeLaneGateRatio(res.x, res.z, res.rotY, 30.5)
    );
    return finalizeGates(res, entry, 0);
  }
  if (t < 35) {
    res.phaseLabel = 'Timbang Truk 60 Ton (Bruto)';
    const axle = sampleSmoothPath(RM_GATE_TO_WEIGH, RM_GATE_TO_WEIGH.totalLength, AXLE_SCRATCH);
    applyAxleToState(axle, 0, 0, false, RM_D2, res);
    res.brakeOn = true;
    return finalizeGates(res, 0, 0);
  }
  if (t < 54) {
    res.phaseLabel = 'Manuver Menuju Staging RM-1';
    const m = evalTrapezoid(t - 35, 19, RM_WEIGH_TO_STAGING.totalLength, 0.24);
    const axle = sampleSmoothPath(RM_WEIGH_TO_STAGING, m.dist, AXLE_SCRATCH);
    applyAxleToState(axle, m.speedMps, m.accelMps2, false, RM_D2 + m.dist, res);
    res.brakeOn = m.accelMps2 < -0.15;
    return finalizeGates(res, 0, 0);
  }
  if (t < 56.5) {
    res.phaseLabel = 'Persiapan Mundur Dock RM-1';
    const axle = sampleSmoothPath(RM_WEIGH_TO_STAGING, RM_WEIGH_TO_STAGING.totalLength, AXLE_SCRATCH);
    applyAxleToState(axle, 0, 0, true, RM_D3, res);
    res.brakeOn = true;
    res.turnSignal = 2;
    return finalizeGates(res, 0, 0);
  }
  if (t < 71) {
    res.phaseLabel = 'Docking Mundur RM-1';
    const m = evalTrapezoid(t - 56.5, 14.5, RM_ALLEY_DOCK_REVERSE.totalLength, 0.24);
    const axle = sampleSmoothPath(RM_ALLEY_DOCK_REVERSE, m.dist, AXLE_SCRATCH);
    applyAxleToState(axle, m.speedMps, m.accelMps2, true, RM_D3 - m.dist, res);
    res.brakeOn = m.accelMps2 < -0.08;
    return finalizeGates(res, 0, 0);
  }
  if (t < 136) {
    res.phaseLabel = 'Bongkar Muat Palet RM';
    res.x = -0.55;
    res.y = 0;
    res.z = 10.0;
    res.rotY = Math.PI;
    res.pitch = 0;
    res.roll = 0;
    res.steerAngle = 0;
    res.wheelAngle = RM_D4 / WHEEL_RADIUS;
    res.docked = true;
    res.brakeOn = true;
    res.reversing = false;
    res.turnSignal = 0;
    res.speedMps = 0;
    return finalizeGates(res, 0, 0);
  }
  if (t < 174) {
    res.phaseLabel = 'Keluar Jalur Truk (OUT)';
    const m = evalTrapezoid(t - 136, 38, RM_EXIT_TO_GATE.totalLength, 0.16);
    const axle = sampleSmoothPath(RM_EXIT_TO_GATE, m.dist, AXLE_SCRATCH);
    applyAxleToState(axle, m.speedMps, m.accelMps2, false, RM_D4 + m.dist, res);
    res.brakeOn = m.accelMps2 < -0.15;
    return finalizeGates(res, 0, computeLaneGateRatio(res.x, res.z, res.rotY, 37.5));
  }
  res.phaseLabel = 'Menunggu Truk RM Berikutnya';
  const axle = sampleSmoothPath(RM_EXIT_TO_GATE, RM_EXIT_TO_GATE.totalLength, AXLE_SCRATCH);
  applyAxleToState(axle, 0, 0, false, RM_D4 + RM_EXIT_TO_GATE.totalLength, res);
  res.brakeOn = true;
  return finalizeGates(res, 0, 0);
}

/**
 * Evaluates segregated physical kinematics of the active FG Cold-Chain dispatch truck (T = 180 s).
 * Strictly uses North Logistics 2-lane corridor & West Exit Return Lane — zero overlap with South Staff Boulevard.
 */
export function evalFgTruckState(timeSec: number, out?: TruckKinematicState): TruckKinematicState {
  const res = out ?? createEmptyState();
  const t = ((timeSec % FG_TRUCK_CYCLE_SEC) + FG_TRUCK_CYCLE_SEC) % FG_TRUCK_CYCLE_SEC;
  res.docked = false;
  res.brakeOn = false;
  res.reversing = false;
  res.turnSignal = 0;

  if (t < 55) {
    res.phaseLabel = 'Muat Karton di Dock FG-1';
    res.x = 84.55;
    res.y = 0;
    res.z = 7.5;
    res.rotY = 0;
    res.pitch = 0;
    res.roll = 0;
    res.steerAngle = 0;
    res.wheelAngle = 0;
    res.docked = true;
    res.brakeOn = true;
    res.reversing = false;
    res.turnSignal = 0;
    res.speedMps = 0;
    return finalizeGates(res, 0, 0);
  }
  if (t < 106) {
    res.phaseLabel = 'Dispatch Cold Chain (Jalur Utara)';
    const m = evalTrapezoid(t - 55, 51, FG_EXIT_TO_GATE.totalLength, 0.14);
    const axle = sampleSmoothPath(FG_EXIT_TO_GATE, m.dist, AXLE_SCRATCH);
    applyAxleToState(axle, m.speedMps, m.accelMps2, false, m.dist, res);
    res.brakeOn = m.accelMps2 < -0.15;
    return finalizeGates(res, 0, computeLaneGateRatio(res.x, res.z, res.rotY, 37.5));
  }
  if (t < 110) {
    res.phaseLabel = 'Menunggu Truk Pengganti';
    const axle = sampleSmoothPath(FG_EXIT_TO_GATE, FG_EXIT_TO_GATE.totalLength, AXLE_SCRATCH);
    applyAxleToState(axle, 0, 0, false, FG_D1, res);
    res.brakeOn = true;
    return finalizeGates(res, 0, 0);
  }
  if (t < 115) {
    res.phaseLabel = 'Truk FG Baru · Pos Satpam (IN)';
    if (t < 112.5) {
      const m = evalTrapezoid(t - 110, 2.5, FG_APPROACH_GATE.totalLength, 0.3);
      const axle = sampleSmoothPath(FG_APPROACH_GATE, m.dist, AXLE_SCRATCH);
      applyAxleToState(axle, m.speedMps, m.accelMps2, false, FG_D1 + m.dist, res);
      res.brakeOn = m.accelMps2 < -0.15;
      return finalizeGates(res, clamp((t - 111.2) / 1.5, 0, 1), 0);
    }
    const axle = sampleSmoothPath(FG_APPROACH_GATE, FG_APPROACH_GATE.totalLength, AXLE_SCRATCH);
    applyAxleToState(axle, 0, 0, false, FG_D2, res);
    res.brakeOn = true;
    return finalizeGates(res, clamp((t - 111.2) / 2.0, 0, 1), 0);
  }
  if (t < 128) {
    res.phaseLabel = 'Truk FG Masuk → Naik Timbangan 60 T';
    const m = evalTrapezoid(t - 115, 13, FG_GATE_TO_WEIGH.totalLength, 0.2);
    const axle = sampleSmoothPath(FG_GATE_TO_WEIGH, m.dist, AXLE_SCRATCH);
    applyAxleToState(axle, m.speedMps, m.accelMps2, false, FG_D2 + m.dist, res);
    res.brakeOn = m.accelMps2 < -0.15;
    const entry = Math.max(
      t < 119 ? clamp(1 - (t - 117.5) / 1.5, 0, 1) : 0,
      computeLaneGateRatio(res.x, res.z, res.rotY, 30.5)
    );
    return finalizeGates(res, entry, 0);
  }
  if (t < 132) {
    res.phaseLabel = 'Timbang Truk FG 60 Ton (Tara)';
    const axle = sampleSmoothPath(FG_GATE_TO_WEIGH, FG_GATE_TO_WEIGH.totalLength, AXLE_SCRATCH);
    applyAxleToState(axle, 0, 0, false, FG_D3, res);
    res.brakeOn = true;
    return finalizeGates(res, 0, 0);
  }
  if (t < 164) {
    res.phaseLabel = 'Truk FG → Jalur Utara → Apron FG';
    const m = evalTrapezoid(t - 132, 32, FG_WEIGH_TO_STAGING.totalLength, 0.14);
    const axle = sampleSmoothPath(FG_WEIGH_TO_STAGING, m.dist, AXLE_SCRATCH);
    applyAxleToState(axle, m.speedMps, m.accelMps2, false, FG_D3 + m.dist, res);
    res.brakeOn = m.accelMps2 < -0.15;
    return finalizeGates(res, 0, 0);
  }
  if (t < 166.5) {
    res.phaseLabel = 'Persiapan Mundur Dock FG-1';
    const axle = sampleSmoothPath(FG_WEIGH_TO_STAGING, FG_WEIGH_TO_STAGING.totalLength, AXLE_SCRATCH);
    applyAxleToState(axle, 0, 0, true, FG_D4, res);
    res.brakeOn = true;
    res.turnSignal = 2;
    return finalizeGates(res, 0, 0);
  }
  res.phaseLabel = 'Docking Mundur FG-1';
  const m = evalTrapezoid(t - 166.5, 13.5, FG_ALLEY_DOCK_REVERSE.totalLength, 0.24);
  const axle = sampleSmoothPath(FG_ALLEY_DOCK_REVERSE, m.dist, AXLE_SCRATCH);
  applyAxleToState(axle, m.speedMps, m.accelMps2, true, FG_D4 - m.dist, res);
  res.brakeOn = m.accelMps2 < -0.08;
  return finalizeGates(res, 0, 0);
}
