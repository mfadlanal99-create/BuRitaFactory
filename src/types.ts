export type Vec3 = [number, number, number];
export type Vec2 = [number, number];

export type ZoneId =
  | 'black'
  | 'grey'
  | 'white'
  | 'fg'
  | 'personnel'
  | 'utilities'
  | 'waste'
  | 'filling';

export type StationLine = 'roti' | 'bakpao' | 'filling' | 'shared';

export type StationZone = 'black' | 'grey' | 'white' | 'fg';

export type StationKind = 'one_piece' | 'batch' | 'continuous_dwell';

export type StationState =
  | 'running'
  | 'idle'
  | 'starved'
  | 'blocked'
  | 'down'
  | 'cleaning'
  | 'ccp_hold';

export type MachineType =
  | 'weigh_table'
  | 'spiral_mixer'
  | 'bulk_trolley'
  | 'divider'
  | 'rounder'
  | 'inter_proofer'
  | 'moulder'
  | 'panning_table'
  | 'final_proofer'
  | 'tunnel_oven'
  | 'depanner'
  | 'spiral_cooler'
  | 'slicer'
  | 'hffs'
  | 'metal_detector'
  | 'checkweigher'
  | 'cartoning_station'
  | 'dough_sheeter'
  | 'encruster'
  | 'tray_table'
  | 'bakpao_proofer'
  | 'tunnel_steamer'
  | 'cooling_conveyor'
  | 'blast_freezer'
  | 'prep_table'
  | 'jacketed_kettle'
  | 'blast_chiller'
  | 'pass_box';

export type ProductVisualType =
  | 'dough_ball'
  | 'dough_pan'
  | 'bread_baked'
  | 'bread_sliced'
  | 'bread_pack'
  | 'bakpao_raw'
  | 'bakpao_steamed'
  | 'bakpao_pack'
  | 'carton'
  | 'filling_batch';

export type SimScenario = 'normal' | 'breakdown' | 'ccp_deviation' | 'demand_plus_20';

export type SimSpeed = 1 | 10 | 60 | 300;

export type CameraPresetId =
  | 'overview'
  | 'kawasan'
  | 'roti'
  | 'bakpao'
  | 'filling'
  | 'highcare'
  | 'gudang';

export type ActiveModal =
  | 'none'
  | 'yamazumi'
  | 'deviations'
  | 'audit5s'
  | 'violationGame'
  | 'tour'
  | 'trace'
  | 'about'
  | 'gmpCheck'
  | 'analytics';

export type HaccpId =
  | 'CCP-1'
  | 'CCP-1b'
  | 'CCP-2a'
  | 'CCP-2b'
  | 'CCP-3'
  | 'OPRP-1'
  | 'OPRP-2'
  | 'OPRP-3';

export type HaccpStatus = 'ok' | 'warning' | 'deviation';

export type ToolColorCode = 'white' | 'blue' | 'yellow' | 'red' | 'green';

export type FlowType = 'material' | 'cooked' | 'personnel' | 'waste';

export type UtilityType = 'steam' | 'water' | 'air' | 'refrigeration';

export interface BoxBounds2D {
  id: string;
  label?: string;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  height?: number;
}

export interface ZoneDef {
  id: ZoneId;
  name: string;
  shortName: string;
  careLevel: string;
  color: string;
  pressurePa: number | null;
  x: number;
  z: number;
  width: number;
  depth: number;
  floorHeight?: number;
  description: string;
}

export interface WallSegmentDef {
  id: string;
  x1: number;
  z1: number;
  x2: number;
  z2: number;
  height: number;
  thickness: number;
  kind: 'exterior' | 'partition' | 'kill_step' | 'glass_partition';
  color?: string;
  /** Optional doorway openings cut along the wall length (in meters from x1/z1) */
  openings?: WallOpeningDef[];
}

export interface WallOpeningDef {
  id: string;
  offset: number;
  width: number;
  height: number;
  doorType:
    | 'rapid_roll'
    | 'pass_through'
    | 'swing_self_close'
    | 'pass_box'
    | 'dock'
    | 'open'
    | 'emergency_exit';
  label?: string;
  hasAirCurtain?: boolean;
}

export interface RoomLabelDef {
  id: string;
  label: string;
  sublabel?: string;
  position: Vec3;
  zone: ZoneId;
}

export interface StationParam {
  value: number;
  unit: string;
  min?: number;
  max?: number;
  label: string;
}

