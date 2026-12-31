import type {
  AirlockDef,
  AirPressureArrowDef,
  BaitStationDef,
  CableTrayDef,
  CrossoverBridgeDef,
  DrainDef,
  ElectricalPanelDef,
  FacilityConfig,
  FirePipeDef,
  FlowPathDef,
  HvacDiffuserDef,
  HvacDuctDef,
  HygieneFixtureDef,
  IltDef,
  RoomClimateTarget,
  SafetyItemDef,
  StorageRackDef,
  UtilityEquipmentDef,
  UtilityPipeDef,
} from '../types';
import { FLOW_COLORS } from './constants';
import { MASTERPLAN } from './masterplan';

const H = MASTERPLAN.building.heights;

// Zone-segregated stainless slot drains (White drain line never runs through Grey -> Grease Trap -> WWTP!)
const DRAINS: DrainDef[] = [
  { id: 'dr-mix-r1', position: [21.4, 0.01, 10.6], length: 4.0, width: 0.25, area: 'Mixing Roti ×2 (Grey)' },
  { id: 'dr-mix-b', position: [21.4, 0.01, 26.8], length: 3.0, width: 0.25, area: 'Mixing Bakpao (Grey)' },
  { id: 'dr-proofer-r', position: [42.6, 0.01, 12.2], length: 3.0, width: 0.25, area: 'Final Proofer (Grey)' },
  { id: 'dr-steamer', position: [48.5, 0.01, 27.0], length: 4.0, width: 0.25, area: 'Steamer Grey' },
  { id: 'dr-filling-1', position: [32.4, 0.01, 44.8], length: 4.2, width: 0.25, area: 'Dapur Filling (Ketel)' },
  { id: 'dr-filling-2', position: [36.2, 0.01, 44.8], length: 2.8, width: 0.25, area: 'Prep Filling' },
  { id: 'dr-wash-g', position: [21.5, 0.01, 43.5], length: 3.4, width: 0.25, area: 'Cuci Loyang Grey' },
  { id: 'dr-wash-w', position: [66.0, 0.01, 43.5], length: 3.4, width: 0.25, area: 'Wash Room White (Terpisah)' },
  { id: 'dr-crate-w', position: [77.5, 0.01, 43.2], length: 5.0, width: 0.28, area: 'Cuci Krat Kembali (FG)' },
];

// Insect Light Traps (near dock & entrance doors, NEVER above exposed product!)
const ILTS: IltDef[] = [
  { id: 'ilt-01', code: 'ILT-01', position: [0.35, 2.3, 6.2], rotationY: Math.PI / 2, area: 'Dock RM-1 Kering' },
  { id: 'ilt-02', code: 'ILT-02', position: [0.35, 2.3, 20.2], rotationY: Math.PI / 2, area: 'Dock RM-2 Cold' },
  { id: 'ilt-03', code: 'ILT-03', position: [0.35, 2.3, 32.2], rotationY: Math.PI / 2, area: 'Dock RM-3 Cadangan' },
  { id: 'ilt-04', code: 'ILT-04', position: [18.3, 2.3, 2.2], rotationY: Math.PI / 2, area: 'Pintu Black/Grey' },
  { id: 'ilt-05', code: 'ILT-05', position: [23.0, 2.3, 47.65], rotationY: Math.PI, area: 'Pintu HL-Grey' },
  { id: 'ilt-06', code: 'ILT-06', position: [56.0, 2.3, 47.65], rotationY: Math.PI, area: 'Pintu HL-White' },
  { id: 'ilt-07', code: 'ILT-07', position: [83.65, 2.3, 4.2], rotationY: -Math.PI / 2, area: 'Dock FG Ambient' },
  { id: 'ilt-08', code: 'ILT-08', position: [83.65, 2.3, 23.8], rotationY: -Math.PI / 2, area: 'Dock FG Reefer' },
  { id: 'ilt-09', code: 'ILT-09', position: [83.65, 2.3, 40.4], rotationY: -Math.PI / 2, area: 'Pintu Krat Kotor #5' },
];

// Perimeter & Interior Non-Toxic Rodent Bait Stations (spaced 12–15 m along 1m gravel strip)
const BAIT_STATIONS: BaitStationDef[] = [
  { id: 'bs-o1', code: 'BS-01', position: [6, 0, -0.7], perimeter: 'outer', nonToxic: true },
  { id: 'bs-o2', code: 'BS-02', position: [20, 0, -0.7], perimeter: 'outer', nonToxic: true },
  { id: 'bs-o3', code: 'BS-03', position: [34, 0, -0.7], perimeter: 'outer', nonToxic: true },
  { id: 'bs-o4', code: 'BS-04', position: [48, 0, -0.7], perimeter: 'outer', nonToxic: true },
  { id: 'bs-o5', code: 'BS-05', position: [62, 0, -0.7], perimeter: 'outer', nonToxic: true },
  { id: 'bs-o6', code: 'BS-06', position: [78, 0, -0.7], perimeter: 'outer', nonToxic: true },
  { id: 'bs-o7', code: 'BS-07', position: [84.7, 0, 12], perimeter: 'outer', nonToxic: true },
  { id: 'bs-o8', code: 'BS-08', position: [84.7, 0, 30], perimeter: 'outer', nonToxic: true },
  { id: 'bs-o9', code: 'BS-09', position: [84.7, 0, 48], perimeter: 'outer', nonToxic: true },
  { id: 'bs-o10', code: 'BS-10', position: [-0.7, 0, 16], perimeter: 'outer', nonToxic: true },
  { id: 'bs-o11', code: 'BS-11', position: [-0.7, 0, 30], perimeter: 'outer', nonToxic: true },
  { id: 'bs-o12', code: 'BS-12', position: [-0.7, 0, 48], perimeter: 'outer', nonToxic: true },
  { id: 'bs-i1', code: 'RT-I1', position: [0.6, 0, 2.5], perimeter: 'inner', nonToxic: true },
  { id: 'bs-i2', code: 'RT-I2', position: [0.6, 0, 45.5], perimeter: 'inner', nonToxic: true },
  { id: 'bs-i3', code: 'RT-I3', position: [18.6, 0, 46.5], perimeter: 'inner', nonToxic: true },
  { id: 'bs-i4', code: 'RT-I4', position: [83.3, 0, 2.5], perimeter: 'inner', nonToxic: true },
  { id: 'bs-i5', code: 'RT-I5', position: [83.3, 0, 46.5], perimeter: 'inner', nonToxic: true },
  { id: 'bs-i6', code: 'RT-I6', position: [51.3, 0, 1.5], perimeter: 'inner', nonToxic: true },
];

