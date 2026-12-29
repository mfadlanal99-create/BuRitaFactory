import { useEffect } from 'react';
import { FactoryScene } from './scene/FactoryScene';
import { useBakeryStore } from './store';
import { AboutModal } from './ui/AboutModal';
import { AnalyticsModal } from './ui/AnalyticsModal';
import { Audit5SModal } from './ui/Audit5SModal';
import { DeviationsModal } from './ui/DeviationsModal';
import { GmpCheckModal } from './ui/GmpCheckModal';
import { HaccpCard } from './ui/HaccpCard';
import { HoverTooltip } from './ui/HoverTooltip';
import { InfoPanel } from './ui/InfoPanel';
import { KpiBar } from './ui/KpiBar';
import { LayerPanel } from './ui/LayerPanel';
import { Legend } from './ui/Legend';
import { Minimap } from './ui/Minimap';
import { PerfBadge } from './ui/PerfBadge';
import { SimControls } from './ui/SimControls';
import { TourPanel } from './ui/TourPanel';
import { TracePanel } from './ui/TracePanel';
import { ViolationGame } from './ui/ViolationGame';
import { YamazumiModal } from './ui/YamazumiModal';

export function App() {
  const toggleRunning = useBakeryStore((s) => s.toggleRunning);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code !== 'Space') return;
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)
      ) {
        return;
      }
      e.preventDefault();
      toggleRunning();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [toggleRunning]);

  return (
    <div className="app-root">
      {/* 3D WebGL viewport */}
      <div className="canvas-layer">
        <FactoryScene />
      </div>

      {/* Non-blocking HUD overlay */}
      <div className="hud-layer">
        <KpiBar />
        <LayerPanel />
        <InfoPanel />
        <HaccpCard />
        <ViolationGame />
        <TourPanel />
        <Legend />
        <PerfBadge />
        <SimControls />
        <Minimap />
        <HoverTooltip />

        {/* Modals */}
        <AnalyticsModal />
        <YamazumiModal />
        <DeviationsModal />
        <Audit5SModal />
        <TracePanel />
        <GmpCheckModal />
        <AboutModal />
      </div>
    </div>
  );
}

export default App;
