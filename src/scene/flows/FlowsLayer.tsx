import { AirPressureArrows } from './AirPressureArrows';
import { FlowArrows } from './FlowArrows';
import { LogisticsFlowSystem } from './LogisticsFlowSystem';

export function FlowsLayer() {
  return (
    <group name="flows-layer">
      <FlowArrows />
      <AirPressureArrows />
      <LogisticsFlowSystem />
    </group>
  );
}