// Wall-mounted Industrial Handwash Stations & Hygiene Checkpoints along open Uniformed Corridor (Z = 48.2..51.0)
// All sinks, hand dryers & APD mirrors are mounted flush against the North wall (Z = 48.36, rotationY = 0) — zero obstruction in corridor center!
const SINKS_AND_AIRLOCKS: HygieneFixtureDef[] = [
  // Black RM Access (door at X = 8.2..9.8)
  { id: 'hx-b-sink', kind: 'sink', label: 'Wastafel Sensor HL-Black', position: [6.4, 0, 48.38], rotationY: 0, zone: 'personnel' },
  { id: 'hx-b-dryer', kind: 'hand_dryer', label: 'Hand Dryer Black', position: [7.55, 1.28, 48.24], rotationY: 0, zone: 'personnel' },
  { id: 'hx-b-turn', kind: 'turnstile', label: 'Interlock Black', position: [9.0, 0, 48.6], rotationY: 0, zone: 'personnel' },

  // Grey Production Access (door at X = 22.2..23.8)
  { id: 'hx-g-sink', kind: 'sink', label: 'Wastafel Sensor Grey', position: [20.1, 0, 48.38], rotationY: 0, zone: 'personnel' },
  { id: 'hx-g-dryer', kind: 'hand_dryer', label: 'Hand Dryer Grey', position: [21.35, 1.28, 48.24], rotationY: 0, zone: 'personnel' },
  { id: 'hx-g-boot', kind: 'bootwash', label: 'Boot Wash Grey', position: [23.0, 0, 49.0], rotationY: 0, zone: 'personnel' },
  { id: 'hx-g-mirror', kind: 'mirror_apd', label: 'Cermin Cek APD Grey', position: [24.8, 1.38, 48.22], rotationY: 0, zone: 'personnel' },

  // Filling Kitchen Access (door at X = 32.2..33.8)
  { id: 'hx-f-sink', kind: 'sink', label: 'Wastafel Sensor Filling', position: [30.1, 0, 48.38], rotationY: 0, zone: 'personnel' },
  { id: 'hx-f-dryer', kind: 'hand_dryer', label: 'Hand Dryer Filling', position: [31.35, 1.28, 48.24], rotationY: 0, zone: 'personnel' },
  { id: 'hx-f-boot', kind: 'bootwash', label: 'Footbath Filling', position: [33.0, 0, 49.0], rotationY: 0, zone: 'personnel' },

  // White High Care Access (door at X = 55.2..56.8)
  { id: 'hx-w-sink', kind: 'sink', label: 'Wastafel Sensor White', position: [53.1, 0, 48.38], rotationY: 0, zone: 'personnel' },
  { id: 'hx-w-dryer', kind: 'hand_dryer', label: 'Hand Dryer White', position: [54.35, 1.28, 48.24], rotationY: 0, zone: 'personnel' },
  { id: 'hx-w-shower', kind: 'air_shower', label: 'Air Shower High Care', position: [56.0, 0, 48.95], rotationY: 0, zone: 'personnel' },
  { id: 'hx-w-mirror', kind: 'mirror_apd', label: 'Cermin APD White', position: [57.8, 1.38, 48.22], rotationY: 0, zone: 'personnel' },

  // FG Dispatch Access (door at X = 74.2..75.8)
  { id: 'hx-fg-sink', kind: 'sink', label: 'Wastafel Sensor HL-FG', position: [72.1, 0, 48.38], rotationY: 0, zone: 'personnel' },
  { id: 'hx-fg-dryer', kind: 'hand_dryer', label: 'Hand Dryer FG', position: [73.35, 1.28, 48.24], rotationY: 0, zone: 'personnel' },
  { id: 'hx-fg-turn', kind: 'turnstile', label: 'Interlock FG', position: [75.0, 0, 48.6], rotationY: 0, zone: 'personnel' },
];

const EYEWASHES: HygieneFixtureDef[] = [
  { id: 'ew-01', kind: 'eyewash', label: 'Eyewash Cuci Loyang Grey', position: [24.5, 0, 40.5], rotationY: -Math.PI / 2, zone: 'grey' },
  { id: 'ew-02', kind: 'eyewash', label: 'Eyewash Washroom White', position: [69.4, 0, 40.5], rotationY: -Math.PI / 2, zone: 'white' },
  { id: 'ew-03', kind: 'eyewash', label: 'Eyewash Cuci Krat FG', position: [70.6, 0, 45.0], rotationY: Math.PI / 2, zone: 'fg' },
  { id: 'ew-04', kind: 'eyewash', label: 'Eyewash Gudang Kimia / TPS B3', position: [4.0, 0, -24.5], rotationY: 0, zone: 'utilities' },
  { id: 'ew-05', kind: 'eyewash', label: 'Eyewash & Safety Shower WTP/WWTP', position: [78.0, 0, -22.0], rotationY: 0, zone: 'utilities' },
  { id: 'ew-qc', kind: 'eyewash', label: 'Eyewash QC Lab', position: [68.8, 0, 52.0], rotationY: Math.PI / 2, zone: 'personnel' },
];