export interface Station {
  id: string;
  name: string;
  assetCode: string;
  line: StationLine;
  zone: StationZone;
  kind: StationKind;
  cycleTimeSec?: number;
  batchSize?: number;
  batchTimeSec?: number;
  dwellSec?: number;
  capacityPcs?: number;
  wipLimitOut: number;
  position: Vec3;
  rotationY?: number;
  /** Realistic footprint L (along X), W (along Z), H (Y) in meters */
  size: Vec3;
  machineType: MachineType;
  modelUrl?: string;
  operators: number;
  ccpId?: HaccpId;
  oprpId?: HaccpId;
  mtbfMin?: number;
  mttrMin?: number;
  params?: Record<string, StationParam>;
  sop: string[];
  pmSchedule: string;
  cleaningTask: string;
  cleaningColorCode?: ToolColorCode;
  isCleanByDefault?: boolean;
  /** True if station crosses grey/white kill-step barrier */
  isKillStepPassThrough?: boolean;
  productIn?: ProductVisualType;
  productOut?: ProductVisualType;
  description: string;
}

export interface StationRuntime {
  id: string;
  state: StationState;
  progress: number; // 0..1
  inBufferCount: number;
  outBufferCount: number;
  processedCount: number;
  rejectCount: number;
  holdCount: number;
  utilization: number; // 0..1
  availability: number; // 0..1
  performance: number; // 0..1
  quality: number; // 0..1
  oee: number; // 0..1
  effectiveCycleSec: number;
  activeOperatorCount: number;
  isBottleneck: boolean;
  cleanStatus: 'clean' | 'needs_cleaning';
  alarmMessage?: string;
  liveParams: Record<string, number>;
  downTimeSec: number;
  runTimeSec: number;
  blockedTimeSec: number;
  starvedTimeSec: number;
}

export interface TraceEvent {
  stationId: string;
  stationName: string;
  inSec: number;
  outSec: number;
  ccpId?: HaccpId;
  ccpReading?: string;
  status: 'ok' | 'hold' | 'rejected';
}

export interface Piece {
  id: string;
  sku: string;
  lot: string;
  line: 'roti' | 'bakpao' | 'filling';
  stage: number;
  stationId: string;
  enteredAt: number;
  progress: number; // 0..1 within current station/segment
  visualType: ProductVisualType;
  position: Vec3;
  history: TraceEvent[];
  status: 'ok' | 'hold' | 'rejected';
}

export type DeviationType =
  | 'oven_temp_drop'
  | 'steam_pressure_drop'
  | 'metal_contamination'
  | 'filling_cooling_fail';

export interface DeviationEvent {
  id: string;
  type: DeviationType;
  ccpId: HaccpId;
  stationId: string;
  title: string;
  valueText: string;
  limitText: string;
  startedAtSec: number;
  resolvedAtSec?: number;
  affectedPieceIds: string[];
  heldCount: number;
  correctiveAction: string;
  active: boolean;
  andonTriggered: boolean;
}

export interface LineKpi {
  line: 'roti' | 'bakpao';
  targetShiftPcs: number;
  outputPcs: number;
  throughputPerHour: number;
  avgLeadTimeSec: number;
  wipTotal: number;
  rejectCount: number;
  holdCount: number;
  taktSec: number;
  availability: number;
  performance: number;
  quality: number;
  oee: number;
  bottleneckStationId: string | null;
}

export interface KpiSnapshot {
  roti: LineKpi;
  bakpao: LineKpi;
  totalOutputPcs: number;
  totalWip: number;
  totalRejects: number;
  totalHolds: number;
  operatorUtilization: number;
  globalOee: number;
  bottleneckStationId: string | null;
}

export interface YamazumiEntry {
  stationId: string;
  name: string;
  line: 'roti' | 'bakpao';
  cycleTimeSec: number;
  taktSec: number;
  effectiveCycleSec: number;
  operators: number;
  utilization: number;
  isBottleneck: boolean;
  overTakt: boolean;
  kind: StationKind;
}

export interface UtilityTelemetry {
  powerKw: number;
  powerKwh: number;
  steamKgPerHr: number;
  steamKgTotal: number;
  waterLPerHr: number;
  waterLTotal: number;
  refrigerationKw: number;
}

export interface FinancialSnapshot {
  revenueIdr: number;
  scrapLossIdr: number;
  holdValueIdr: number;
  netOutputValueIdr: number;
  unitPriceRotiIdr: number;
  unitPriceBakpaoIdr: number;
}

export interface SimHistoryPoint {
  timeSec: number;
  rotiThroughputHr: number;
  bakpaoThroughputHr: number;
  totalWip: number;
  globalOee: number;
}

