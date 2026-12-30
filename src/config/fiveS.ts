import type {
  CleaningStationDef,
  FiveSAuditArea,
  FiveSConfig,
  FiveSViolationSeed,
  FloorTapeDef,
  LocationLabelDef,
  RedTagAreaDef,
  ShadowBoardDef,
  VisualBoardDef,
} from '../types';

const FLOOR_TAPE: FloorTapeDef[] = [
  // Continuous, symmetrical, collision-free pedestrian walkways (ISO 3864 / OSHA 1910.22)
  // Standard widths: 1.20 m main avenues, 1.00 m operator/service aisles, 0.80 m tight clearance (0.72/0.76 m on CB-01..04 bridge decks).
  // Strictly respects GMP Kill-Step Wall (X=36) with zero bridges next to Grey mixers (CB-05 & CB-06 removed).

  // 1. Zona Black RM (X=0..14, Z=0..36)
  { id: 'ft-walk-black-west', color: 'yellow', kind: 'pedestrian_lane', x: 2.5, z: 16.0, width: 1.8, depth: 30.0, strokeWidth: 0.1, label: 'JALUR FORKLIFT BARAT' },
  { id: 'ft-walk-black-n', color: 'yellow', kind: 'pedestrian_lane', x: 8.2, z: 1.6, width: 9.6, depth: 1.2, strokeWidth: 0.1 },
  { id: 'ft-walk-black-dry-e', color: 'yellow', kind: 'pedestrian_lane', x: 12.2, z: 8.4, width: 1.6, depth: 12.4, strokeWidth: 0.1, label: 'JALUR FORKLIFT RM' },
  { id: 'ft-walk-black-roti-door', color: 'yellow', kind: 'pedestrian_lane', x: 13.05, z: 5.4, width: 1.7, depth: 1.2, strokeWidth: 0.1 },
  { id: 'ft-walk-black-mid-n', color: 'yellow', kind: 'pedestrian_lane', x: 8.2, z: 15.2, width: 9.6, depth: 1.2, strokeWidth: 0.1 },
  { id: 'ft-walk-black-cold', color: 'yellow', kind: 'pedestrian_lane', x: 8.65, z: 22.3, width: 10.5, depth: 1.2, strokeWidth: 0.1 },
  { id: 'ft-walk-black-south-mid', color: 'yellow', kind: 'pedestrian_lane', x: 8.4, z: 24.8, width: 10.0, depth: 1.2, strokeWidth: 0.1 },
  { id: 'ft-walk-black-pkg-e', color: 'yellow', kind: 'pedestrian_lane', x: 12.8, z: 27.6, width: 1.2, depth: 4.4, strokeWidth: 0.1 },
  { id: 'ft-walk-black-fill-door', color: 'yellow', kind: 'pedestrian_lane', x: 13.35, z: 28.4, width: 1.1, depth: 1.0, strokeWidth: 0.1 },
  { id: 'ft-walk-black-quarantine', color: 'yellow', kind: 'pedestrian_lane', x: 8.4, z: 30.4, width: 10.0, depth: 1.2, strokeWidth: 0.1 },
  { id: 'ft-walk-black-vestibule', color: 'yellow', kind: 'pedestrian_lane', x: 12.9, z: 33.4, width: 1.0, depth: 4.8, strokeWidth: 0.1 },

  // 2. Zona Grey (X=14..36, Z=0..36) — Flush parallel N–S & E–W grid, ZERO mixer crossover bridges
  { id: 'ft-walk-grey-west', color: 'yellow', kind: 'pedestrian_lane', x: 14.5, z: 15.4, width: 0.8, depth: 25.4, strokeWidth: 0.1 },
  { id: 'ft-walk-grey-roti-n', color: 'yellow', kind: 'pedestrian_lane', x: 22.1, z: 3.2, width: 14.4, depth: 1.0, strokeWidth: 0.1 },
  { id: 'ft-walk-grey-roti-s', color: 'yellow', kind: 'pedestrian_lane', x: 24.95, z: 11.4, width: 20.1, depth: 1.0, strokeWidth: 0.1 },
  { id: 'ft-walk-grey-roti-spur', color: 'yellow', kind: 'pedestrian_lane', x: 21.3, z: 14.35, width: 1.0, depth: 4.9, strokeWidth: 0.1 },
  { id: 'ft-walk-grey-roti-e', color: 'yellow', kind: 'pedestrian_lane', x: 34.5, z: 15.6, width: 1.0, depth: 7.4, strokeWidth: 0.1 },
  { id: 'ft-walk-main-mid', color: 'yellow', kind: 'pedestrian_lane', x: 24.45, z: 17.4, width: 19.1, depth: 1.2, strokeWidth: 0.1, label: 'JALUR PEJALAN KAKI / TROLI' },
  { id: 'ft-walk-grey-bakpao-n', color: 'yellow', kind: 'pedestrian_lane', x: 24.95, z: 19.8, width: 20.1, depth: 1.0, strokeWidth: 0.1 },
  { id: 'ft-walk-grey-bakpao-s', color: 'yellow', kind: 'pedestrian_lane', x: 24.95, z: 25.7, width: 20.1, depth: 1.0, strokeWidth: 0.1 },
  { id: 'ft-walk-grey-south', color: 'yellow', kind: 'pedestrian_lane', x: 17.85, z: 27.6, width: 5.9, depth: 1.0, strokeWidth: 0.1 },
  { id: 'ft-walk-grey-wash', color: 'yellow', kind: 'pedestrian_lane', x: 16.55, z: 29.015, width: 1.0, depth: 1.83, strokeWidth: 0.1 },
  { id: 'ft-walk-grey-airlock', color: 'yellow', kind: 'pedestrian_lane', x: 21.3, z: 31.0, width: 1.0, depth: 9.6, strokeWidth: 0.1 },
  { id: 'ft-walk-grey-fill-rm', color: 'yellow', kind: 'pedestrian_lane', x: 22.86, z: 32.4, width: 2.12, depth: 1.0, strokeWidth: 0.1 },

  // 3. Dapur Filling (X=24..36, Z=29.5..36) — Airlock Filling -> South Operator Aisle (F1–F3) + F4 Pass-Box Spur
  { id: 'ft-walk-filling-airlock', color: 'yellow', kind: 'pedestrian_lane', x: 26.4, z: 35.25, width: 0.8, depth: 1.1, strokeWidth: 0.1 },
  { id: 'ft-walk-filling-main', color: 'yellow', kind: 'pedestrian_lane', x: 29.04, z: 34.7, width: 9.92, depth: 1.0, strokeWidth: 0.1 },
  { id: 'ft-walk-filling-f4', color: 'yellow', kind: 'pedestrian_lane', x: 24.43, z: 32.25, width: 0.7, depth: 3.9, strokeWidth: 0.1 },

  // 4. Zona White High Care (X=36..52, Z=0..36) — Full Zero-Blind-Spot Loop via CB-01..CB-04 (segregated from FG)
  { id: 'ft-walk-white-east', color: 'yellow', kind: 'pedestrian_lane', x: 51.08, z: 16.8, width: 0.72, depth: 25.2, strokeWidth: 0.1 },
  { id: 'ft-walk-white-north', color: 'yellow', kind: 'pedestrian_lane', x: 44.06, z: 4.7, width: 13.32, depth: 1.0, strokeWidth: 0.1 },
  { id: 'ft-walk-white-west', color: 'yellow', kind: 'pedestrian_lane', x: 37.9, z: 13.1, width: 1.0, depth: 6.0, strokeWidth: 0.1 },
  { id: 'ft-walk-white-r11-s', color: 'yellow', kind: 'pedestrian_lane', x: 43.0, z: 10.025, width: 1.6, depth: 0.8, strokeWidth: 0.1 },
  { id: 'ft-walk-white-r14-n', color: 'yellow', kind: 'pedestrian_lane', x: 46.67, z: 12.5, width: 8.1, depth: 0.8, strokeWidth: 0.1 },
  { id: 'ft-walk-white-mid', color: 'yellow', kind: 'pedestrian_lane', x: 44.06, z: 16.7, width: 13.32, depth: 1.2, strokeWidth: 0.1 },
  { id: 'ft-walk-white-b8-w', color: 'yellow', kind: 'pedestrian_lane', x: 40.4, z: 19.4, width: 0.8, depth: 4.2, strokeWidth: 0.1 },
  { id: 'ft-walk-white-b8-n', color: 'yellow', kind: 'pedestrian_lane', x: 42.9, z: 21.1, width: 4.2, depth: 0.8, strokeWidth: 0.1 },
  { id: 'ft-walk-white-cb04', color: 'yellow', kind: 'pedestrian_lane', x: 46.5, z: 24.3, width: 0.76, depth: 3.0, strokeWidth: 0.1 },
  { id: 'ft-walk-white-airlock', color: 'yellow', kind: 'pedestrian_lane', x: 41.3, z: 29.975, width: 1.0, depth: 11.65, strokeWidth: 0.1 },
  { id: 'ft-walk-white-south', color: 'yellow', kind: 'pedestrian_lane', x: 46.62, z: 28.9, width: 9.64, depth: 1.0, strokeWidth: 0.1 },
  { id: 'ft-walk-white-wash', color: 'yellow', kind: 'pedestrian_lane', x: 47.35, z: 29.415, width: 1.0, depth: 1.03, strokeWidth: 0.1 },

  // 5. Zona FG Dispatch (X=52..60, Z=0..36) — Aligned symmetrical spurs into main FG forklift aisle
  { id: 'ft-walk-fg-aisle', color: 'yellow', kind: 'pedestrian_lane', x: 58.35, z: 18.9, width: 1.5, depth: 33.0, strokeWidth: 0.1, label: 'JALUR FORKLIFT FG' },
  { id: 'ft-walk-fg-north', color: 'yellow', kind: 'pedestrian_lane', x: 55.6, z: 2.9, width: 4.0, depth: 1.0, strokeWidth: 0.1 },
  { id: 'ft-walk-fg-r17-spur', color: 'yellow', kind: 'pedestrian_lane', x: 55.6, z: 15.6, width: 4.0, depth: 1.0, strokeWidth: 0.1 },
  { id: 'ft-walk-fg-b11-spur', color: 'yellow', kind: 'pedestrian_lane', x: 55.6, z: 28.2, width: 4.0, depth: 1.0, strokeWidth: 0.1 },
  { id: 'ft-walk-fg-vestibule-h', color: 'yellow', kind: 'pedestrian_lane', x: 55.15, z: 34.9, width: 4.9, depth: 1.0, strokeWidth: 0.1 },
  { id: 'ft-walk-fg-vestibule-v', color: 'yellow', kind: 'pedestrian_lane', x: 53.2, z: 35.35, width: 0.8, depth: 0.9, strokeWidth: 0.1 },

  // Zebra crosswalks at forklift / dock / roller intersections (RM & FG; White B10 now served by overhead bridge CB-03)
  { id: 'ft-xwalk-black-sw', color: 'yellow', kind: 'crosswalk', x: 2.5, z: 29.2, width: 1.8, depth: 1.2 },
  { id: 'ft-xwalk-black-cold', color: 'yellow', kind: 'crosswalk', x: 2.5, z: 21.8, width: 1.8, depth: 1.4 },
  { id: 'ft-xwalk-rm-roti', color: 'yellow', kind: 'crosswalk', x: 12.2, z: 5.4, width: 1.6, depth: 1.4 },
  { id: 'ft-xwalk-fg-link', color: 'yellow', kind: 'crosswalk', x: 58.35, z: 17.3, width: 1.5, depth: 1.2 },
  { id: 'ft-xwalk-fg-roti', color: 'yellow', kind: 'crosswalk', x: 58.35, z: 14.0, width: 1.5, depth: 1.4 },
  { id: 'ft-xwalk-fg-bakpao', color: 'yellow', kind: 'crosswalk', x: 58.35, z: 26.6, width: 1.5, depth: 1.4 },

  // Blue RM zone storage outline
  { id: 'ft-rm-dry', color: 'blue', kind: 'rect_outline', x: 7.0, z: 8.5, width: 6.2, depth: 12.2, strokeWidth: 0.08, label: 'RM KERING FIFO' },
  { id: 'ft-rm-cold', color: 'blue', kind: 'rect_outline', x: 8.8, z: 20.0, width: 8.8, depth: 7.2, strokeWidth: 0.08 },
  { id: 'ft-rm-pkg', color: 'blue', kind: 'rect_outline', x: 8.8, z: 27.5, width: 8.8, depth: 4.5, strokeWidth: 0.08 },

  // Green FG zone storage outline
  { id: 'ft-fg-amb', color: 'green', kind: 'rect_outline', x: 55.2, z: 8.0, width: 4.8, depth: 12.5, strokeWidth: 0.08, label: 'FG AMBIENT FEFO' },
  { id: 'ft-fg-cold', color: 'green', kind: 'rect_outline', x: 55.0, z: 24.0, width: 5.0, depth: 8.8, strokeWidth: 0.08 },

  // Red quarantine / reject / metal detector lock bins
  { id: 'ft-quarantine-rm', color: 'red', kind: 'rect_outline', x: 7.5, z: 33.0, width: 6.5, depth: 3.6, strokeWidth: 0.1, label: 'KARANTINA RM' },
  { id: 'ft-reject-r15', color: 'red', kind: 'rect_outline', x: 46.3, z: 15.1, width: 1.3, depth: 0.9, strokeWidth: 0.07 },
  { id: 'ft-reject-b10', color: 'red', kind: 'rect_outline', x: 48.2, z: 27.6, width: 1.3, depth: 0.9, strokeWidth: 0.07 },

  // Hazard yellow-black diagonal strips: Oven, Steamer, Kettle F2, MDP, Boiler, Genset & Docks
  { id: 'ft-haz-oven-w', color: 'hazard', kind: 'line', x: 30.2, z: 8.8, width: 0.35, depth: 2.6 },
  { id: 'ft-haz-oven-e', color: 'hazard', kind: 'line', x: 41.8, z: 8.8, width: 0.35, depth: 2.6 },
  { id: 'ft-haz-steam-w', color: 'hazard', kind: 'line', x: 30.9, z: 23.0, width: 0.35, depth: 2.2 },
  { id: 'ft-haz-steam-e', color: 'hazard', kind: 'line', x: 41.1, z: 23.0, width: 0.35, depth: 2.2 },
  { id: 'ft-haz-kettle-n', color: 'hazard', kind: 'line', x: 30.4, z: 31.7, width: 2.2, depth: 0.25 },
  { id: 'ft-haz-kettle-s', color: 'hazard', kind: 'line', x: 30.4, z: 33.9, width: 2.2, depth: 0.25 },
  { id: 'ft-haz-kettle-w', color: 'hazard', kind: 'line', x: 29.3, z: 32.8, width: 0.25, depth: 2.2 },
  { id: 'ft-haz-kettle-e', color: 'hazard', kind: 'line', x: 31.5, z: 32.8, width: 0.25, depth: 2.2 },
  { id: 'ft-haz-mdp', color: 'hazard', kind: 'line', x: 48.5, z: -10.9, width: 3.4, depth: 0.35 },
  { id: 'ft-haz-boiler', color: 'hazard', kind: 'line', x: 17.5, z: -10.9, width: 3.6, depth: 0.35 },
  { id: 'ft-haz-genset', color: 'hazard', kind: 'line', x: 42.2, z: -10.9, width: 4.6, depth: 0.35 },
  { id: 'ft-haz-dock-w-dry', color: 'hazard', kind: 'line', x: 0.3, z: 11.0, width: 0.3, depth: 6.0 },
  { id: 'ft-haz-dock-w-cold', color: 'hazard', kind: 'line', x: 0.3, z: 23.1, width: 0.3, depth: 4.2 },
  { id: 'ft-haz-dock-e-roti', color: 'hazard', kind: 'line', x: 59.7, z: 13.75, width: 0.3, depth: 5.5 },
  { id: 'ft-haz-dock-e-bakpao', color: 'hazard', kind: 'line', x: 59.7, z: 26.4, width: 0.3, depth: 4.8 },

  // Continuous, collision-free ISO 3864 evacuation paths (kind: 'evac_path') to EXIT-01..11
  // Black RM -> EXIT-01 (North-West) & EXIT-05 (West-South)
  { id: 'ft-evac-black-w', color: 'evacuation', kind: 'evac_path', x: 2.1, z: 14.6, width: 0.65, depth: 28.8, arrowDir: '-z' },
  { id: 'ft-evac-black-sw', color: 'evacuation', kind: 'evac_path', x: 1.1, z: 29.2, width: 2.0, depth: 0.65, arrowDir: '-x' },
  // Grey Roti / Bakpao -> EXIT-02 (North Grey), EXIT-10 (North Grey East) & Airlock Grey (South)
  { id: 'ft-evac-grey-n', color: 'evacuation', kind: 'evac_path', x: 14.55, z: 9.0, width: 0.65, depth: 15.2, arrowDir: '-z' },
  { id: 'ft-evac-grey-n-turn', color: 'evacuation', kind: 'evac_path', x: 15.1, z: 1.4, width: 1.75, depth: 0.65, arrowDir: '+x' },
  { id: 'ft-evac-grey-n-exit', color: 'evacuation', kind: 'evac_path', x: 15.7, z: 0.85, width: 0.65, depth: 1.3, arrowDir: '-z' },
  { id: 'ft-evac-grey-ne', color: 'evacuation', kind: 'evac_path', x: 33.5, z: 3.4, width: 0.65, depth: 6.4, arrowDir: '-z' },
  { id: 'ft-evac-grey-s-lat', color: 'evacuation', kind: 'evac_path', x: 22.8, z: 25.4, width: 2.8, depth: 0.65, arrowDir: '-x' },
  { id: 'ft-evac-grey-s', color: 'evacuation', kind: 'evac_path', x: 21.6, z: 30.6, width: 0.65, depth: 10.4, arrowDir: '+z' },
  // Dapur Filling -> Airlock Filling (South)
  { id: 'ft-evac-filling-s', color: 'evacuation', kind: 'evac_path', x: 26.4, z: 34.8, width: 0.65, depth: 2.0, arrowDir: '+z' },
  // White High Care -> EXIT-03 (North White, clear of seg-r16-r17) & Airlock White (South, clear of seg-b9a-b9b)
  { id: 'ft-evac-white-e', color: 'evacuation', kind: 'evac_path', x: 51.2, z: 9.15, width: 0.65, depth: 7.3, arrowDir: '-z' },
  { id: 'ft-evac-white-n-lat', color: 'evacuation', kind: 'evac_path', x: 46.2, z: 5.5, width: 10.6, depth: 0.65, arrowDir: '-x' },
  { id: 'ft-evac-white-n-exit', color: 'evacuation', kind: 'evac_path', x: 41.2, z: 2.9, width: 0.65, depth: 5.4, arrowDir: '-z' },
  { id: 'ft-evac-white-s', color: 'evacuation', kind: 'evac_path', x: 41.9, z: 31.7, width: 0.65, depth: 8.2, arrowDir: '+z' },
  // FG Dispatch -> EXIT-04 (North-East, clear of FG-A-01) & EXIT-06 (East-South)
  { id: 'ft-evac-fg-n-lat', color: 'evacuation', kind: 'evac_path', x: 56.675, z: 2.6, width: 3.35, depth: 0.65, arrowDir: '-x' },
  { id: 'ft-evac-fg-n', color: 'evacuation', kind: 'evac_path', x: 55.0, z: 1.55, width: 0.65, depth: 2.7, arrowDir: '-z' },
  { id: 'ft-evac-fg-es', color: 'evacuation', kind: 'evac_path', x: 58.6, z: 32.5, width: 2.6, depth: 0.65, arrowDir: '+x' },
  // Common Personnel Corridor (Z=42.6, X=12.0..54.9) — split directionally toward nearest EXIT-08, EXIT-09, EXIT-11, EXIT-07
  { id: 'ft-evac-pers-w', color: 'evacuation', kind: 'evac_path', x: 15.6, z: 42.6, width: 7.2, depth: 0.65, arrowDir: '-x' },
  { id: 'ft-evac-pers-mw', color: 'evacuation', kind: 'evac_path', x: 22.8, z: 42.6, width: 7.2, depth: 0.65, arrowDir: '+x' },
  { id: 'ft-evac-pers-mc', color: 'evacuation', kind: 'evac_path', x: 31.2, z: 42.6, width: 9.6, depth: 0.65, arrowDir: '-x' },
  { id: 'ft-evac-pers-me', color: 'evacuation', kind: 'evac_path', x: 40.8, z: 42.6, width: 9.6, depth: 0.65, arrowDir: '+x' },
  { id: 'ft-evac-pers-ew', color: 'evacuation', kind: 'evac_path', x: 47.925, z: 42.6, width: 4.65, depth: 0.65, arrowDir: '-x' },
  { id: 'ft-evac-pers-e', color: 'evacuation', kind: 'evac_path', x: 52.575, z: 42.6, width: 4.65, depth: 0.65, arrowDir: '+x' },
  { id: 'ft-evac-pers-sw', color: 'evacuation', kind: 'evac_path', x: 12.0, z: 43.25, width: 0.65, depth: 1.3, arrowDir: '+z' },
  { id: 'ft-evac-pers-smid', color: 'evacuation', kind: 'evac_path', x: 26.4, z: 43.25, width: 0.65, depth: 1.3, arrowDir: '+z' },
  { id: 'ft-evac-pers-se2', color: 'evacuation', kind: 'evac_path', x: 45.6, z: 43.25, width: 0.65, depth: 1.3, arrowDir: '+z' },
  { id: 'ft-evac-pers-se', color: 'evacuation', kind: 'evac_path', x: 54.9, z: 43.25, width: 0.65, depth: 1.3, arrowDir: '+z' },

  // White machine footprint & OPF Kanban WIP=1 slots
  { id: 'ft-kb-r4-r5', color: 'white', kind: 'kanban_slot', x: 17.4, z: 8.8, width: 0.6, depth: 0.6 },
  { id: 'ft-kb-r5-r6', color: 'white', kind: 'kanban_slot', x: 19.15, z: 8.8, width: 0.6, depth: 0.6 },
  { id: 'ft-kb-r6-r7', color: 'white', kind: 'kanban_slot', x: 22.55, z: 8.8, width: 0.6, depth: 0.6 },
  { id: 'ft-kb-r7-r8', color: 'white', kind: 'kanban_slot', x: 24.8, z: 8.8, width: 0.6, depth: 0.6 },
  { id: 'ft-kb-r8-r9', color: 'white', kind: 'kanban_slot', x: 27.1, z: 8.8, width: 0.6, depth: 0.6 },
  { id: 'ft-kb-r11-r12', color: 'white', kind: 'kanban_slot', x: 44.05, z: 8.8, width: 0.6, depth: 0.6 },
  { id: 'ft-kb-r14-r15', color: 'white', kind: 'kanban_slot', x: 45.0, z: 14.0, width: 0.6, depth: 0.6 },
  { id: 'ft-kb-r15-r16', color: 'white', kind: 'kanban_slot', x: 47.6, z: 14.0, width: 0.6, depth: 0.6 },
  { id: 'ft-kb-b3-b4', color: 'white', kind: 'kanban_slot', x: 23.3, z: 22.4, width: 0.6, depth: 0.6 },
  { id: 'ft-kb-b4-b5', color: 'white', kind: 'kanban_slot', x: 25.8, z: 23.0, width: 0.6, depth: 0.6 },
  { id: 'ft-kb-b5-b6', color: 'white', kind: 'kanban_slot', x: 27.9, z: 23.0, width: 0.6, depth: 0.6 },
  { id: 'ft-kb-b9b-b10', color: 'white', kind: 'kanban_slot', x: 46.7, z: 26.6, width: 0.6, depth: 0.6 },

  // Operator footprint markers (standing spots)
  { id: 'ft-op-r8-1', color: 'white', kind: 'footprint_marker', x: 25.6, z: 10.0, width: 0.5, depth: 0.4 },
  { id: 'ft-op-r8-2', color: 'white', kind: 'footprint_marker', x: 26.4, z: 7.6, width: 0.5, depth: 0.4 },
  { id: 'ft-op-r11', color: 'white', kind: 'footprint_marker', x: 43.0, z: 10.0, width: 0.5, depth: 0.4 },
  { id: 'ft-op-r14', color: 'white', kind: 'footprint_marker', x: 43.0, z: 15.2, width: 0.5, depth: 0.4 },
  { id: 'ft-op-b4', color: 'white', kind: 'footprint_marker', x: 25.8, z: 24.1, width: 0.5, depth: 0.4 },
  { id: 'ft-op-b9b', color: 'white', kind: 'footprint_marker', x: 44.4, z: 27.8, width: 0.5, depth: 0.4 },
];