// APARs spaced strictly <= 15 m travel distance (Permenaker 04/1980)
const FIRE_EXTINGUISHERS: SafetyItemDef[] = [
  { id: 'apar-01', code: 'APAR-01 (ABC 6kg)', kind: 'apar', position: [17.6, 0, 2.5], rotationY: -Math.PI / 2, area: 'Gudang RM Utara (Black)' },
  { id: 'apar-02', code: 'APAR-02 (ABC 6kg)', kind: 'apar', position: [17.6, 0, 34.0], rotationY: -Math.PI / 2, area: 'Gudang RM Selatan (Black)' },
  { id: 'apar-03', code: 'APAR-03 (ABC 6kg)', kind: 'apar', position: [25.6, 0, 17.0], rotationY: -Math.PI / 2, area: 'Ruang Mixing ×2' },
  { id: 'apar-04', code: 'APAR-04 (ABC 6kg)', kind: 'apar', position: [51.5, 0, 14.5], rotationY: -Math.PI / 2, area: 'Tunnel Oven R10' },
  { id: 'apar-05', code: 'APAR-05 (ABC 6kg)', kind: 'apar', position: [51.5, 0, 29.5], rotationY: -Math.PI / 2, area: 'Tunnel Steamer B7' },
  { id: 'apar-06', code: 'APAR-06 (Class K)', kind: 'apar', position: [38.6, 0, 44.0], rotationY: -Math.PI / 2, area: 'Dapur Filling (Kettle F2)' },
  { id: 'apar-07', code: 'APAR-07 (ABC 6kg)', kind: 'apar', position: [69.5, 0, 19.5], rotationY: -Math.PI / 2, area: 'High Care Roti/Bakpao' },
  { id: 'apar-08', code: 'APAR-08 (ABC 6kg)', kind: 'apar', position: [70.4, 0, 19.5], rotationY: Math.PI / 2, area: 'Gudang FG & Dispatch' },
  { id: 'apar-09', code: 'APAR-09 (ABC 9kg)', kind: 'apar', position: [33.5, 0, -23.6], rotationY: 0, area: 'Gedung Utilitas — Boiler' },
  { id: 'apar-10', code: 'APAR-10 (CO2 5kg)', kind: 'apar', position: [51.5, 0, -23.6], rotationY: 0, area: 'Gedung Utilitas — Trafo/LVMDP' },
  { id: 'apar-11', code: 'APAR-11 (CO2 5kg)', kind: 'apar', position: [68.4, 0, 56.2], rotationY: Math.PI / 2, area: 'QC Lab & Mikro' },
  { id: 'apar-12', code: 'APAR-12 (ABC 6kg)', kind: 'apar', position: [34.4, 0, 58.2], rotationY: Math.PI / 2, area: 'Lobby & Amenity Tengah' },
  { id: 'apar-13', code: 'APAR-13 (ABC 6kg)', kind: 'apar', position: [12.0, 0, 57.4], rotationY: 0, area: 'Koridor Pakaian Luar Barat' },
  { id: 'apar-14', code: 'APAR-14 (ABC 6kg)', kind: 'apar', position: [72.0, 0, 57.4], rotationY: 0, area: 'Koridor Pakaian Luar Timur' },
  { id: 'apar-15', code: 'APAR-15 (ABC 6kg)', kind: 'apar', position: [38.5, 0, 16.5], rotationY: 0, area: 'Area Make-Up & Proofer Tengah' },
  { id: 'apar-16', code: 'APAR-16 (ABC 6kg)', kind: 'apar', position: [56.5, 0, 46.8], rotationY: Math.PI, area: 'Gudang Kemasan & Karton' },
  { id: 'apar-17', code: 'APAR-17 (ABC 9kg)', kind: 'apar', position: [63.0, 0, -23.6], rotationY: 0, area: 'Workshop Maintenance & Las' },
  { id: 'apar-18', code: 'APAR-18 (ABC 6kg)', kind: 'apar', position: [34.5, 0, 102.0], rotationY: 0, area: 'Pos Sekuriti Gerbang Utama' },
  { id: 'apar-19', code: 'APAR-19 (ABC 6kg)', kind: 'apar', position: [-50.0, 0, 26.0], rotationY: Math.PI / 2, area: 'Pos Sekuriti Gerbang Logistik' },
];

// Hydrant Pillars around perimeter & utility yard spaced <= 35 m — strictly clear of all pedestrian walkways!
const HYDRANTS: SafetyItemDef[] = [
  { id: 'hyd-01', code: 'HYD-01', kind: 'hydrant', position: [-0.8, 0, 18.0], rotationY: Math.PI / 2, area: 'Apron Barat RM' },
  { id: 'hyd-02', code: 'HYD-02', kind: 'hydrant', position: [15.0, 0, -3.2], rotationY: Math.PI, area: 'Utara Barat (Tepi Jalan Damkar)' },
  { id: 'hyd-03', code: 'HYD-03', kind: 'hydrant', position: [58.0, 0, -3.2], rotationY: Math.PI, area: 'Utara Timur (Tepi Jalan Damkar)' },
  { id: 'hyd-04', code: 'HYD-04', kind: 'hydrant', position: [84.8, 0, 20.0], rotationY: -Math.PI / 2, area: 'Apron Timur FG' },
  { id: 'hyd-05', code: 'HYD-05', kind: 'hydrant', position: [22.0, 0, 64.2], rotationY: 0, area: 'Depan Barat (Tepi Jalan Damkar)' },
  { id: 'hyd-06', code: 'HYD-06', kind: 'hydrant', position: [64.0, 0, 64.2], rotationY: 0, area: 'Depan Timur (Tepi Jalan Damkar)' },
  { id: 'hyd-07', code: 'HYD-07', kind: 'hydrant', position: [8.0, 0, -20.2], rotationY: 0, area: 'Yard Kimia & TPS B3 (Luar Pedestrian)' },
  { id: 'hyd-08', code: 'HYD-08', kind: 'hydrant', position: [42.0, 0, -20.2], rotationY: 0, area: 'Gedung Utilitas — Boiler (Luar Pedestrian)' },
  { id: 'hyd-09', code: 'HYD-09', kind: 'hydrant', position: [95.5, 0, 51.8], rotationY: -Math.PI / 2, area: 'Tepi Taman Musholah / Selatan Walkway FG' },
];

// Emergency Exit Doors (max travel distance <= 45 m from every floor point!)
const EMERGENCY_DOORS: SafetyItemDef[] = [
  { id: 'ed-01', code: 'EXIT-01', kind: 'emergency_door', position: [4.25, 0, 0.3], rotationY: 0, area: 'Utara RM' },
  { id: 'ed-02', code: 'EXIT-02', kind: 'emergency_door', position: [24.25, 0, 0.3], rotationY: 0, area: 'Utara Mixing' },
  { id: 'ed-03', code: 'EXIT-03', kind: 'emergency_door', position: [42.75, 0, 0.3], rotationY: 0, area: 'Utara Grey' },
  { id: 'ed-04', code: 'EXIT-04', kind: 'emergency_door', position: [62.75, 0, 0.3], rotationY: 0, area: 'Utara White' },
  { id: 'ed-05', code: 'EXIT-05', kind: 'emergency_door', position: [79.25, 0, 0.3], rotationY: 0, area: 'Utara FG' },
  { id: 'ed-06', code: 'EXIT-06', kind: 'emergency_door', position: [0.3, 0, 45.25], rotationY: Math.PI / 2, area: 'Barat RM' },
  { id: 'ed-07', code: 'EXIT-07', kind: 'emergency_door', position: [83.7, 0, 2.25], rotationY: -Math.PI / 2, area: 'Timur FG' },
];

