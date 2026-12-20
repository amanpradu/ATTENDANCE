import { useState } from 'react';
import { BatteryMedium, BellRing, Plus, Route, Signal } from 'lucide-react';
import type { Employee } from '../types/ops';

interface LiveGpsViewProps {
  employees: Employee[];
  selectedEmpId: string;
  onSelectEmp: (id: string) => void;
  onPingGpsPrompt: (emp: Employee) => void;
  onOpenTaskModal: () => void;
}

export function LiveGpsView({
  employees,
  selectedEmpId,
  onSelectEmp,
  onPingGpsPrompt,
  onOpenTaskModal,
}: LiveGpsViewProps) {
  const [territoryFilter, setTerritoryFilter] = useState<string>('All');
  const [showRoutes, setShowRoutes] = useState(true);

  const territories = ['All', 'North', 'West', 'Central', 'South', 'East'];
  const visible = employees.filter(
    (emp) => territoryFilter === 'All' || emp.territory === territoryFilter
  );
  const selected = employees.find((e) => e.id === selectedEmpId) ?? employees[0];

  if (!selected) {
    return (
      <div className="rounded-md bg-light-surface-container-lowest border border-dashed border-light-outline-variant p-12 text-center">
        <h2 className="font-headline text-headline-md text-light-on-surface">No Live GPS Pins Yet</h2>
        <p className="font-body text-body-md text-light-on-surface-variant mt-1">
          Add field employees from the Employees section to view live territory pins, routes, and geo-fence perimeter tracking.
        </p>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
      {/* Fleet Map */}
      <section className="xl:col-span-8 rounded-md bg-light-surface-container-lowest border border-light-outline-variant p-5 flex flex-col gap-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="font-headline text-headline-md text-light-on-surface">
              Territory Fleet GPS Map
            </h2>
            <p className="font-body text-body-md text-light-on-surface-variant">
              Click any pin to inspect telemetry, geo-fence lock status, and active route.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setShowRoutes((prev) => !prev)}
            className={`px-3 py-1.5 rounded-sm border font-label text-label-sm whitespace-nowrap ${
              showRoutes
                ? 'bg-light-secondary-container border-light-secondary/40 text-light-on-secondary-container'
                : 'bg-light-surface border-light-outline-variant text-light-on-surface-variant'
            }`}
          >
            {showRoutes ? 'Hide Beat Routes' : 'Show Beat Routes'}
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Filter territory">
          {territories.map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setTerritoryFilter(t)}
              className={`px-2.5 py-1 rounded-sm font-label text-label-sm ${
                territoryFilter === t
                  ? 'bg-light-primary text-light-on-primary'
                  : 'bg-light-surface-container-low text-light-on-surface-variant hover:text-light-on-surface'
              }`}
            >
              {t}
            </button>
          ))}
        </div>

        <div className="rounded-md border border-light-outline-variant bg-light-surface-dim overflow-hidden">
          <svg
            viewBox="0 0 420 215"
            className="w-full h-[360px] block"
            role="img"
            aria-label="Fleet-wide GPS territory map"
          >
            <rect width="420" height="215" fill="#FAF4EF" />
            <path
              d="M0 45 H420 M0 105 H420 M0 165 H420 M75 0 V215 M185 0 V215 M310 0 V215"
              stroke="#E5D9CF"
              strokeWidth="1.5"
            />
            <path
              d="M15 190 Q 140 120 220 105 T 400 35"
              fill="none"
              stroke="#DFCCC0"
              strokeWidth="6"
              strokeLinecap="round"
            />
            <path d="M40 20 L 185 105 L 340 185" fill="none" stroke="#EBDCD0" strokeWidth="4" />

            {/* Zone Labels */}
            <text x="20" y="28" fill="#5A4B42" fontSize="9" fontWeight="600" opacity="0.65">
              NORTH PHARMA
            </text>
            <text x="20" y="195" fill="#5A4B42" fontSize="9" fontWeight="600" opacity="0.65">
              WEST RETAIL
            </text>
            <text x="310" y="198" fill="#5A4B42" fontSize="9" fontWeight="600" opacity="0.65">
              SOUTH INDUSTRIAL
            </text>

            {/* Beat Routes */}
            {showRoutes &&
              visible.map((emp) => (
                <path
                  key={`route-${emp.id}`}
                  d={emp.routePath}
                  fill="none"
                  stroke={emp.status === 'geo-mismatch' || !emp.gpsEnabled ? '#BA1A1A' : '#96286E'}
                  strokeWidth={emp.id === selected.id ? 2.5 : 1.5}
                  strokeOpacity={emp.id === selected.id ? 0.95 : 0.45}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              ))}

            {/* Selected Geofence */}
            <circle
              cx={selected.pinX}
              cy={selected.pinY}
              r="38"
              fill={selected.status === 'geo-mismatch' || !selected.gpsEnabled ? '#BA1A1A' : '#96286E'}
              fillOpacity="0.09"
              stroke={selected.status === 'geo-mismatch' || !selected.gpsEnabled ? '#BA1A1A' : '#96286E'}
              strokeWidth="1.5"
              strokeDasharray="4 3"
            />

            {/* All Visible Pins */}
            {visible.map((emp) => {
              const isSelected = emp.id === selected.id;
              const isBlocked = emp.status === 'geo-mismatch' || !emp.gpsEnabled;
              const fill = isBlocked
                ? '#BA1A1A'
                : emp.status === 'on-leave'
                  ? '#96286E'
                  : emp.status === 'late'
                    ? '#B45309'
                    : '#C2410C';

              return (
                <g
                  key={emp.id}
                  transform={`translate(${emp.pinX}, ${emp.pinY})`}
                  onClick={() => onSelectEmp(emp.id)}
                  className="cursor-pointer"
                >
                  {isSelected && <circle cx="0" cy="0" r="15" fill={fill} fillOpacity="0.2" />}
                  <circle
                    cx="0"
                    cy="0"
                    r={isSelected ? 7.5 : 5.5}
                    fill={fill}
                    stroke="#FFFFFF"
                    strokeWidth="2"
                  />
                  <rect
                    x="10"
                    y="-9"
                    width="58"
                    height="16"
                    rx="4"
                    fill="#FFFFFF"
                    fillOpacity="0.94"
                    stroke="#E5D9CF"
                    strokeWidth="1"
                  />
                  <text x="15" y="2" fill="#1B1410" fontSize="8" fontWeight="600">
                    {emp.name.split(' ')[0]}
                  </text>
                </g>
              );
            })}
          </svg>
        </div>

        {/* Rep Legend Strip */}
        <div className="flex flex-wrap items-center gap-4 text-label-sm font-label text-light-on-surface-variant">
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-light-primary" /> On Duty
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-warning" /> Late Check-In
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-light-secondary" /> On Leave
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-light-error" /> Geo-Alert / GPS Off
          </span>
        </div>
      </section>

      {/* Fleet Inspector Rail */}
      <aside className="xl:col-span-4 rounded-md bg-light-surface-container-lowest border border-light-outline-variant p-5 flex flex-col gap-4">
        <div className="border-b border-light-outline-variant pb-3">
          <span className="font-label text-label-sm text-light-secondary block mb-0.5">
            Selected Rep Telemetry
          </span>
          <h3 className="font-headline text-headline-md text-light-on-surface">{selected.name}</h3>
          <p className="font-body text-body-md text-light-on-surface-variant">{selected.role}</p>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div className="p-3 rounded-sm bg-light-surface-container-low border border-light-outline-variant">
            <span className="font-label text-label-sm text-light-on-surface-variant block">
              Distance Today
            </span>
            <span className="inline-flex items-center gap-1 font-mono text-mono-md text-light-on-surface tabular-nums mt-0.5">
              <Route className="w-3.5 h-3.5 text-light-secondary" />
              {selected.distanceKm.toFixed(1)} km
            </span>
          </div>
          <div className="p-3 rounded-sm bg-light-surface-container-low border border-light-outline-variant">
            <span className="font-label text-label-sm text-light-on-surface-variant block">
              Battery &amp; Signal
            </span>
            <span className="inline-flex items-center gap-2 font-mono text-mono-md text-light-on-surface tabular-nums mt-0.5">
              <BatteryMedium className="w-3.5 h-3.5 text-success" />
              {selected.battery}
              <Signal className="w-3.5 h-3.5 text-light-secondary" />
              {selected.signal}
            </span>
          </div>
        </div>

        <div className="p-3 rounded-sm bg-light-surface-container-low border border-light-outline-variant">
          <span className="font-label text-label-sm text-light-on-surface-variant block">
            Coordinates &amp; Geo-Zone
          </span>
          <p className="font-mono text-mono-sm text-light-on-surface tabular-nums mt-0.5">
            {selected.gpsEnabled ? selected.coords : 'GPS Disabled · App Locked'}
          </p>
          <p className="font-label text-label-sm text-light-on-surface-variant mt-0.5">
            {selected.zone}
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => onPingGpsPrompt(selected)}
            className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-sm border border-light-outline-variant bg-light-surface text-light-on-surface font-label text-label-md hover:bg-light-surface-container-low whitespace-nowrap"
          >
            <BellRing className="w-4 h-4 text-light-error" aria-hidden="true" />
            <span>Ping GPS Prompt</span>
          </button>
          <button
            type="button"
            onClick={onOpenTaskModal}
            className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-sm bg-light-primary text-light-on-primary font-label text-label-md hover:opacity-90 whitespace-nowrap"
          >
            <Plus className="w-4 h-4" aria-hidden="true" />
            <span>Assign Task</span>
          </button>
        </div>

        <div className="border-t border-light-outline-variant pt-3 flex flex-col gap-2">
          <span className="font-label text-label-sm text-light-on-surface-variant">
            All Field Reps ({employees.length})
          </span>
          <div className="flex flex-col divide-y divide-light-outline-variant">
            {employees.map((emp) => (
              <button
                key={emp.id}
                type="button"
                onClick={() => onSelectEmp(emp.id)}
                className={`py-2 px-2 -mx-2 rounded-sm flex items-center justify-between text-left hover:bg-light-surface-container-low ${
                  emp.id === selected.id ? 'bg-light-primary-container/50' : ''
                }`}
              >
                <div className="min-w-0">
                  <p className="font-label text-label-md text-light-on-surface truncate">{emp.name}</p>
                  <p className="font-label text-label-sm text-light-on-surface-variant truncate">
                    {emp.territory} · {emp.statusLabel}
                  </p>
                </div>
                <span className="font-mono text-mono-sm text-light-on-surface-variant tabular-nums shrink-0">
                  {emp.distanceKm.toFixed(1)} km
                </span>
              </button>
            ))}
          </div>
        </div>
      </aside>
    </div>
  );
}