export interface BottleneckAdvice {
  line: 'roti' | 'bakpao';
  stationId: string;
  stationName: string;
  cycleTimeSec: number;
  taktSec: number;
  severity: 'ok' | 'warning' | 'critical';
  recommendation: string;
}

export interface LogisticsSnapshot {
  rmConsumedKg: number;
  rmPalletsUsed: number;
  fgCartonsRoti: number;
  fgCartonsBakpao: number;
  fgPalletsRoti: number;
  fgPalletsBakpao: number;
  rotiBeltSpeedMps: number;
  bakpaoBeltSpeedMps: number;
  rmTrucksReceived: number;
  fgTrucksDispatched: number;
  rmTruckPhase: string;
  fgTruckPhase: string;
}

export interface SimSnapshot {
  simTimeSec: number;
  scenario: SimScenario;
  running: boolean;
  stations: Record<string, StationRuntime>;
  pieces: Piece[];
  finishedPieces: Piece[]; // recent FG pieces kept for tracing
  kpi: KpiSnapshot;
  yamazumi: YamazumiEntry[];
  haccpLive: Record<
    HaccpId,
    {
      value: number;
      unit: string;
      status: HaccpStatus;
      history: { timeMin: number; value: number }[];
      note?: string;
    }
  >;
  andonActive: boolean;
  andonMessage: string;
  lastUpdatedAt: number;
  utilities?: UtilityTelemetry;
  financials?: FinancialSnapshot;
  historySeries?: SimHistoryPoint[];
  bottleneckAdvice?: BottleneckAdvice[];
  logistics?: LogisticsSnapshot;
  /** Timestamp (simTimeSec) of latest metal detector reject per station for 3D pusher arm animation */
  lastRejectPulseSec?: Record<string, number>;
}

export interface RouteSegmentDef {
  id: string;
  line: 'roti' | 'bakpao' | 'filling';
  fromStationId: string;
  toStationId: string;
  waypoints: Vec3[];
  conveyorWidth: number;
  height: number;
  kind: 'belt' | 'transfer_cart' | 'pass_box' | 'gravity_roller' | 'overhead_bowl';
}

export interface WorkerDef {
  id: string;
  name: string;
  role: string;
  zone: StationZone | 'filling';
  stationIds: string[];
  position: Vec3;
  rotationY: number;
  apd: string[];
  uniformColor: string;
  hairnetColor: string;
  bootColor: string;
  hasMask: boolean;
  hasGloves: boolean;
  /** Optional flag for 5S violation demo */
  missingHairnet?: boolean;
}

export interface RouteConfig {
  rotiStationOrder: string[];
  bakpaoStationOrder: string[];
  fillingStationOrder: string[];
  segments: RouteSegmentDef[];
  workers: WorkerDef[];
}

export interface HaccpPoint {
  id: HaccpId;
  kind: 'CCP' | 'OPRP';
  stage: string;
  stationIds: string[];
  hazardType: 'Biologi' | 'Fisik' | 'Kimia';
  hazardDescription: string;
  criticalLimit: string;
  monitoring: string;
  monitoringFrequency: string;
  pic: string;
  correctiveAction: string;
  verification: string;
  records: string;
  unit: string;
  nominalValue: number;
  limitMin?: number;
  limitMax?: number;
  warningMarginPct: number;
  badgePosition: Vec3;
  disclaimer: string;
}

export type FloorTapeColor =
  | 'yellow'
  | 'white'
  | 'blue'
  | 'green'
  | 'red'
  | 'hazard'
  | 'evacuation';

export interface FloorTapeDef {
  id: string;
  color: FloorTapeColor;
  label?: string;
  kind:
    | 'line'
    | 'rect_outline'
    | 'footprint_marker'
    | 'kanban_slot'
    | 'pedestrian_lane'
    | 'crosswalk'
    | 'evac_path';
  x: number;
  z: number;
  width: number;
  depth: number;
  rotationY?: number;
  strokeWidth?: number;
  arrowDir?: '+x' | '-x' | '+z' | '-z';
}

export interface ShadowBoardDef {
  id: string;
  label: string;
  zone: StationZone | 'filling';
  colorCode: ToolColorCode;
  position: Vec3;
  rotationY: number;
  tools: string[];
}

export interface RedTagAreaDef {
  id: string;
  label: string;
  zone: StationZone;
  position: Vec3;
  size: Vec2;
  items: { tagCode: string; item: string; reason: string; date: string; pic: string }[];
}

export interface LocationLabelDef {
  id: string;
  code: string;
  area: string;
  position: Vec3;
  rotationY?: number;
}

export interface CleaningStationDef {
  id: string;
  label: string;
  zone: StationZone | 'filling';
  colorCode: ToolColorCode;
  position: Vec3;
  rotationY: number;
  equipment: string[];
}