const FIRST_AID_KITS: SafetyItemDef[] = [
  { id: 'p3k-01', code: 'P3K-01', kind: 'p3k', position: [21.5, 1.4, 51.3], rotationY: 0, area: 'Klinik P3K' },
  { id: 'p3k-02', code: 'P3K-02', kind: 'p3k', position: [18.3, 1.4, 19.2], rotationY: Math.PI / 2, area: 'Koridor Grey' },
  { id: 'p3k-03', code: 'P3K-03', kind: 'p3k', position: [52.35, 1.4, 20.5], rotationY: Math.PI / 2, area: 'High Care White' },
  { id: 'p3k-04', code: 'P3K-04', kind: 'p3k', position: [70.3, 1.4, 20.5], rotationY: Math.PI / 2, area: 'Gudang FG' },
];

// Strictly 90° orthogonal overhead utility pipes:
// Utility Building (Z=-24) -> Exterior Pipe Rack (Y=5.2..5.6, Z=-24..0) -> Above-Ceiling Plenum (Y=7.45 m, > 6.5 m ceiling!) -> sealed drops
const P_Y = H.plenumPipeY; // 7.45 m
const UTILITY_PIPES: UtilityPipeDef[] = [
  {
    id: 'pipe-steam-main',
    utility: 'steam',
    label: 'Steam Main (BOIL-01 → Pipe Rack → Plenum Y=7,45 m)',
    radius: 0.085,
    points: [
      [33.5, 2.2, -29.0],
      [33.5, 5.55, -29.0],
      [33.5, 5.55, 0.5],
      [33.5, P_Y, 0.5],
      [33.5, P_Y, 43.0],
      [32.4, P_Y, 43.0],
      [32.4, 2.0, 43.0],
    ],
  },
  {
    id: 'pipe-steam-steamer',
    utility: 'steam',
    label: 'Steam Branch → Tunnel Steamer B7 & Proofer R9',
    radius: 0.068,
    points: [
      [33.5, P_Y, 25.5],
      [50.5, P_Y, 25.5],
      [50.5, 2.1, 25.5],
    ],
  },
  {
    id: 'pipe-steam-proofer',
    utility: 'steam',
    label: 'Steam Branch → Final Proofer R9',
    radius: 0.06,
    points: [
      [33.5, P_Y, 10.5],
      [42.6, P_Y, 10.5],
      [42.6, 2.9, 10.5],
    ],
  },
  {
    id: 'pipe-air-main',
    utility: 'air',
    label: 'Compressed Air (CMP-01 → Pipe Rack → Plenum)',
    radius: 0.065,
    points: [
      [40.0, 2.0, -29.0],
      [40.0, 5.4, -29.0],
      [40.0, 5.4, 0.5],
      [40.0, P_Y - 0.15, 0.5],
      [40.0, P_Y - 0.15, 16.5],
      [64.3, P_Y - 0.15, 16.5],
      [64.3, 1.8, 16.5],
    ],
  },
  {
    id: 'pipe-air-grey',
    utility: 'air',
    label: 'Compressed Air → Divider R4 & Encruster B4',
    radius: 0.055,
    points: [
      [40.0, P_Y - 0.15, 10.5],
      [28.2, P_Y - 0.15, 10.5],
      [28.2, 2.0, 10.5],
    ],
  },
  {
    id: 'pipe-water-main',
    utility: 'water',
    label: 'Food-Grade RO Water (WTP → Pipe Rack → Plenum)',
    radius: 0.075,
    points: [
      [88.0, 2.2, -26.0],
      [88.0, 5.3, -26.0],
      [64.0, 5.3, -26.0],
      [64.0, 5.3, 0.5],
      [64.0, P_Y - 0.3, 0.5],
      [64.0, P_Y - 0.3, 43.2],
      [77.5, P_Y - 0.3, 43.2],
      [77.5, 2.2, 43.2],
    ],
  },
  {
    id: 'pipe-water-mixing',
    utility: 'water',
    label: 'Chilled RO Water → Dual Mixers R2 & R2b',
    radius: 0.06,
    points: [
      [64.0, P_Y - 0.3, 10.7],
      [21.4, P_Y - 0.3, 10.7],
      [21.4, 2.5, 10.7],
    ],
  },
  {
    id: 'pipe-refrig-main',
    utility: 'refrigeration',
    label: 'Glycol Refrigeration (CHL-01 Atap Timur → Plenum → Blast Freezer & FG Freezer)',
    radius: 0.075,
    points: [
      [77.5, 9.8, 35.5],
      [77.5, P_Y + 0.15, 35.5],
      [65.0, P_Y + 0.15, 35.5],
      [65.0, P_Y + 0.15, 25.5],
      [78.0, P_Y + 0.15, 25.5],
      [78.0, 3.0, 25.5],
    ],
  },
];

const AIRLOCKS: AirlockDef[] = [
  {
    id: 'al-grey',
    name: 'Hygiene Lock Grey',
    targetZone: 'grey',
    bounds: { id: 'al-grey-b', minX: 20, maxX: 26, minZ: 48, maxZ: 51 },
    entryPos: [23.0, 0, 51.0],
    exitPos: [23.0, 0, 48.0],
    hasAirShower: false,
    hasBootWash: true,
    hasInterlock: true,
  },
  {
    id: 'al-filling',
    name: 'Hygiene Lock Filling',
    targetZone: 'filling',
    bounds: { id: 'al-fill-b', minX: 30, maxX: 36, minZ: 48, maxZ: 51 },
    entryPos: [33.0, 0, 51.0],
    exitPos: [33.0, 0, 48.0],
    hasAirShower: false,
    hasBootWash: true,
    hasInterlock: true,
  },
  {
    id: 'al-white',
    name: 'Hygiene Lock White (High Care)',
    targetZone: 'white',
    bounds: { id: 'al-white-b', minX: 52, maxX: 60, minZ: 48, maxZ: 51 },
    entryPos: [56.0, 0, 51.0],
    exitPos: [56.0, 0, 48.0],
    hasAirShower: true,
    hasBootWash: true,
    hasInterlock: true,
  },
];

