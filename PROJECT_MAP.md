# PROJECT_MAP.md — Bakery 3D Interactive Digital Twin

Config-driven 3D Digital Twin Pabrik Roti & Bakpao Semi-Otomatis (One Piece Flow + GMP + HACCP + 5S).
Skala: **1 unit = 1 meter**. Sumbu: **+X = barat → timur (arah aliran)**, **+Z = utara → selatan**, **Y = atas**.
Luas bangunan: **60 m × 44 m** (hall produksi Z `0..36`, strip personel & TPS Z `36..44`, utilitas luar selatan Z `45..51`).

---

## Struktur Folder & Tanggung Jawab

```
bakery-twin/
├── index.html                  # Bahasa Indonesia (lang="id"), Google Font Inter
├── package.json                # React 19, R3F 9, Drei 10, Three 0.188, Zustand, Recharts, Lucide
├── PROJECT_MAP.md              # Peta arsitektur ini
└── src/
    ├── index.css               # Design system light-industrial (CSS variables, panel, button, badge, modal, table)
    ├── main.tsx                # Entry point React DOM
    ├── App.tsx                 # Placeholder (Wave 2 UI/Scene agent mengintegrasikan Canvas + HUD)
    ├── types.ts                # Seluruh interface TypeScript bersama
    ├── store.ts                # Zustand global state + persistence localStorage untuk Audit 5S
    ├── config/                 # SOURCE OF TRUTH (config-driven)
    │   ├── constants.ts        # Dimensi, takt/demand default, ECONOMICS_DEFAULTS, DEMAND_LIMITS, palette hex, label status Bahasa Indonesia
    │   ├── layout.ts           # ZONES, WALLS (dengan openings/pintu), ROOM_LABELS, WALL_AABBS, CAMERA_PRESETS, TOUR_STOPS (11 stops)
    │   ├── stations.ts         # STATIONS (33 stasiun: R1–R17, B1–B11 termasuk B9a/B9b, F1–F4; size=[lengthX, widthZ, heightY]), STATION_BY_ID
    │   ├── routes.ts           # ROUTE_CONFIG (urutan proses, ROUTE_SEGMENTS conveyor, WORKERS ber-APD)
    │   ├── haccp.ts            # HACCP_POINTS (CCP-1, CCP-1b, CCP-2a, CCP-2b, CCP-3, OPRP-1..3), HACCP_BY_ID
    │   ├── fiveS.ts            # FIVE_S_CONFIG (floorTape, shadowBoards, redTagAreas, locationLabels, cleaningStations, boards, auditAreas, violationSeeds)
    │   └── facilities.ts       # FACILITY_CONFIG (drains, ilts, baitStations, sinks, eyewashes, APAR, hydrant, emergencyDoors, P3K, utilityPipes, airlocks, flowPaths, airPressureArrows, equipmentUnits, storageRacks)
    │
    │  ── WAVE 2 (direncanakan, dikerjakan worker masing-masing) ──
    ├── scene/
    │   ├── Building.tsx        # Lantai epoxy, coving, dinding sandwich panel + bukaan, plafon + lampu LED bercover, cutaway
    │   ├── Zones.tsx           # Overlay warna zona higiene + label lantai
    │   ├── machines/           # Komponen mesin prosedural per MachineType + e-stop + papan kode aset + lampu tower
    │   ├── facilities/         # Drains, ILT, BaitStation, Airlock fixtures, APAR/hydrant/eyewash/P3K, pipa utilitas, rak gudang
    │   ├── fiveS/              # FloorTape, ShadowBoard, RedTagArea, LocationLabel, CleaningStation, VisualBoard, ViolationSeeds
    │   ├── flows/              # Animated FlowArrows (material/cooked/personnel/waste) + AirPressureArrows
    │   ├── products/           # InstancedProducts bergerak sepanjang waypoints + trace line highlight
    │   ├── HaccpBadges.tsx     # Badge melayang CCP/OPRP (hijau/kuning/merah berdenyut)
    │   ├── Workers.tsx         # Operator low-poly ber-APD
    │   ├── CameraRig.tsx       # OrbitControls, transisi CameraPreset/customCameraTarget, Walk mode (PointerLock + WASD + WALL_AABBS collision)
    │   └── FactoryScene.tsx    # Orkestrator Canvas R3F + pencahayaan + Environment + hook sim engine
    ├── sim/
    │   ├── rng.ts              # mulberry32 seeded RNG
    │   ├── engine.ts           # Fixed-tick discrete-event / pull OPF simulator (WIP limit=1)
    │   ├── kpi.ts              # Kalkulasi OEE, throughput, lead time, WIP, Yamazumi, bottleneck
    │   ├── deviations.ts       # Trigger deviasi CCP (oven_temp_drop, steam_pressure_drop, metal_contamination, filling_cooling_fail) + jidoka
    │   ├── gmpCheck.ts         # Cek persilangan geometris segmen flowPaths (return GmpCheckResult)
    │   ├── audio.ts            # (v2) Web Audio API sintetis untuk andon alarm, reject pulse, & ambient pabrik (muted default)
    │   └── reportExport.ts     # (v2) Ekspor laporan KPI/HACCP/5S/finansial (CSV / JSON / ringkasan eksekutif)
    └── ui/
        ├── KpiBar.tsx          # Bar KPI atas + alarm andon
        ├── LayerPanel.tsx      # Toggle layer GMP/5S/HACCP/utilitas + tombol Cek Persilangan + Cutaway
        ├── SimControls.tsx     # Play/Pause, speed ×1/10/60/300, Reset, skenario, Walk mode, CameraPreset selector
        ├── InfoPanel.tsx       # Drawer kanan saat klik stasiun (spesifikasi, live params, OEE, override op/CT, SOP, PM, cleaning)
        ├── HaccpCard.tsx       # Kartu HACCP saat klik badge CCP/OPRP + grafik 60 mnt (recharts)
        ├── YamazumiModal.tsx   # Grafik Yamazumi per stasiun vs garis takt
        ├── DeviationsModal.tsx # Tombol simulasi deviasi CCP + tabel log deviasi
        ├── Audit5SModal.tsx    # Checklist 5 area × 5 kriteria (0–4), radar chart (recharts), localStorage
        ├── ViolationGame.tsx   # Mode "Temukan Pelanggaran" 5S/GMP
        ├── TourPanel.tsx       # Guided Tour 11 stop Bahasa Indonesia
        ├── TracePanel.tsx      # Panel ketertelusuran produk (riwayat stasiun + pembacaan CCP + lot)
        ├── GmpCheckModal.tsx   # Hasil validasi persilangan alur
        ├── Minimap.tsx         # Minimap 2D top-down + status stasiun + indikator area 5S < 70%
        ├── Legend.tsx          # Legenda warna zona, marka lantai, kode warna alat, status mesin
        ├── AboutModal.tsx      # Rujukan CPPOB / SNI CXC 1-1969:2021 / ISO 22000 / Halal + disclaimer HACCP
        ├── AnalyticsModal.tsx  # (v2) Executive Analytics & Export modal (tren KPI, utilitas, finansial, saran bottleneck)
        └── HoverTooltip.tsx    # (v2) Tooltip cepat saat hover stasiun 3D
```