const SHADOW_BOARDS: ShadowBoardDef[] = [
  {
    id: 'sb-black',
    label: 'Shadow Board Black',
    zone: 'black',
    colorCode: 'green',
    position: [13.7, 1.5, 13.5],
    rotationY: -Math.PI / 2,
    tools: ['Sapu Hijau', 'Pengki', 'Lap Kering', 'Tali Segel'],
  },
  {
    id: 'sb-roti',
    label: 'Shadow Board Lini Roti',
    zone: 'grey',
    colorCode: 'yellow',
    position: [22.8, 1.5, 0.25],
    rotationY: 0,
    tools: ['Sapu Kuning', 'Sikat Tepung', 'Scraper Putih', 'Pengki'],
  },
  {
    id: 'sb-bakpao',
    label: 'Shadow Board Lini Bakpao',
    zone: 'grey',
    colorCode: 'yellow',
    position: [19.4, 1.5, 31.8],
    rotationY: Math.PI / 2,
    tools: ['Sapu Kuning', 'Wiper Lantai', 'Sikat Bowl', 'Pengki'],
  },
  {
    id: 'sb-filling',
    label: 'Shadow Board Filling',
    zone: 'filling',
    colorCode: 'blue',
    position: [35.75, 1.5, 33.2],
    rotationY: -Math.PI / 2,
    tools: ['Sikat Biru', 'Scraper Biru', 'Wiper Basah', 'Ember Biru'],
  },
  {
    id: 'sb-white-roti',
    label: 'Shadow Board High Care Roti',
    zone: 'white',
    colorCode: 'white',
    position: [44.2, 1.5, 0.25],
    rotationY: 0,
    tools: ['Sapu Putih', 'Kuas Food-Grade', 'Scraper Putih', 'Vakum Mini'],
  },
  {
    id: 'sb-white-bakpao',
    label: 'Shadow Board High Care Bakpao',
    zone: 'white',
    colorCode: 'white',
    position: [44.8, 1.5, 32.8],
    rotationY: Math.PI / 2,
    tools: ['Sikat Putih', 'Wiper Putih', 'Lap Alkohol'],
  },
  {
    id: 'sb-fg',
    label: 'Shadow Board FG',
    zone: 'fg',
    colorCode: 'green',
    position: [52.25, 1.5, 5.0],
    rotationY: Math.PI / 2,
    tools: ['Sapu Hijau', 'Pengki', 'Cutter Aman'],
  },
];

