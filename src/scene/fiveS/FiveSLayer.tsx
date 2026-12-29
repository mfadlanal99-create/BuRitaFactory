import { FiveSObjects } from './FiveSObjects';
import { FloorTape } from './FloorTape';
import { ViolationSeeds } from './ViolationSeeds';

export function FiveSLayer() {
  return (
    <group name="five-s-layer">
      <FloorTape />
      <FiveSObjects />
      <ViolationSeeds />
    </group>
  );
}
