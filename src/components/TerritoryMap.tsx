import { BatteryMedium, Route, Signal } from 'lucide-react';
import type { Employee } from '../types/ops';

interface TerritoryMapProps {
  employee: Employee;
  heightClass?: string;
  showTeamPins?: boolean;
}

export function TerritoryMap({
  employee,
  heightClass = 'h-52',
  showTeamPins = true,
}: TerritoryMapProps) {
  const isBlocked = employee.status === 'geo-mismatch' || !employee.gpsEnabled;
  const isLeave = employee.status === 'on-leave';
  const pinColor = isBlocked ? '#BA1A1A' : isLeave ? '#96286E' : '#C2410C';
  const fenceColor = isBlocked ? '#BA1A1A' : '#96286E';

  return (
    <div className="rounded-md border border-light-outline-variant bg-light-surface-container-low overflow-hidden">
      <div className="px-3.5 py-2 border-b border-light-outline-variant bg-light-surface-container-lowest flex items-center justify-between gap-2">
        <span className="font-mono text-mono-sm text-light-on-surface tabular-nums">
          {employee.gpsEnabled ? employee.coords : 'GPS Disabled · Locked'}
        </span>
        <span className="font-label text-label-sm text-light-on-surface-variant whitespace-nowrap">
          {employee.gpsEnabled ? employee.ping : 'Lock Active'}
        </span>
      </div>

      <div className={`relative w-full ${heightClass} bg-light-surface-dim`}>
        <svg
          viewBox="0 0 420 200"
          className="w-full h-full block"
          role="img"
          aria-label={`Live GPS territory map for ${employee.name}`}
        >
          <rect width="420" height="200" fill="#FAF4EF" />
          <path
            d="M0 45 H420 M0 105 H420 M0 160 H420 M75 0 V200 M185 0 V200 M310 0 V200"
            stroke="#E5D9CF"
            strokeWidth="1.5"
          />
          <path
            d="M20 180 Q 140 120 220 105 T 390 40"
            fill="none"
            stroke="#DFCCC0"
            strokeWidth="6"
            strokeLinecap="round"
          />
          <path d="M40 25 L 185 105 L 330 165" fill="none" stroke="#EBDCD0" strokeWidth="4" />

          {/* Geo-Fence Perimeter Circle */}
          <circle
            cx={employee.pinX}
            cy={employee.pinY}
            r="46"
            fill={fenceColor}
            fillOpacity="0.08"
            stroke={fenceColor}
            strokeWidth="1.5"
            strokeDasharray="4 3"
          />

          {/* Active Beat Route Polyline */}
          <path
            d={employee.routePath}
            fill="none"
            stroke={fenceColor}
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />

          {/* Secondary Team Pins */}
          {showTeamPins && (
            <>
              <circle cx="110" cy="62" r="5" fill="#5A4B42" stroke="#FFFFFF" strokeWidth="1.5" />
              <circle cx="325" cy="138" r="5" fill="#5A4B42" stroke="#FFFFFF" strokeWidth="1.5" />
            </>
          )}

          {/* Active Selected Employee Pin */}
          <g transform={`translate(${employee.pinX}, ${employee.pinY})`}>
            <circle cx="0" cy="0" r="14" fill={pinColor} fillOpacity="0.18" />
            <circle cx="0" cy="0" r="7" fill={pinColor} stroke="#FFFFFF" strokeWidth="2" />
          </g>
        </svg>

        {/* Floating Telemetry Strip */}
        <div className="absolute bottom-2.5 left-2.5 right-2.5 px-3 py-2 rounded-sm bg-light-surface-container-lowest border border-light-outline-variant flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 min-w-0">
            <Route className="w-3.5 h-3.5 text-light-secondary shrink-0" aria-hidden="true" />
            <span className="font-mono text-mono-sm text-light-on-surface tabular-nums truncate">
              {employee.distanceKm.toFixed(1)} km today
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