const RED_TAG_AREAS: RedTagAreaDef[] = [
  {
    id: 'rt-black',
    label: 'RED TAG · ZONA BLACK',
    zone: 'black',
    position: [10.6, 0, 33.0],
    size: [2.2, 1.8],
    items: [
      { tagCode: 'RT-01', item: 'Palet kayu retak (2 pcs)', reason: 'Risiko serpihan kayu di area pangan', date: '2026-12-26', pic: 'Gudang RM' },
      { tagCode: 'RT-02', item: 'Karung tepung tanpa label lot', reason: 'Status ketertelusuran belum jelas', date: '2026-12-27', pic: 'QC RM' },
    ],
  },
  {
    id: 'rt-grey',
    label: 'RED TAG · ZONA GREY',
    zone: 'grey',
    position: [30.6, 0, 2.2],
    size: [2.2, 1.8],
    items: [
      { tagCode: 'RT-03', item: 'Loyang penyok (4 pcs)', reason: 'Permukaan sulit dibersihkan', date: '2026-12-25', pic: 'Prod Roti' },
    ],
  },
  {
    id: 'rt-white',
    label: 'RED TAG · ZONA WHITE',
    zone: 'white',
    position: [38.2, 0, 3.0],
    size: [2.2, 1.8],
    items: [
      { tagCode: 'RT-04', item: 'Suction cup cadangan aus', reason: 'Menunggu disposal B3/anorganik', date: '2026-12-24', pic: 'Maintenance' },
    ],
  },
  {
    id: 'rt-fg',
    label: 'RED TAG · ZONA FG',
    zone: 'fg',
    position: [54.2, 0, 33.0],
    size: [2.2, 1.8],
    items: [
      { tagCode: 'RT-05', item: 'Karton luar penyok kena air', reason: 'Evaluasi repack oleh QA', date: '2026-12-27', pic: 'Gudang FG' },
    ],
  },
];