export interface VisualBoardDef {
  id: string;
  title: string;
  subtitle: string;
  kind: 'sop' | 'opl' | 'audit' | 'tier_meeting' | 'cleaning_schedule' | 'pm';
  zone: ZoneId;
  position: Vec3;
  rotationY: number;
}

export interface FiveSAuditCriterion {
  id: string;
  pillar: 'Seiri' | 'Seiton' | 'Seiso' | 'Seiketsu' | 'Shitsuke';
  text: string;
}

export interface FiveSAuditArea {
  id: string;
  name: string;
  zone: ZoneId;
  cameraPreset: CameraPresetId;
  cameraPosition: Vec3;
  cameraTarget: Vec3;
  criteria: FiveSAuditCriterion[];
}

export interface FiveSViolationSeed {
  id: string;
  title: string;
  pillar: 'Seiri' | 'Seiton' | 'Seiso' | 'Seiketsu' | 'GMP';
  zone: ZoneId;
  position: Vec3;
  severity: 'minor' | 'major' | 'critical';
  standardRef: string;
  explanation: string;
  visualType:
    | 'tool_out_of_board'
    | 'pallet_outside_tape'
    | 'airlock_door_open'
    | 'worker_no_hairnet'
    | 'ilt_over_product'
    | 'unlabeled_container'
    | 'blocked_apar'
    | 'spill_on_floor';
}

export interface FiveSConfig {
  floorTape: FloorTapeDef[];
  shadowBoards: ShadowBoardDef[];
  redTagAreas: RedTagAreaDef[];
  locationLabels: LocationLabelDef[];
  cleaningStations: CleaningStationDef[];
  sopBoards: VisualBoardDef[];
  auditBoards: VisualBoardDef[];
  auditAreas: FiveSAuditArea[];
  violationSeeds: FiveSViolationSeed[];
}

export interface DrainDef {
  id: string;
  position: Vec3;
  length: number;
  width: number;
  rotationY?: number;
  area: string;
}

export interface IltDef {
  id: string;
  code: string;
  position: Vec3;
  rotationY: number;
  area: string;
}

export interface BaitStationDef {
  id: string;
  code: string;
  position: Vec3;
  perimeter: 'outer' | 'inner';
  nonToxic: boolean;
}

export interface HygieneFixtureDef {
  id: string;
  kind: 'sink' | 'bootwash' | 'air_shower' | 'mirror_apd' | 'turnstile' | 'hand_dryer' | 'eyewash';
  label: string;
  position: Vec3;
  rotationY: number;
  zone: ZoneId;
}

export interface SafetyItemDef {
  id: string;
  code: string;
  kind: 'apar' | 'hydrant' | 'p3k' | 'emergency_door' | 'estop_panel' | 'exit_sign';
  position: Vec3;
  rotationY: number;
  area: string;
}

export interface UtilityPipeDef {
  id: string;
  utility: UtilityType;
  label: string;
  radius: number;
  points: Vec3[];
}

export interface AirlockDef {
  id: string;
  name: string;
  targetZone: 'grey' | 'white' | 'filling';
  bounds: BoxBounds2D;
  entryPos: Vec3;
  exitPos: Vec3;
  hasAirShower: boolean;
  hasBootWash: boolean;
  hasInterlock: boolean;
}

export interface FlowPathDef {
  id: string;
  type: FlowType;
  label: string;
  color: string;
  points: Vec3[];
  subType?: 'raw_rm' | 'filling_rm' | 'cooked_roti' | 'cooked_bakpao' | 'grey_staff' | 'white_staff' | 'filling_staff' | 'waste_inner' | 'waste_outer';
}

export interface AirPressureArrowDef {
  id: string;
  fromZone: string;
  toZone: string;
  fromPa: number;
  toPa: number;
  position: Vec3;
  direction: Vec3;
}

export interface UtilityEquipmentDef {
  id: string;
  code: string;
  name: string;
  kind:
    | 'boiler'
    | 'compressor'
    | 'chiller'
    | 'wtp'
    | 'genset'
    | 'electrical_panel'
    | 'ahu'
    | 'tps_bin'
    | 'panel'
    | 'transformer'
    | 'water_tank_raw'
    | 'water_tank_ro'
    | 'water_tank_fire'
    | 'fire_pump'
    | 'fuel_tank';
  bay?: 'boiler' | 'air_chiller' | 'water_fire' | 'electrical' | 'hvac';
  subtitle?: string;
  position: Vec3;
  size: Vec3;
  color?: string;
  label?: string;
}