---

## Ringkasan Kontrak Ekspor Utama

### `src/types.ts`
- Spasial & Bangunan: `Vec2`, `Vec3`, `BoxBounds2D`, `ZoneId`, `ZoneDef`, `WallSegmentDef`, `WallOpeningDef`, `RoomLabelDef`
- Stasiun & Produk: `StationLine`, `StationZone`, `StationKind`, `StationState`, `MachineType`, `ProductVisualType`, `Station`, `StationRuntime`, `Piece`, `TraceEvent`
- Simulasi & KPI: `SimScenario`, `SimSpeed`, `DeviationType`, `DeviationEvent`, `LineKpi`, `KpiSnapshot`, `YamazumiEntry`, `UtilityTelemetry`, `FinancialSnapshot`, `SimHistoryPoint`, `BottleneckAdvice`, `SimSnapshot` (dengan field opsional v2: `utilities`, `financials`, `historySeries`, `bottleneckAdvice`, `lastRejectPulseSec`)
- Routing & Pekerja: `RouteSegmentDef`, `WorkerDef`, `RouteConfig`
- HACCP: `HaccpId`, `HaccpStatus`, `HaccpPoint`
- 5S: `ToolColorCode`, `FloorTapeColor`, `FloorTapeDef`, `ShadowBoardDef`, `RedTagAreaDef`, `LocationLabelDef`, `CleaningStationDef`, `VisualBoardDef`, `FiveSAuditCriterion`, `FiveSAuditArea`, `FiveSViolationSeed`, `FiveSConfig`
- Fasilitas & GMP: `FlowType`, `UtilityType`, `DrainDef`, `IltDef`, `BaitStationDef`, `HygieneFixtureDef`, `SafetyItemDef`, `UtilityPipeDef`, `AirlockDef`, `FlowPathDef`, `AirPressureArrowDef`, `UtilityEquipmentDef`, `StorageRackDef`, `FacilityConfig`, `GmpConflict`, `GmpCheckResult`
- Kamera & UI: `CameraPresetId`, `CameraPreset`, `TourStop`, `LayerVisibility`, `ActiveModal` (termasuk `'analytics'`)