const LOCATION_LABELS: LocationLabelDef[] = [
  { id: 'loc-rma1', code: 'RM-A-01-01', area: 'Dry RM', position: [6.8, 2.6, 5.2] },
  { id: 'loc-rma2', code: 'RM-A-01-02', area: 'Dry RM', position: [6.8, 2.6, 8.8] },
  { id: 'loc-rma3', code: 'RM-A-01-03', area: 'Dry RM', position: [6.8, 2.6, 12.2] },
  { id: 'loc-rmc1', code: 'RM-C-01-01', area: 'Cold RM', position: [8.8, 2.5, 19.5] },
  { id: 'loc-rmp1', code: 'RM-P-01-01', area: 'Kemasan', position: [8.8, 2.5, 27.2] },
  { id: 'loc-fga1', code: 'FG-A-01-01', area: 'FG Ambient', position: [55.2, 2.6, 5.5] },
  { id: 'loc-fga2', code: 'FG-A-01-02', area: 'FG Ambient', position: [55.2, 2.6, 9.2] },
  { id: 'loc-fgf1', code: 'FG-F-01-01', area: 'FG Freezer', position: [55.2, 2.6, 22.8] },
];

const CLEANING_STATIONS: CleaningStationDef[] = [
  {
    id: 'cs-grey',
    label: 'Stasiun Cleaning Grey',
    zone: 'grey',
    colorCode: 'yellow',
    position: [15.8, 0, 33.4],
    rotationY: 0,
    equipment: ['Sink 2 Bak', 'Rak Tiris Kuning', 'Dispenser Sanitizer'],
  },
  {
    id: 'cs-filling',
    label: 'Stasiun Cleaning Filling',
    zone: 'filling',
    colorCode: 'blue',
    position: [34.8, 0, 34.8],
    rotationY: Math.PI,
    equipment: ['Sink Filling', 'Sabun Food-Grade', 'Sikat Biru'],
  },
  {
    id: 'cs-white',
    label: 'Stasiun Cleaning White',
    zone: 'white',
    colorCode: 'white',
    position: [48.2, 0, 33.4],
    rotationY: 0,
    equipment: ['Sink High Care', 'Alkohol 70%', 'Vakum Hepa'],
  },
  {
    id: 'cs-toilet',
    label: 'Stasiun Cleaning Toilet/Limbah',
    zone: 'black',
    colorCode: 'red',
    position: [6.8, 0, 38.2],
    rotationY: -Math.PI / 2,
    equipment: ['Pel Merah', 'Ember Limbah', 'APD Karet'],
  },
];