export interface ElectricalPanelDef {
  id: string;
  code: string;
  name: string;
  kind: 'lvmdp' | 'sdp' | 'lcp';
  position: Vec3;
  rotationY?: number;
  zone: ZoneId;
  ratingAmp: string;
}

export interface CableTrayDef {
  id: string;
  label: string;
  width: number;
  points: Vec3[];
}

export interface FirePipeDef {
  id: string;
  label: string;
  radius: number;
  points: Vec3[];
}

export interface HvacDuctDef {
  id: string;
  label: string;
  kind: 'supply' | 'return' | 'exhaust';
  width: number;
  height: number;
  points: Vec3[];
}

export interface HvacDiffuserDef {
  id: string;
  kind: 'hepa' | 'supply' | 'exhaust_hood';
  position: Vec3;
  size: [number, number];
  zone: ZoneId;
}

export interface RoomClimateTarget {
  id: string;
  zone: ZoneId;
  roomName: string;
  tempMinC: number;
  tempMaxC: number;
  rhMinPct: number;
  rhMaxPct: number;
  pressurePa: number;
  ahuCode: string;
  filterClass: string;
}

export interface StorageRackDef {
  id: string;
  code: string;
  kind: 'dry_rm' | 'cold_rm' | 'packaging' | 'fg_ambient' | 'fg_freezer' | 'quarantine';
  position: Vec3;
  size: Vec3;
  levels: number;
  bays: number;
  rotationY?: number;
  palletFillRatio: number;
  tempLabel?: string;
}

export interface CrossoverBridgeDef {
  id: string;
  label: string;
  position: Vec3;       // center on floor [x, 0, z] straddling the conveyor
  rotationY?: number;   // 0 = stairs run North-South (spanning a conveyor running along X); Math.PI/2 = East-West
  spanLength: number;   // total footprint length along stair direction (landing-to-landing, e.g. 2.5m)
  deckWidth: number;    // walking width (e.g. 0.78m)
  deckLength: number;   // top flat bridge length clearing conveyor width (e.g. 0.95m)
  clearanceHeight: number; // underside clearance above floor (e.g. 1.38m, clears conveyor Y=0.9m + products)
  zone: ZoneId;
}

export interface FacilityConfig {
  drains: DrainDef[];
  ilts: IltDef[];
  baitStations: BaitStationDef[];
  sinks: HygieneFixtureDef[];
  eyewashes: HygieneFixtureDef[];
  fireExtinguishers: SafetyItemDef[];
  hydrants: SafetyItemDef[];
  emergencyDoors: SafetyItemDef[];
  firstAidKits: SafetyItemDef[];
  utilityPipes: UtilityPipeDef[];
  airlocks: AirlockDef[];
  flowPaths: FlowPathDef[];
  airPressureArrows: AirPressureArrowDef[];
  equipmentUnits: UtilityEquipmentDef[];
  storageRacks: StorageRackDef[];
  electricalPanels: ElectricalPanelDef[];
  cableTrays: CableTrayDef[];
  firePipes: FirePipeDef[];
  hvacDucts: HvacDuctDef[];
  hvacDiffusers: HvacDiffuserDef[];
  roomClimateTargets: RoomClimateTarget[];
  crossoverBridges?: CrossoverBridgeDef[];
}

export interface CameraPreset {
  id: CameraPresetId;
  label: string;
  shortLabel: string;
  description: string;
  position: Vec3;
  target: Vec3;
}

export interface TourStop {
  id: string;
  index: number;
  title: string;
  zone: ZoneId;
  stationId?: string;
  narration: string;
  gmpHaccpNote: string;
  cameraPosition: Vec3;
  cameraTarget: Vec3;
}

export interface LayerVisibility {
  zones: boolean;
  materialFlow: boolean;
  cookedFlow: boolean;
  personnelFlow: boolean;
  wasteFlow: boolean;
  airPressure: boolean;
  pestControl: boolean;
  utilities: boolean;
  hvacDucts: boolean;
  electricalTray: boolean;
  firePiping: boolean;
  colorCode: boolean;
  floorTape: boolean;
  fiveS: boolean;
  haccpBadges: boolean;
  labels: boolean;
  workers: boolean;
  products: boolean;
}

export interface GmpConflict {
  id: string;
  severity: 'warning' | 'critical';
  pathA: string;
  pathB: string;
  typeA: FlowType;
  typeB: FlowType;
  point: Vec2;
  message: string;
}

export interface GmpCheckResult {
  checkedAt: number;
  passed: boolean;
  summary: string;
  conflicts: GmpConflict[];
  checksRun: number;
}
