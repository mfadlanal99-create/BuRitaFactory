import { AirPressureArrows } from './AirPressureArrows';
import { FlowArrows } from './FlowArrows';

export function FlowsLayer() {
  return (
    <group name="flows-layer">
      <FlowArrows />
      <AirPressureArrows />
    </group>
  );
}
