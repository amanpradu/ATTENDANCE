import { BatteryMedium, Radio, Route, ShieldAlert, ShieldCheck, Signal } from 'lucide-react';
import type { Employee } from '../types/ops';
import { LiveMapCanvas } from './LiveMapCanvas';

interface TerritoryMapProps {
  employee: Employee;
  heightClass?: string;
  showTeamPins?: boolean;
}

export function TerritoryMap({
  employee,
  heightClass = 'h-56',
}: TerritoryMapProps) {
  const geofenceOutside = employee.geofenceStatus === 'outside';
  const geofenceInside = employee.geofenceStatus === 'inside';

  return (
    <div className="rounded-md border border-light-outline-variant bg-light-surface-container-low overflow-hidden">
      <div className="px-3.5 py-2 border-b border-light-outline-variant bg-light-surface-container-lowest flex flex-wrap items-center justify-between gap-2">
        <span className="font-mono text-mono-sm text-light-on-surface tabular-nums truncate">
          {employee.gpsEnabled ? employee.coords : 'GPS Disabled · Locked'}
        </span>
        <div className="flex items-center gap-2 shrink-0">
          {employee.isTrackingLive && employee.gpsEnabled && (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-sm bg-success-container text-on-success-container font-label text-label-sm">
              <Radio className="w-3 h-3" aria-hidden="true" />
              <span>Live</span>
            </span>
          )}
          {geofenceOutside && (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-sm bg-light-error-container text-light-on-error-container font-label text-label-sm">
              <ShieldAlert className="w-3 h-3" aria-hidden="true" />
              <span>Outside Geofence</span>
            </span>
          )}
          {geofenceInside && (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-sm bg-success-container text-on-success-container font-label text-label-sm">
              <ShieldCheck className="w-3 h-3" aria-hidden="true" />
              <span>In Zone</span>
            </span>
          )}
          <span className="font-label text-label-sm text-light-on-surface-variant whitespace-nowrap">
            {employee.gpsEnabled ? employee.ping : 'Lock Active'}
          </span>
        </div>
      </div>

      <div className="relative w-full bg-light-surface-dim">
        <LiveMapCanvas
          employees={[employee]}
          selectedEmp={employee}
          showRoutes={true}
          heightClass={heightClass}
          interactive={false}
        />

        {/* Telemetry Footer Strip */}
        <div className="px-3 py-2 bg-light-surface-container-lowest border-t border-light-outline-variant flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 min-w-0">
            <Route className="w-3.5 h-3.5 text-light-secondary shrink-0" aria-hidden="true" />
            <span className="font-mono text-mono-sm text-light-on-surface tabular-nums truncate">
              {employee.distanceKm.toFixed(2)} km today
              {employee.gpsTrail && employee.gpsTrail.length > 0
                ? ` · ${employee.gpsTrail.length} GPS pts`
                : ''}
            </span>
          </div>
          <div className="flex items-center gap-3 shrink-0">
            <span className="flex items-center gap-1 font-mono text-mono-sm text-light-on-surface-variant tabular-nums">
              <BatteryMedium
                className={`w-3.5 h-3.5 ${employee.status === 'geo-mismatch' ? 'text-light-error' : 'text-success'}`}
                aria-hidden="true"
              />
              <span>{employee.battery}</span>
            </span>
            <span className="flex items-center gap-1 font-mono text-mono-sm text-light-on-surface-variant">
              <Signal className="w-3.5 h-3.5 text-light-secondary" aria-hidden="true" />
              <span>{employee.signal}</span>
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