### `src/config/constants.ts` (v2 additions)
- `ECONOMICS_DEFAULTS`: harga jual unit (`unitPriceRotiIdr`, `unitPriceBakpaoIdr`), HPP/scrap (`unitCogsRotiIdr`, `unitCogsBakpaoIdr`), tarif listrik (`electricityTariffIdrPerKwh`)
- `DEMAND_LIMITS`: batas slider demand per shift (`rotiMin/Max/Step`, `bakpaoMin/Max/Step`)

### `src/store.ts`
- Hook utama: `useBakeryStore`
- Konstanta default: `DEFAULT_LAYERS`
- Key state penting: `layers`, `cutaway`, `activeCameraPreset`, `customCameraTarget`, `cameraTransitionNonce`, `walkMode`, `showcaseMode`, `selectedStationId`, `hoveredStationId`, `selectedHaccpId`, `selectedPieceId`, `tracedPieceHistory`, `stationSearchQuery`, `running`, `speed`, `scenario`, `demandRoti`, `demandBakpao`, `simTimeSec`, `resetCounter`, `operatorOverrides`, `cycleTimeOverrides`, `simSnapshot`, `soundEnabled`, `activeDeviations`, `deviationLog`, `pendingDeviationTrigger`, `gmpCheckResult`, `activeModal`, `tourStopIndex`, `layerPanelOpen`, `auditScores`, `violationGameActive`, `foundViolationIds`
- Aturan interaksi v2: `showcaseMode` dan `walkMode` saling menonaktifkan (`setCameraPreset` & `flyToCamera` juga mematikan `showcaseMode`); `soundEnabled` default `false` (muted); `triggerReset()` mempertahankan `demandRoti` & `demandBakpao` agar skenario demand kustom dapat diulang dari t=0.
- Integrasi engine → store: panggil `setSimSnapshot(snapshot)` (throttled ~5–10 Hz agar UI tetap ≥50 fps), dengarkan `pendingDeviationTrigger`, lalu panggil `clearPendingDeviation()` dan `setDeviationsState(active, log)`.

### Koordinat Kunci (untuk konsistensi lintas modul)
- **Kill-step wall**: `X = 36` (`R10` tunnel oven `X: 30.5..41.5, Z=8.8`; `B7` tunnel steamer `X: 31.2..40.8, Z=23.0`)
- **Dapur Filling**: `X: 24..36, Z: 29.5..36` (pass-box `F4` di `X=25.4, Z=29.5`)
- **Airlock Grey**: `X: 19.6..24.0, Z: 36..44` (exit `X=21.7, Z=36`)
- **Airlock Filling**: `X: 25.0..29.2, Z: 36..44` (exit `X=27.3, Z=36`)
- **Airlock White**: `X: 39.6..44.6, Z: 36..44` (exit `X=42.1, Z=36`)
- **TPS Limbah (SW)**: `X: 0..8, Z: 36..44` (pintu selatan `X=3..5.4, Z=44`)
- **Utilitas luar selatan**: `X: 12..56, Z: 45..51`