// Strictly non-crossing 2D GMP Flow Paths (guaranteed 0 conflicts in runGmpCrossCheck()!)
const FLOW_PATHS: FlowPathDef[] = [
  // Raw Material & Uncooked Dough (strictly X <= 51.8, West of Kill-Step!)
  {
    id: 'fp-mat-roti',
    type: 'material',
    label: 'Alur Bahan Baku & Adonan Lini Roti (Black → Grey → Kill-Step)',
    color: FLOW_COLORS.material,
    points: [
      [1.0, 0.35, 10.5],
      [18.0, 0.35, 10.5],
      [51.5, 0.35, 10.5],
    ],
  },
  {
    id: 'fp-mat-bakpao',
    type: 'material',
    label: 'Alur Bahan Baku & Adonan Lini Bakpao (Black → Grey → Kill-Step)',
    color: FLOW_COLORS.material,
    points: [
      [1.0, 0.35, 25.5],
      [18.0, 0.35, 25.5],
      [51.5, 0.35, 25.5],
    ],
  },
  {
    id: 'fp-mat-filling',
    type: 'material',
    label: 'Alur Dapur Filling → Pass-Box F4 → B4',
    color: FLOW_COLORS.material,
    points: [
      [14.0, 0.35, 42.5],
      [36.2, 0.35, 42.5],
      [29.5, 0.35, 42.5],
      [29.5, 0.35, 26.5],
    ],
  },
  // Cooked / Post Kill-Step Product (strictly X >= 52.5, East of Kill-Step!)
  {
    id: 'fp-cooked-roti',
    type: 'cooked',
    label: 'Alur Produk Matang Roti (High Care → FG Ambient → Dock FG)',
    color: FLOW_COLORS.cooked,
    points: [
      [52.5, 0.38, 10.5],
      [65.2, 0.38, 10.5],
      [65.2, 0.38, 14.0],
      [56.5, 0.38, 14.0],
      [56.5, 0.38, 16.5],
      [83.0, 0.38, 16.5],
    ],
  },
  {
    id: 'fp-cooked-bakpao',
    type: 'cooked',
    label: 'Alur Produk Matang Bakpao (High Care → Blast Freezer → FG Freezer)',
    color: FLOW_COLORS.cooked,
    points: [
      [52.5, 0.38, 25.5],
      [65.6, 0.38, 25.5],
      [65.6, 0.38, 30.8],
      [60.4, 0.38, 30.8],
      [60.4, 0.38, 32.8],
      [83.0, 0.38, 32.8],
    ],
  },
  // Personnel Flows (Dual-Corridor Segregated — White staff NEVER crosses Grey/Filling staff or raw material!)
  {
    id: 'fp-pers-black',
    type: 'personnel',
    label: 'Alur Personel Black RM (Loker Pria → HL-Black)',
    color: '#6366F1',
    points: [
      [12.0, 0.25, 59.5],
      [12.0, 0.25, 58.2],
      [9.0, 0.25, 58.2],
      [9.0, 0.25, 45.0],
    ],
  },
  {
    id: 'fp-pers-grey',
    type: 'personnel',
    subType: 'grey_staff',
    label: 'Alur Personel Grey (Loker → Laundry → HL-Grey)',
    color: FLOW_COLORS.personnel,
    points: [
      [15.0, 0.25, 58.2],
      [15.0, 0.25, 50.0],
      [23.0, 0.25, 50.0],
      [23.0, 0.25, 36.5],
    ],
  },
  {
    id: 'fp-pers-filling',
    type: 'personnel',
    subType: 'filling_staff',
    label: 'Alur Personel Filling (HL-Filling Steril)',
    color: FLOW_COLORS.personnel,
    points: [
      [31.0, 0.25, 56.0],
      [31.0, 0.25, 50.0],
      [33.0, 0.25, 50.0],
      [33.0, 0.25, 45.2],
    ],
  },
  {
    id: 'fp-pers-white',
    type: 'personnel',
    subType: 'white_staff',
    label: 'Alur Personel White High Care (Terpisah via Air Shower HL-White)',
    color: '#A855F7',
    points: [
      [56.0, 0.25, 58.2],
      [56.0, 0.25, 37.5],
    ],
  },
  {
    id: 'fp-pers-fg',
    type: 'personnel',
    label: 'Alur Personel FG Dispatch (HL-FG)',
    color: '#8B5CF6',
    points: [
      [75.0, 0.25, 58.2],
      [75.0, 0.25, 44.5],
    ],
  },
  // Waste Flow (Strictly North Exterior Service Corridor from Grey/White Waste Rooms -> Rear Waste Yard! Zero interior crossings!)
  {
    id: 'fp-waste-outer',
    type: 'waste',
    subType: 'waste_outer',
    label: 'Alur Limbah Terpisah (R. Limbah Grey/White → Jalan Servis Utara → Yard TPS)',
    color: FLOW_COLORS.waste,
    points: [
      [55.0, 0.3, -0.8],
      [55.0, 0.3, -2.5],
      [49.0, 0.3, -2.5],
      [-2.0, 0.3, -2.5],
      [-2.0, 0.3, -24.0],
    ],
  },
];

// Cascading Positive Air Pressure Arrows: White (+15 Pa) > Grey (+10 Pa) > FG (+8 Pa) > Black (+5 Pa) > Outside
const AIR_PRESSURE_ARROWS: AirPressureArrowDef[] = [
  { id: 'ap-w-g-1', fromZone: 'White', toZone: 'Grey', fromPa: 15, toPa: 10, position: [52.0, 3.6, 17.5], direction: [-1, 0, 0] },
  { id: 'ap-w-g-2', fromZone: 'White', toZone: 'Grey', fromPa: 15, toPa: 10, position: [52.0, 3.6, 33.5], direction: [-1, 0, 0] },
  { id: 'ap-w-fg-1', fromZone: 'White', toZone: 'FG', fromPa: 15, toPa: 8, position: [70.0, 3.6, 16.5], direction: [1, 0, 0] },
  { id: 'ap-w-fg-2', fromZone: 'White', toZone: 'FG', fromPa: 15, toPa: 8, position: [70.0, 3.6, 32.8], direction: [1, 0, 0] },
  { id: 'ap-g-b-1', fromZone: 'Grey', toZone: 'Black', fromPa: 10, toPa: 5, position: [18.0, 3.6, 8.0], direction: [-1, 0, 0] },
  { id: 'ap-g-b-2', fromZone: 'Grey', toZone: 'Black', fromPa: 10, toPa: 5, position: [18.0, 3.6, 25.5], direction: [-1, 0, 0] },
  { id: 'ap-b-out-1', fromZone: 'Black', toZone: 'Luar', fromPa: 5, toPa: 0, position: [0.0, 3.6, 10.0], direction: [-1, 0, 0] },
  { id: 'ap-w-al', fromZone: 'White', toZone: 'HL-White', fromPa: 15, toPa: 5, position: [56.0, 3.2, 48.0], direction: [0, 0, 1] },
  { id: 'ap-g-al', fromZone: 'Grey', toZone: 'HL-Grey', fromPa: 10, toPa: 5, position: [23.0, 3.2, 48.0], direction: [0, 0, 1] },
];

