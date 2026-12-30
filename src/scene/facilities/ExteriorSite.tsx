import { CampusSupportFacilities } from './CampusSupportFacilities';
import { SiteFlagPlaza } from './site/FlagPlaza';
import { SiteGates } from './site/Gates';
import { SiteLandscape } from './site/Landscape';
import { SiteParking } from './site/Parking';
import { SiteRoads } from './site/Roads';

/**
 * Modular 2.4 ha International Factory Campus Site (Masterplan v2).
 * Single coordinate source: src/config/masterplan.ts
 */
export function ExteriorSite() {
  return (
    <group name="exterior-site-v2">
      <SiteLandscape />
      <SiteRoads />
      <SiteGates />
      <SiteParking />
      <SiteFlagPlaza />
      <CampusSupportFacilities />
    </group>
  );
}