const SOP_BOARDS: VisualBoardDef[] = [
  {
    id: 'sop-roti-mix',
    title: 'SOP & OPL MIXING ROTI',
    subtitle: 'Takt 2,1 s · Suhu Adonan 26–28 °C',
    kind: 'sop',
    zone: 'grey',
    position: [18.5, 1.8, 0.2],
    rotationY: 0,
  },
  {
    id: 'sop-roti-opf',
    title: 'STANDAR KERJA OPF ROTI',
    subtitle: 'WIP Limit = 1 · Jidoka Stop',
    kind: 'opl',
    zone: 'grey',
    position: [26.5, 1.8, 0.2],
    rotationY: 0,
  },
  {
    id: 'sop-bakpao',
    title: 'SOP ENCRUSTING & STEAMER',
    subtitle: 'Takt 4,2 s · CCP-1b ≥ 85 °C',
    kind: 'sop',
    zone: 'grey',
    position: [30.0, 1.8, 29.35],
    rotationY: Math.PI,
  },
  {
    id: 'sop-filling',
    title: 'OPL CCP-2a & CCP-2b FILLING',
    subtitle: 'Masak ≥ 75 °C · Blast Chill ≤ 2 jam',
    kind: 'opl',
    zone: 'filling',
    position: [30.0, 1.8, 35.85],
    rotationY: Math.PI,
  },
  {
    id: 'sop-white',
    title: 'SOP METAL DETECTOR CCP-3',
    subtitle: 'Fe 1,5 · Non-Fe 2,0 · SUS 2,5 mm',
    kind: 'sop',
    zone: 'white',
    position: [48.0, 1.8, 0.2],
    rotationY: 0,
  },
  {
    id: 'cln-grey',
    title: 'JADWAL & CHECKLIST CLEANING',
    subtitle: 'Update Harian · Kode Warna Alat',
    kind: 'cleaning_schedule',
    zone: 'grey',
    position: [14.2, 1.8, 17.5],
    rotationY: Math.PI / 2,
  },
  {
    id: 'pm-board',
    title: 'PAPAN PM & KALIBRASI',
    subtitle: 'Probe · Logger · Metal Detector',
    kind: 'pm',
    zone: 'white',
    position: [36.25, 1.8, 16.5],
    rotationY: Math.PI / 2,
  },
];