// Integrated 2-Hour Fire-Rated Utility Building Equipment (X: 30..70, Z: -36..-24) + 5 Rooftop AHU Units (Y = 8.9 m)
const EQUIPMENT_UNITS: UtilityEquipmentDef[] = [
  // Inside Integrated Utility Building (X: 30..70, Z: -36..-24)
  { id: 'ut-boiler', code: 'BOIL-01', name: 'Steam Boiler 2.0 T/h', kind: 'boiler', bay: 'boiler', subtitle: 'Ruang Boiler Tahan Api (≥42 m dr Cooling Tower)', position: [33.5, 0, -29.5], size: [3.4, 2.5, 2.6], color: '#475569', label: 'BOIL-01 · 2.0T/h' },
  { id: 'ut-fuel', code: 'FUEL-01', name: 'Tangki Bahan Bakar Bunded', kind: 'fuel_tank', bay: 'boiler', subtitle: 'Double-Wall Bund', position: [33.5, 0, -33.2], size: [1.6, 1.8, 1.8], color: '#B45309', label: 'FUEL-01' },
  { id: 'ut-comp', code: 'CMP-01', name: 'Oil-Free Compressor + Air Dryer', kind: 'compressor', bay: 'air_chiller', subtitle: '6 bar · Ruang Bebas Debu F5', position: [40.0, 0, -29.5], size: [3.2, 2.0, 2.0], color: '#2563EB', label: 'CMP-01 · 6 bar' },
  { id: 'ut-trf', code: 'TRF-01', name: 'Gardu Trafo PLN 1000 kVA', kind: 'transformer', bay: 'electrical', subtitle: '20 kV / 400 V · Ruang Trafo', position: [46.0, 0, -29.5], size: [2.6, 2.4, 2.6], color: '#475569', label: 'TRAFO 1000 kVA' },
  { id: 'ut-panel', code: 'MDP-01', name: 'Panel LVMDP Utama', kind: 'panel', bay: 'electrical', subtitle: '1600A · Switchgear AC', position: [51.5, 0, -29.5], size: [2.8, 2.2, 1.2], color: '#334155', label: 'LVMDP 1600A' },
  { id: 'ut-genset', code: 'GEN-01', name: 'Silent Genset 800 kVA', kind: 'genset', bay: 'electrical', subtitle: 'Acoustic Room + AMF/ATS', position: [57.0, 0, -29.5], size: [4.2, 2.3, 2.4], color: '#D97706', label: 'GENSET 800 kVA' },
  { id: 'ut-chiller', code: 'CHL-01', name: 'Process Water Chiller 180 kW', kind: 'chiller', bay: 'air_chiller', subtitle: 'Atap Timur · Glycol −5 °C', position: [77.5, 9.65, 35.5], size: [3.6, 2.4, 2.2], color: '#059669', label: 'CHL-01 · 180 kW' },

  // 5 Centralized Rooftop AHU Units on East High-Bay Roof Mechanical Deck (X = 77.5, Y = 9.65 m, Z = 6..30)
  { id: 'ut-ahu-black', code: 'AHU-BLACK', name: 'AHU-01 Gudang RM (+5 Pa)', kind: 'ahu', bay: 'hvac', subtitle: 'Atap Timur · 22–26 °C · Dehumidifier', position: [77.5, 9.65, 6.0], size: [3.0, 1.9, 1.8], color: '#64748B', label: 'AHU-BLACK +5Pa' },
  { id: 'ut-ahu-grey', code: 'AHU-GREY', name: 'AHU-02 Produksi Grey (+10 Pa)', kind: 'ahu', bay: 'hvac', subtitle: 'Atap Timur · 22–24 °C · F8', position: [77.5, 9.65, 12.0], size: [3.2, 2.0, 1.8], color: '#F59E0B', label: 'AHU-GREY +10Pa' },
  { id: 'ut-ahu-fill', code: 'AHU-FILL', name: 'AHU-03 Dapur Filling (+10 Pa)', kind: 'ahu', bay: 'hvac', subtitle: 'Atap Timur · 20–22 °C · Make-Up Air', position: [77.5, 9.65, 18.0], size: [2.8, 1.9, 1.8], color: '#D97706', label: 'AHU-FILL +10Pa' },
  { id: 'ut-ahu-white', code: 'AHU-WHITE', name: 'AHU-04 High Care HEPA H14 (+15 Pa)', kind: 'ahu', bay: 'hvac', subtitle: 'Atap Timur · 18–20 °C · HEPA H14', position: [77.5, 9.65, 24.0], size: [3.4, 2.1, 1.9], color: '#10B981', label: 'AHU-WHITE +15Pa' },
  { id: 'ut-ahu-fg', code: 'AHU-FG', name: 'AHU-05 Gudang FG & Amenity (+8 Pa)', kind: 'ahu', bay: 'hvac', subtitle: 'Atap Timur · 20–24 °C · Clean Storage', position: [77.5, 9.65, 30.0], size: [3.0, 1.9, 1.8], color: '#3B82F6', label: 'AHU-FG +8Pa' },
];

// High-Bay 4-Tier Storage Racks (fitting inside 9.0 m clear RM & FG Warehouses!)
const STORAGE_RACKS: StorageRackDef[] = [
  // Black RM Dry 4-Tier High-Bay Racks (X: 5..14, Z: 3..18)
  { id: 'rk-rm-1', code: 'RM-A-01', kind: 'dry_rm', position: [10.0, 0, 4.5], size: [8.5, 1.3, 6.2], levels: 4, bays: 5, palletFillRatio: 0.88 },
  { id: 'rk-rm-2', code: 'RM-A-02', kind: 'dry_rm', position: [10.0, 0, 9.5], size: [8.5, 1.3, 6.2], levels: 4, bays: 5, palletFillRatio: 0.84 },
  { id: 'rk-rm-3', code: 'RM-A-03', kind: 'dry_rm', position: [10.0, 0, 14.5], size: [8.5, 1.3, 6.2], levels: 4, bays: 5, palletFillRatio: 0.9 },
  { id: 'rk-rm-cold', code: 'RM-C-01', kind: 'cold_rm', position: [14.2, 0, 26.0], size: [5.5, 1.3, 3.2], levels: 3, bays: 3, palletFillRatio: 0.82, tempLabel: 'CHILLER 2–4 °C' },
  { id: 'rk-rm-frz', code: 'RM-F-01', kind: 'cold_rm', position: [14.2, 0, 33.5], size: [5.5, 1.3, 3.2], levels: 3, bays: 3, palletFillRatio: 0.78, tempLabel: 'FREEZER −18 °C' },
  { id: 'rk-rm-q', code: 'RM-Q-01', kind: 'quarantine', position: [4.5, 0, 42.8], size: [4.4, 1.2, 2.2], levels: 2, bays: 3, palletFillRatio: 0.45 },
  { id: 'rk-rm-alg', code: 'RM-ALG-01', kind: 'packaging', position: [11.5, 0, 42.8], size: [4.4, 1.2, 2.4], levels: 2, bays: 3, palletFillRatio: 0.72, tempLabel: 'ALERGEN' },

  // White Packaging Storage Rack (right beside Packing!)
  { id: 'rk-pkg-w', code: 'PKG-W-01', kind: 'packaging', position: [56.8, 0, 41.2], size: [6.8, 1.2, 3.0], levels: 3, bays: 4, palletFillRatio: 0.8 },

  // FG High-Bay Freezer Racks (4-tier inside −20°C Freezer!)
  { id: 'rk-fg-f1', code: 'FG-F-01', kind: 'fg_freezer', position: [77.8, 0, 28.0], size: [4.2, 1.3, 4.4], levels: 4, bays: 3, palletFillRatio: 0.8, tempLabel: 'FREEZER −20 °C' },
  { id: 'rk-fg-f2', code: 'FG-F-02', kind: 'fg_freezer', position: [77.8, 0, 34.5], size: [4.2, 1.3, 4.4], levels: 4, bays: 3, palletFillRatio: 0.76, tempLabel: 'FREEZER −20 °C' },
];

