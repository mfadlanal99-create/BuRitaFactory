import { memo, useCallback, useRef } from 'react';
import type { ThreeEvent } from '@react-three/fiber';
import type * as THREE from 'three';
import { STATIONS } from '../../config/stations';
import { useBakeryStore } from '../../store';
import type { MachineType, Station, StationState } from '../../types';
import {
  BulkTrolleyMachine,
  DividerMachine,
  DoughSheeterMachine,
  EncrusterMachine,
  InterProoferMachine,
  MoulderMachine,
  PanningTableMachine,
  RounderMachine,
  SpiralMixerMachine,
  TrayTableMachine,
  WeighTableMachine,
  type MachineModelProps,
} from './BakeryPrepMachines';
import {
  BlastFreezerMachine,
  CoolingConveyorMachine,
  FinalProoferMachine,
  SpiralCoolerMachine,
  TunnelOvenMachine,
  TunnelSteamerMachine,
} from './ThermalMachines';
import {
  BlastChillerMachine,
  CartoningStationMachine,
  CheckweigherMachine,
  DepannerMachine,
  HffsMachine,
  JacketedKettleMachine,
  MetalDetectorMachine,
  PassBoxMachine,
  PrepTableMachine,
  SlicerMachine,
} from './PackagingFillingMachines';
import { InstancedTowerLamps, StationChrome } from './StationChrome';
import { ConveyorSegments } from './ConveyorSegments';
import { MergedStaticMachines } from './StaticMachineBatcher';
import { V2ProcessUpgrades } from './V2ProcessUpgrades';

function renderMachineModel(machineType: MachineType, props: MachineModelProps) {
  switch (machineType) {
    case 'weigh_table':
      return <WeighTableMachine {...props} />;
    case 'spiral_mixer':
      return <SpiralMixerMachine {...props} />;
    case 'bulk_trolley':
      return <BulkTrolleyMachine {...props} />;
    case 'divider':
      return <DividerMachine {...props} />;
    case 'rounder':
      return <RounderMachine {...props} />;
    case 'inter_proofer':
      return <InterProoferMachine {...props} />;
    case 'moulder':
      return <MoulderMachine {...props} />;
    case 'panning_table':
      return <PanningTableMachine {...props} />;
    case 'final_proofer':
      return <FinalProoferMachine {...props} />;
    case 'tunnel_oven':
      return <TunnelOvenMachine {...props} />;
    case 'depanner':
      return <DepannerMachine {...props} />;
    case 'spiral_cooler':
      return <SpiralCoolerMachine {...props} />;
    case 'slicer':
      return <SlicerMachine {...props} />;
    case 'hffs':
      return <HffsMachine {...props} />;
    case 'metal_detector':
      return <MetalDetectorMachine {...props} />;
    case 'checkweigher':
      return <CheckweigherMachine {...props} />;
    case 'cartoning_station':
      return <CartoningStationMachine {...props} />;
    case 'dough_sheeter':
      return <DoughSheeterMachine {...props} />;
    case 'encruster':
      return <EncrusterMachine {...props} />;
    case 'tray_table':
      return <TrayTableMachine {...props} />;
    case 'bakpao_proofer':
      return <FinalProoferMachine {...props} />;
    case 'tunnel_steamer':
      return <TunnelSteamerMachine {...props} />;
    case 'cooling_conveyor':
      return <CoolingConveyorMachine {...props} />;
    case 'blast_freezer':
      return <BlastFreezerMachine {...props} />;
    case 'prep_table':
      return <PrepTableMachine {...props} />;
    case 'jacketed_kettle':
      return <JacketedKettleMachine {...props} />;
    case 'blast_chiller':
      return <BlastChillerMachine {...props} />;
    case 'pass_box':
      return <PassBoxMachine {...props} />;
  }
}

const StationNode = memo(function StationNode({ station }: { station: Station }) {
  const state: StationState =
    useBakeryStore((s) => s.simSnapshot?.stations[station.id]?.state) ?? 'running';
  const cleanStatus = useBakeryStore(
    (s) => s.simSnapshot?.stations[station.id]?.cleanStatus
  );
  const isClean = cleanStatus
    ? cleanStatus === 'clean'
    : station.isCleanByDefault !== false;
  const showLabels = useBakeryStore((s) => s.layers.labels);
  const cutaway = useBakeryStore((s) => s.cutaway);
  const isHovered = useBakeryStore((s) => s.hoveredStationId === station.id);
  const isSelected = useBakeryStore((s) => s.selectedStationId === station.id);
  const selectStation = useBakeryStore((s) => s.selectStation);
  const setHoveredStation = useBakeryStore((s) => s.setHoveredStation);

  const handleClick = useCallback(
    (e: ThreeEvent<MouseEvent>) => {
      e.stopPropagation();
      selectStation(station.id);
    },
    [selectStation, station.id]
  );

  const handlePointerOver = useCallback(
    (e: ThreeEvent<PointerEvent>) => {
      e.stopPropagation();
      setHoveredStation(station.id);
      document.body.style.cursor = 'pointer';
    },
    [setHoveredStation, station.id]
  );

  const handlePointerOut = useCallback(
    (e: ThreeEvent<PointerEvent>) => {
      e.stopPropagation();
      setHoveredStation(null);
      document.body.style.cursor = 'auto';
    },
    [setHoveredStation]
  );

  return (
    <group
      name={`station-${station.id}`}
      position={station.position}
      rotation={[0, station.rotationY ?? 0, 0]}
      onClick={handleClick}
      onPointerOver={handlePointerOver}
      onPointerOut={handlePointerOut}
    >
      {renderMachineModel(station.machineType, { station, state, cutaway })}
      <StationChrome
        station={station}
        state={state}
        isClean={isClean}
        showLabels={showLabels}
        isHovered={isHovered}
        isSelected={isSelected}
      />
    </group>
  );
});

/**
 * Renders all 33 procedural bakery production machines plus connecting conveyors
 * derived from ROUTE_SEGMENTS. Static machine sub-parts are merged by material
 * via MergedStaticMachines and tower light lamps are instanced in 1 draw call.
 */
export const MachinesLayer = memo(function MachinesLayer() {
  const stationsRootRef = useRef<THREE.Group>(null);
  const cutaway = useBakeryStore((s) => s.cutaway);

  return (
    <group name="machines-layer">
      <ConveyorSegments />
      <InstancedTowerLamps />
      <group ref={stationsRootRef} name="stations-source">
        {STATIONS.map((station) => (
          <StationNode key={station.id} station={station} />
        ))}
      </group>
      <MergedStaticMachines sourceRef={stationsRootRef} rebuildKey={cutaway} />
      <V2ProcessUpgrades />
    </group>
  );
});