const AUDIT_BOARDS: VisualBoardDef[] = [
  {
    id: 'audit-5s-main',
    title: 'PAPAN AUDIT 5S PABRIK',
    subtitle: 'Target Skor ≥ 80% · Shitsuke',
    kind: 'audit',
    zone: 'personnel',
    position: [44.8, 1.8, 38.6],
    rotationY: Math.PI / 2,
  },
  {
    id: 'tier-meeting',
    title: 'TIER MEETING BOARD',
    subtitle: 'SQDCM · KPI Harian & Andon',
    kind: 'tier_meeting',
    zone: 'personnel',
    position: [51.8, 1.8, 38.6],
    rotationY: -Math.PI / 2,
  },
];

const AUDIT_AREAS: FiveSAuditArea[] = [
  {
    id: 'area-black',
    name: 'Gudang RM & Dock (Black)',
    zone: 'black',
    cameraPreset: 'gudang',
    cameraPosition: [-8, 13, 24],
    cameraTarget: [7.5, 1.0, 14],
    criteria: [
      { id: 'bl-1', pillar: 'Seiri', text: 'Tidak ada palet rusak/bahan kedaluwarsa di luar zona karantina.' },
      { id: 'bl-2', pillar: 'Seiton', text: 'Semua palet berada di dalam marka biru & label FIFO/FEFO jelas.' },
      { id: 'bl-3', pillar: 'Seiso', text: 'Lantai epoxy bersih bebas tumpahan tepung, debu, & hama.' },
      { id: 'bl-4', pillar: 'Seiketsu', text: 'APAR, pintu darurat, dan bait station tidak terhalang.' },
      { id: 'bl-5', pillar: 'Shitsuke', text: 'Inspeksi penerimaan & log suhu cold storage terisi harian.' },
    ],
  },
  {
    id: 'area-roti',
    name: 'Lini Roti (Grey)',
    zone: 'grey',
    cameraPreset: 'roti',
    cameraPosition: [24, 10, 20],
    cameraTarget: [24, 1.0, 8.8],
    criteria: [
      { id: 'rt-1', pillar: 'Seiri', text: 'Tidak ada loyang penyok/alat tak terpakai di sekitar mesin.' },
      { id: 'rt-2', pillar: 'Seiton', text: 'Alat kebersihan kuning terpasang lengkap di shadow board.' },
      { id: 'rt-3', pillar: 'Seiso', text: 'Mesin bebas kerak adonan; status BERSIH terpasang.' },
      { id: 'rt-4', pillar: 'Seiketsu', text: 'Papan SOP & batas WIP=1 kanban terlihat jelas.' },
      { id: 'rt-5', pillar: 'Shitsuke', text: 'Operator memakai APD lengkap (hairnet, masker, boot).' },
    ],
  },
  {
    id: 'area-bakpao',
    name: 'Lini Bakpao & Filling (Grey)',
    zone: 'filling',
    cameraPreset: 'bakpao',
    cameraPosition: [28, 11, 39],
    cameraTarget: [28, 1.0, 26],
    criteria: [
      { id: 'bp-1', pillar: 'Seiri', text: 'Wadah filling kosong segera dikeluarkan lewat pass-box/wash room.' },
      { id: 'bp-2', pillar: 'Seiton', text: 'Alat dapur filling berkode biru terpisah dari alat grey kuning.' },
      { id: 'bp-3', pillar: 'Seiso', text: 'Drain lantai dapur filling bersih bebas sisa minyak/ayam.' },
      { id: 'bp-4', pillar: 'Seiketsu', text: 'Pintu dapur filling tertutup & checklist CCP-2a/2b aktif.' },
      { id: 'bp-5', pillar: 'Shitsuke', text: 'Tidak ada personel dapur filling keluar ke jalur bakpao.' },
    ],
  },
  {
    id: 'area-white',
    name: 'High Care (White Zone)',
    zone: 'white',
    cameraPreset: 'highcare',
    cameraPosition: [46, 12, 27],
    cameraTarget: [45.5, 1.0, 15],
    criteria: [
      { id: 'wh-1', pillar: 'Seiri', text: 'Reject bin metal detector terkunci & dikosongkan sesuai jadwal.' },
      { id: 'wh-2', pillar: 'Seiton', text: 'Alat putih khusus kontak produk tersimpan di shadow board.' },
      { id: 'wh-3', pillar: 'Seiso', text: 'Bebas remah roti di bawah slicer & conveyor HFFS.' },
      { id: 'wh-4', pillar: 'Seiketsu', text: 'Seluruh lampu LED bercover shatterproof & tekanan +15 Pa OK.' },
      { id: 'wh-5', pillar: 'Shitsuke', text: 'Test-piece CCP-3 dilakukan tepat waktu tiap 1 jam.' },
    ],
  },
  {
    id: 'area-fg',
    name: 'FG & Fasilitas Personel',
    zone: 'fg',
    cameraPreset: 'overview',
    cameraPosition: [59, 15, 38],
    cameraTarget: [50, 1.0, 24],
    criteria: [
      { id: 'fg-1', pillar: 'Seiri', text: 'Karton rusak ditempatkan di area Red Tag, bukan rak FG.' },
      { id: 'fg-2', pillar: 'Seiton', text: 'Palet FG tertata rapi di garis hijau dengan kode FEFO.' },
      { id: 'fg-3', pillar: 'Seiso', text: 'Lantai chiller/freezer bebas es berlebih & air genangan.' },
      { id: 'fg-4', pillar: 'Seiketsu', text: 'Pintu airlock menutup otomatis & wastafel sensor berfungsi.' },
      { id: 'fg-5', pillar: 'Shitsuke', text: 'Papan audit 5S & tier meeting ter-update.' },
    ],
  },
];