// Wall-mounted Zone SDPs + Machine LCPs
const ELECTRICAL_PANELS: ElectricalPanelDef[] = [
  { id: 'ep-lvmdp', code: 'MDP-01', name: 'Panel LVMDP Utama', kind: 'lvmdp', position: [51.5, 1.1, -29.5], rotationY: 0, zone: 'utilities', ratingAmp: '1600A' },
  { id: 'ep-sdp-rm', code: 'SDP-RM', name: 'Panel Distribusi Gudang RM', kind: 'sdp', position: [17.7, 1.45, 19.0], rotationY: -Math.PI / 2, zone: 'black', ratingAmp: '250A' },
  { id: 'ep-sdp-grey', code: 'SDP-GREY', name: 'Panel Distribusi Produksi Grey', kind: 'sdp', position: [18.3, 1.45, 19.0], rotationY: Math.PI / 2, zone: 'grey', ratingAmp: '630A' },
  { id: 'ep-sdp-fill', code: 'SDP-FILL', name: 'Panel Distribusi Dapur Filling', kind: 'sdp', position: [25.3, 1.45, 44.0], rotationY: Math.PI / 2, zone: 'filling', ratingAmp: '200A' },
  { id: 'ep-sdp-white', code: 'SDP-WHITE', name: 'Panel Distribusi High Care White', kind: 'sdp', position: [52.35, 1.45, 19.5], rotationY: Math.PI / 2, zone: 'white', ratingAmp: '630A' },
  { id: 'ep-sdp-fg', code: 'SDP-FG', name: 'Panel Distribusi Gudang FG', kind: 'sdp', position: [70.3, 1.45, 19.5], rotationY: Math.PI / 2, zone: 'fg', ratingAmp: '400A' },
  { id: 'ep-sdp-pers', code: 'SDP-AMEN', name: 'Panel Distribusi Amenity 2 Lt', kind: 'sdp', position: [49.7, 1.45, 53.0], rotationY: -Math.PI / 2, zone: 'personnel', ratingAmp: '250A' },
];

// Strictly 90° orthogonal Above-Ceiling Electrical Cable Trays at Y = 7.05 m (plenum) & 5.05 m (pipe rack)
const T_Y = H.plenumTrayY; // 7.05 m
const CABLE_TRAYS: CableTrayDef[] = [
  {
    id: 'ct-main-feeder',
    label: 'Feeder Utama LVMDP-01 → Pipe Rack → Plenum Y=7,05 m',
    width: 0.52,
    points: [
      [51.5, 2.2, -29.5],
      [51.5, 5.05, -29.5],
      [51.5, 5.05, 0.5],
      [51.5, T_Y, 0.5],
      [51.5, T_Y, 48.0],
    ],
  },
  {
    id: 'ct-spine-ew',
    label: 'Main Cable Tray Spine E–W (Plenum Z=19.2)',
    width: 0.45,
    points: [
      [18.0, T_Y, 19.2],
      [70.3, T_Y, 19.2],
    ],
  },
  {
    id: 'ct-drop-grey',
    label: 'Conduit Drop → SDP-GREY',
    width: 0.24,
    points: [
      [18.3, T_Y, 19.2],
      [18.3, 2.0, 19.2],
    ],
  },
  {
    id: 'ct-drop-white',
    label: 'Conduit Drop → SDP-WHITE',
    width: 0.24,
    points: [
      [52.35, T_Y, 19.2],
      [52.35, 2.0, 19.2],
    ],
  },
  {
    id: 'ct-drop-fg',
    label: 'Conduit Drop → SDP-FG',
    width: 0.24,
    points: [
      [70.3, T_Y, 19.2],
      [70.3, 2.0, 19.2],
    ],
  },
];

// Fire Sprinkler & Hydrant Mains strictly inside Above-Ceiling Plenum (Y = 6.85 m)
const F_Y = H.plenumFireY; // 6.85 m
const FIRE_PIPES: FirePipeDef[] = [
  {
    id: 'fp-main-riser',
    label: 'Hydrant & Sprinkler Header (Fire Pump → Pipe Rack → Plenum)',
    radius: 0.09,
    points: [
      [17.0, 2.0, -29.0],
      [17.0, 4.85, -29.0],
      [27.0, 4.85, -29.0],
      [27.0, 4.85, 0.5],
      [27.0, F_Y, 0.5],
      [27.0, F_Y, 47.0],
    ],
  },
  {
    id: 'fp-branch-north',
    label: 'Sprinkler Grid Utara (Plenum Z=12.0)',
    radius: 0.055,
    points: [
      [4.0, F_Y, 12.0],
      [80.0, F_Y, 12.0],
    ],
  },
  {
    id: 'fp-branch-south',
    label: 'Sprinkler Grid Selatan (Plenum Z=34.0)',
    radius: 0.055,
    points: [
      [4.0, F_Y, 34.0],
      [80.0, F_Y, 34.0],
    ],
  },
];

