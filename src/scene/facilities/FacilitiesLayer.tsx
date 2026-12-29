import { CrossoverBridges } from './CrossoverBridges';
import { DrainsAndPest } from './DrainsAndPest';
import { ExteriorSite } from './ExteriorSite';
import { HvacAndElectrical } from './HvacAndElectrical';
import { HygieneAndSafety } from './HygieneAndSafety';
import { InteriorRooms } from './InteriorRooms';
import { StorageRacks } from './StorageRacks';
import { UtilitiesAndPipes } from './UtilitiesAndPipes';

export function FacilitiesLayer() {
  return (
    <group name="facilities-layer">
      <ExteriorSite />
      <InteriorRooms />
      <DrainsAndPest />
      <HygieneAndSafety />
      <UtilitiesAndPipes />
      <HvacAndElectrical />
      <StorageRacks />
      <CrossoverBridges />
    </group>
  );
}