const VIOLATION_SEEDS: FiveSViolationSeed[] = [
  {
    id: 'viol-01',
    title: 'Alat kebersihan di luar Shadow Board',
    pillar: 'Seiton',
    zone: 'grey',
    position: [23.8, 0.3, 1.8],
    severity: 'minor',
    standardRef: '5S — Seiton (Rapi)',
    explanation:
      'Sapu kuning tergeletak di lantai di luar shadow board. Seharusnya digantung sesuai siluet untuk mencegah kontaminasi & mempercepat pencarian.',
    visualType: 'tool_out_of_board',
  },
  {
    id: 'viol-02',
    title: 'Palet RM melewati marka biru',
    pillar: 'Seiton',
    zone: 'black',
    position: [11.2, 0.25, 10.6],
    severity: 'major',
    standardRef: '5S — Seiton / FIFO',
    explanation:
      'Palet bahan baku menjorok ke jalur forklift kuning, berisiko tabrakan dan mengganggu jalur evakuasi.',
    visualType: 'pallet_outside_tape',
  },
  {
    id: 'viol-03',
    title: 'Pintu Airlock White terbuka / terganjal',
    pillar: 'GMP',
    zone: 'white',
    position: [41.9, 1.0, 35.6],
    severity: 'critical',
    standardRef: 'GMP — Tekanan Positif (+15 Pa)',
    explanation:
      'Pintu airlock terganjal menghilangkan gradien tekanan positif zona White (+15 Pa) sehingga udara kotor/serangga dapat masuk ke produk terbuka.',
    visualType: 'airlock_door_open',
  },
  {
    id: 'viol-04',
    title: 'Operator tanpa hairnet di zona Grey',
    pillar: 'GMP',
    zone: 'grey',
    position: [27.4, 1.65, 24.4],
    severity: 'critical',
    standardRef: 'GMP / CPPOB — Higiene Personel',
    explanation:
      'Rambut adalah bahaya fisik & mikrobiologis. Semua operator wajib memakai hairnet, masker, dan seragam bersih sebelum memasuki produksi.',
    visualType: 'worker_no_hairnet',
  },
  {
    id: 'viol-05',
    title: 'ILT terpasang tepat di atas jalur produk terbuka',
    pillar: 'GMP',
    zone: 'white',
    position: [43.5, 2.7, 9.2],
    severity: 'critical',
    standardRef: 'PRP — Pest Control (ISO/TS 22002-1)',
    explanation:
      'Insect Light Trap (ILT) tidak boleh berada di atas produk terbuka karena fragmen serangga bisa jatuh ke roti/bakpao.',
    visualType: 'ilt_over_product',
  },
  {
    id: 'viol-06',
    title: 'Wadah bahan tanpa label identitas & lot',
    pillar: 'Seiri',
    zone: 'filling',
    position: [32.2, 0.7, 31.2],
    severity: 'major',
    standardRef: 'OPRP-3 — Alergen & Traceability',
    explanation:
      'Wadah bumbu/isi di dapur filling tidak berlabel nama bahan, tanggal buka, dan status alergen. Berisiko salah pakai & gagal recall.',
    visualType: 'unlabeled_container',
  },
  {
    id: 'viol-07',
    title: 'APAR terhalang troli kosong',
    pillar: 'Seiketsu',
    zone: 'fg',
    position: [52.8, 0.6, 17.5],
    severity: 'major',
    standardRef: 'K3 & 5S — Seiketsu',
    explanation:
      'Akses ke Alat Pemadam Api Ringan (APAR) harus bebas hambatan minimal radius 1 m setiap saat.',
    visualType: 'blocked_apar',
  },
  {
    id: 'viol-08',
    title: 'Genangan air / tumpahan tepung di lantai',
    pillar: 'Seiso',
    zone: 'grey',
    position: [19.4, 0.06, 11.4],
    severity: 'minor',
    standardRef: '5S — Seiso (Resik)',
    explanation:
      'Tumpahan adonan/air berisiko terpeleset dan menjadi media tumbuh kapang/hama bila tidak segera dibersihkan.',
    visualType: 'spill_on_floor',
  },
];

export const FIVE_S_CONFIG: FiveSConfig = {
  floorTape: FLOOR_TAPE,
  shadowBoards: SHADOW_BOARDS,
  redTagAreas: RED_TAG_AREAS,
  locationLabels: LOCATION_LABELS,
  cleaningStations: CLEANING_STATIONS,
  sopBoards: SOP_BOARDS,
  auditBoards: AUDIT_BOARDS,
  auditAreas: AUDIT_AREAS,
  violationSeeds: VIOLATION_SEEDS,
};