// Above-Ceiling HVAC Ducting strictly inside Plenum (Y = 7.95 m, dropping straight down from East High-Bay Roof AHUs!)
const D_Y = H.plenumDuctY; // 7.95 m
const HVAC_DUCTS: HvacDuctDef[] = [
  {
    id: 'hd-grey-sup',
    kind: 'supply',
    label: 'Supply Duct AHU-GREY (Atap Timur → Plenum Y=7,95 m)',
    width: 0.72,
    height: 0.42,
    points: [
      [77.5, 9.8, 12.0],
      [77.5, D_Y, 12.0],
      [34.0, D_Y, 12.0],
      [34.0, D_Y, 18.0],
      [20.5, D_Y, 18.0],
      [48.0, D_Y, 18.0],
    ],
  },
  {
    id: 'hd-white-sup',
    kind: 'supply',
    label: 'HEPA H14 Supply Duct AHU-WHITE (Atap Timur → Plenum Y=7,95 m)',
    width: 0.78,
    height: 0.44,
    points: [
      [77.5, 9.8, 24.0],
      [77.5, D_Y, 24.0],
      [61.0, D_Y, 24.0],
      [61.0, D_Y, 8.0],
      [61.0, D_Y, 34.0],
    ],
  },
  {
    id: 'hd-fill-exh',
    kind: 'exhaust',
    label: 'Exhaust Hood Duct Dapur Filling & Oven',
    width: 0.65,
    height: 0.42,
    points: [
      [32.4, 3.2, 43.0],
      [32.4, D_Y, 43.0],
      [32.4, D_Y, 0.2],
    ],
  },
];

// Flush Ceiling Diffusers & HEPA H14 Boxes mounted cleanly at zone ceiling heights (6.0 m Grey / 6.5 m White)
const HVAC_DIFFUSERS: HvacDiffuserDef[] = [
  { id: 'dif-g1', kind: 'supply', position: [22.0, H.greyClear, 10.5], size: [1.0, 1.0], zone: 'grey' },
  { id: 'dif-g2', kind: 'supply', position: [34.0, H.greyClear, 10.5], size: [1.0, 1.0], zone: 'grey' },
  { id: 'dif-g3', kind: 'supply', position: [34.0, H.greyClear, 25.5], size: [1.0, 1.0], zone: 'grey' },
  { id: 'dif-w1', kind: 'hepa', position: [61.0, H.whiteClear, 10.5], size: [1.2, 1.2], zone: 'white' },
  { id: 'dif-w2', kind: 'hepa', position: [61.0, H.whiteClear, 16.5], size: [1.2, 1.2], zone: 'white' },
  { id: 'dif-w3', kind: 'hepa', position: [61.0, H.whiteClear, 25.5], size: [1.2, 1.2], zone: 'white' },
  { id: 'dif-w4', kind: 'hepa', position: [61.0, H.whiteClear, 32.8], size: [1.2, 1.2], zone: 'white' },
  { id: 'hood-f2', kind: 'exhaust_hood', position: [32.4, 3.2, 43.0], size: [2.2, 2.0], zone: 'filling' },
  { id: 'hood-r10', kind: 'exhaust_hood', position: [52.0, 3.4, 10.5], size: [3.2, 2.4], zone: 'grey' },
  { id: 'hood-b7', kind: 'exhaust_hood', position: [52.0, 3.4, 25.5], size: [2.6, 2.0], zone: 'grey' },
];

const ROOM_CLIMATE_TARGETS: RoomClimateTarget[] = [
  { id: 'rc-white', zone: 'white', roomName: 'High Care Roti & Cooler (H 6,5 m)', tempMinC: 18, tempMaxC: 20, rhMinPct: 50, rhMaxPct: 60, pressurePa: 15, ahuCode: 'AHU-WHITE', filterClass: 'HEPA H14' },
  { id: 'rc-pack-bp', zone: 'white', roomName: 'Ruang Packing Bakpao Dingin', tempMinC: 12, tempMaxC: 15, rhMinPct: 45, rhMaxPct: 55, pressurePa: 15, ahuCode: 'AHU-WHITE', filterClass: 'HEPA H14' },
  { id: 'rc-grey', zone: 'grey', roomName: 'Produksi Grey (Mixing & Make-Up)', tempMinC: 22, tempMaxC: 24, rhMinPct: 55, rhMaxPct: 60, pressurePa: 10, ahuCode: 'AHU-GREY', filterClass: 'F8 + Dust Extract' },
  { id: 'rc-filling', zone: 'filling', roomName: 'Dapur Filling Tertutup', tempMinC: 20, tempMaxC: 22, rhMinPct: 50, rhMaxPct: 55, pressurePa: 10, ahuCode: 'AHU-FILL', filterClass: 'F8 + Exhaust Hood' },
  { id: 'rc-fg-amb', zone: 'fg', roomName: 'Gudang FG Ambient (H 9 m)', tempMinC: 20, tempMaxC: 24, rhMinPct: 50, rhMaxPct: 60, pressurePa: 8, ahuCode: 'AHU-FG', filterClass: 'G4 + F7' },
  { id: 'rc-black-rm', zone: 'black', roomName: 'Gudang RM Kering (H 9 m)', tempMinC: 22, tempMaxC: 26, rhMinPct: 50, rhMaxPct: 60, pressurePa: 5, ahuCode: 'AHU-BLACK', filterClass: 'G4 + Dehumidifier' },
  { id: 'rc-fg-cold', zone: 'fg', roomName: 'Freezer FG −20 °C + Anteroom +5 °C', tempMinC: -20, tempMaxC: -18, rhMinPct: 80, rhMaxPct: 90, pressurePa: 0, ahuCode: 'CHL-01', filterClass: 'Cold Room Evap' },
];

// V2 wide open aisles eliminate all conveyor crossover bridges!
const CROSSOVER_BRIDGES: CrossoverBridgeDef[] = [];

export const FACILITY_CONFIG: FacilityConfig = {
  drains: DRAINS,
  ilts: ILTS,
  baitStations: BAIT_STATIONS,
  sinks: SINKS_AND_AIRLOCKS,
  eyewashes: EYEWASHES,
  fireExtinguishers: FIRE_EXTINGUISHERS,
  hydrants: HYDRANTS,
  emergencyDoors: EMERGENCY_DOORS,
  firstAidKits: FIRST_AID_KITS,
  utilityPipes: UTILITY_PIPES,
  airlocks: AIRLOCKS,
  flowPaths: FLOW_PATHS,
  airPressureArrows: AIR_PRESSURE_ARROWS,
  equipmentUnits: EQUIPMENT_UNITS,
  storageRacks: STORAGE_RACKS,
  electricalPanels: ELECTRICAL_PANELS,
  cableTrays: CABLE_TRAYS,
  firePipes: FIRE_PIPES,
  hvacDucts: HVAC_DUCTS,
  hvacDiffusers: HVAC_DIFFUSERS,
  roomClimateTargets: ROOM_CLIMATE_TARGETS,
  crossoverBridges: CROSSOVER_BRIDGES,
};
