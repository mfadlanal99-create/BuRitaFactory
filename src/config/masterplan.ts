/**
 * MASTERPLAN v2 — Single Source of Truth for all World Coordinates (meters).
 *
 * Coordinate convention:
 * - Origin (0, 0, 0): Northwest corner of the Main Production Hall
 * - +X: East (Unidirectional I-Flow: West RM -> East FG)
 * - +Z: South (Front public highway / Staff & Visitor Main Gate)
 * - +Y: Up
 *
 * Campus footprint: X = -52..118 (170 m), Z = -40..100 (140 m) => 2.38 ha
 * Production Hall:  X = 0..84 (84 m),     Z = 0..48 (48 m)
 * 2-Story Amenity:  X = 0..84 (84 m),     Z = 48..60 (12 m)
 * Total Building:   84 m x 60 m (5,040 m2 ground footprint)
 */

export interface Rect2D {
  x: number;
  z: number;
  width: number;
  depth: number;
}

export const MASTERPLAN = {
  /** Outer site boundary (~170 x 140 m = 2.38 ha) */
  campus: {
    minX: -52,
    maxX: 118,
    minZ: -40,
    maxZ: 100,
    width: 170,
    depth: 140,
    centerX: 33,
    centerZ: 30,
  },

  /** Main Production Hall + 2-Story Amenity Block (84 x 60 m) */
  building: {
    lengthX: 84,
    hallDepthZ: 48,
    amenityDepthZ: 12,
    totalDepthZ: 60,
    wallThickness: 0.28,
    killStepX: 52,

    /** Clear floor-to-ceiling & structural roof heights per functional zone (m) */
    heights: {
      warehouseClear: 9.0,
      warehouseRoof: 9.3,
      greyClear: 6.0,
      whiteClear: 6.5,
      processRoof: 8.8,
      plenumPipeY: 7.45,
      plenumTrayY: 7.05,
      plenumDuctY: 7.95,
      plenumFireY: 6.85,
      amenityFloor1Clear: 3.2,
      amenityFloor2Y: 3.4,
      amenityFloor2Clear: 3.2,
      amenityRoof: 6.8,
    },
  },

  /** X-bands along the unidirectional West -> East I-Flow */
  bands: {
    black: { x0: 0, x1: 18, width: 18 },
    mixing: { x0: 18, x1: 26, width: 8 },
    greyMakeup: { x0: 26, x1: 52, width: 26 },
    greyFull: { x0: 18, x1: 52, width: 34 },
    white: { x0: 52, x1: 70, width: 18 },
    fg: { x0: 70, x1: 84, width: 14 },
  },

  /** Key interior sub-rooms inside Production Hall (Z: 0..48) */
  rooms: {
    // Black RM (X: 0..18)
    rmDryWarehouse: { x: 0, z: 0, width: 18, depth: 22 } as Rect2D,
    rmChiller: { x: 10, z: 22, width: 8, depth: 8 } as Rect2D,
    rmFreezer: { x: 10, z: 30, width: 8, depth: 7 } as Rect2D,
    rmQuarantine: { x: 1.5, z: 39, width: 6, depth: 7.5 } as Rect2D,
    rmAllergenCage: { x: 8.5, z: 39, width: 6, depth: 7.5 } as Rect2D,

    // Grey (X: 18..52)
    weighingAndMixing: { x: 18, z: 0, width: 8, depth: 38 } as Rect2D,
    washRoomGrey: { x: 18, z: 38, width: 7, depth: 10 } as Rect2D,
    fillingKitchen: { x: 25, z: 38, width: 14, depth: 10 } as Rect2D,
    wasteRoomGrey: { x: 46, z: 0, width: 6, depth: 4.5 } as Rect2D,

    // White High Care (X: 52..70)
    wasteRoomWhite: { x: 52, z: 0, width: 6, depth: 4.5 } as Rect2D,
    chilledPackingBakpao: { x: 56, z: 29.5, width: 14, depth: 8.5 } as Rect2D,
    packagingStorage: { x: 52, z: 38, width: 10, depth: 10 } as Rect2D,
    deboxingAirlock: { x: 58, z: 36, width: 4, depth: 2 } as Rect2D,
    washRoomWhite: { x: 62, z: 38, width: 8, depth: 10 } as Rect2D,

    // FG & Dispatch (X: 70..84)
    fgRejectCage: { x: 70.5, z: 1, width: 4.5, depth: 4 } as Rect2D,
    fgAmbient: { x: 70, z: 0, width: 14, depth: 24 } as Rect2D,
    fgFreezer: { x: 75, z: 25, width: 9, depth: 13 } as Rect2D,
    fgColdAnteroom: { x: 80.5, z: 25, width: 3.5, depth: 13 } as Rect2D,
    crateWashRoom: { x: 70, z: 38, width: 14, depth: 10 } as Rect2D,
  },

  /** 2-Story Amenity Block (X: 0..84, Z: 48..60) */
  amenity: {
    zNorth: 48,
    uniformedCorridorZ: [48.0, 51.0] as const,
    roomsZ: [51.0, 57.0] as const,
    streetCorridorZ: [57.0, 60.0] as const,
    zSouth: 60,

    // Floor 1 Hygiene Locks along Z: 48..51
    hygieneLocks: {
      black: { x0: 6, x1: 12, centerX: 9 },
      grey: { x0: 20, x1: 26, centerX: 23 },
      filling: { x0: 30, x1: 36, centerX: 33 },
      white: { x0: 52, x1: 60, centerX: 56 },
      fg: { x0: 72, x1: 78, centerX: 75 },
    },

    // Floor 1 Rooms (Z: 51..57, Lobby Z: 51..60)
    floor1: {
      lockerMen: { x: 0, z: 51, width: 20, depth: 6 } as Rect2D,
      clinicLactation: { x: 20, z: 51, width: 8, depth: 6 } as Rect2D,
      laundryUniform: { x: 28, z: 51, width: 6, depth: 6 } as Rect2D,
      lobby: { x: 34, z: 51, width: 16, depth: 9 } as Rect2D,
      lockerWomen: { x: 50, z: 51, width: 18, depth: 6 } as Rect2D,
      qcLab: { x: 68, z: 51, width: 16, depth: 6 } as Rect2D,
    },

    // Floor 2 Rooms (Y: 3.4..6.6 m)
    floor2: {
      visitorGallery: { x: 16, z: 48, width: 54, depth: 3 } as Rect2D,
      offices: { x: 0, z: 51, width: 28, depth: 9 } as Rect2D,
      trainingMeeting: { x: 28, z: 51, width: 16, depth: 9 } as Rect2D,
      scadaControl: { x: 44, z: 51, width: 12, depth: 9 } as Rect2D,
      canteen: { x: 56, z: 51, width: 28, depth: 9 } as Rect2D,
    },
  },

  /** Loading Docks (West RM x3, East FG x4 + Crate Return Door) */
  docks: {
    rm: [
      { id: 'dock-rm-1', label: 'DOCK RM-1', sub: 'BAHAN KERING', z: 10.0, width: 3.2, height: 3.4 },
      { id: 'dock-rm-2', label: 'DOCK RM-2', sub: 'COLD RM', z: 24.0, width: 3.2, height: 3.4 },
      { id: 'dock-rm-3', label: 'DOCK RM-3', sub: 'CADANGAN / UMUM', z: 36.0, width: 3.2, height: 3.4 },
    ],
    fg: [
      { id: 'dock-fg-1', label: 'DOCK FG-1', sub: 'ROTI AMBIENT', z: 7.5, width: 3.2, height: 3.4 },
      { id: 'dock-fg-2', label: 'DOCK FG-2', sub: 'ROTI AMBIENT', z: 15.5, width: 3.2, height: 3.4 },
      { id: 'dock-fg-3', label: 'DOCK FG-3', sub: 'FROZEN REEFER', z: 27.5, width: 3.2, height: 3.4 },
      { id: 'dock-fg-4', label: 'DOCK FG-4', sub: 'FROZEN REEFER', z: 34.5, width: 3.2, height: 3.4 },
      { id: 'dock-fg-5', label: 'PINTU KRAT', sub: 'KRAT KOTOR KEMBALI', z: 43.5, width: 2.6, height: 2.8 },
    ],
  },

  /** Exterior Flour Silos (2 x 30 ton) outside NW wall */
  flourSilos: [
    { id: 'silo-1', label: 'SILO TEPUNG 1 (30T)', x: -3.2, z: 2.4, radius: 1.35, height: 9.2 },
    { id: 'silo-2', label: 'SILO TEPUNG 2 (30T)', x: -3.2, z: 5.4, radius: 1.35, height: 9.2 },
  ],

  /** Logistics Roads, Gates & Aprons (Strictly North, West, East — ZERO trucks at Z > 44) */
  logistics: {
    // Dedicated West Logistics Gate (X = -52)
    westGateX: -52,
    entryLaneZ: 30.5,
    exitLaneZ: 37.5,
    gatehousePos: [-50.0, 0, 34.0] as [number, number, number],
    driverLounge: { x: -49.5, z: 41.0, width: 7.0, depth: 5.0 } as Rect2D,

    // 60T Weighbridge aligned North-South inside West RM Apron (18 m deck, 24 m clear from West Gate)
    weighbridge: {
      centerX: -28.0,
      centerZ: 10.0,
      deckLengthZ: 18.0,
      deckWidthX: 3.6,
      rampLengthZ: 2.0,
      deckHeightY: 0.24,
      boothPos: [-32.8, 0, 10.0] as [number, number, number],
    },

    // West RM Apron (36 m clear west of X=0)
    rmApron: { x: -36, z: -2, width: 36, depth: 44 } as Rect2D,
    westSpineX: -20.5,

    // North Service & Fire-Access Ring Road (2-way 8 m wide)
    northRoad: {
      zMin: -12.0,
      zMax: -4.0,
      width: 8.0,
      eastboundLaneZ: -9.8,
      westboundLaneZ: -6.2,
    },

    // East FG Apron (32 m clear east of X=84)
    fgApron: { x: 84, z: -2, width: 32, depth: 50 } as Rect2D,
    eastSpineX: 102.5,
    reeferParkingX: 111.5,
  },

  /** Rear Utility & Environmental Facilities (North of Service Road, Z: -40..-14) */
  rearFacilities: {
    wwtp: { x: -42, z: -38, width: 24, depth: 20 } as Rect2D, // Downwind NW
    wasteYard: { x: -12, z: -38, width: 20, depth: 14 } as Rect2D, // TPS + TPS B3 + Chemical Store
    firePumpHouse: { x: 10, z: -36, width: 14, depth: 12 } as Rect2D, // Electric+Diesel+Jockey + Reservoir
    utilityBuilding: { x: 30, z: -36, width: 40, depth: 12 } as Rect2D, // 2-hr Fire-Rated Integrated Bldg
    centralHvacYard: { x: 46, z: -22.5, width: 28, depth: 8.5 } as Rect2D, // Centralized Outdoor AC, VRF, AHU & Chiller Compound
    coolingTower: { x: 76, z: -36, width: 8, depth: 8 } as Rect2D, // >= 40 m from Boiler Room!
    wtpCompound: { x: 86, z: -36, width: 18, depth: 14 } as Rect2D, // WTP + Raw/Clean/RO Tanks
    pipeRackClearHeightY: 4.5,
    pipeRackZNorth: -12.4,
    pipeRackZSouth: -3.6,
  },

  /** Front Public & Staff Campus (100% Truck-Free, Z: 60..100) */
  frontCampus: {
    mainGateX: 42,
    mainGateZ: 100,
    mainGateWidth: 24, // X: 30..54
    busDropOff: { x: 28, z: 62.5, width: 28, depth: 4.2 } as Rect2D,
    flagPlaza: { centerX: 42, centerZ: 71.0, radius: 4.6 },
    motoParking: { x: -12, z: 76, width: 38, depth: 20 } as Rect2D, // ±120 motorcycles, covered
    carParking: { x: 56, z: 76, width: 40, depth: 20 } as Rect2D, // ±30 cars + EV + Accessible
    musholah: { x: 96, z: 54, width: 14, depth: 12 } as Rect2D, // Front-East clean staff zone (0 truck crossings!)
    smokingArea: { centerX: 106, centerZ: 90 }, // >= 10 m from doors, downwind
    assemblyPoints: [
      { id: 'AP-1', label: 'TITIK KUMPUL 1', sub: 'DEKAT PARKIR MOTOR', x: -24.0, z: 86.0 },
      { id: 'AP-2', label: 'TITIK KUMPUL 2', sub: 'TAMAN TIMUR LAUT', x: 108.0, z: -19.0 },
    ],
  },
} as const;
