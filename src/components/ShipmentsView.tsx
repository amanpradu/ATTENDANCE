import { useState, type FormEvent } from 'react';
import { PackageCheck, Snowflake, Truck, Upload } from 'lucide-react';
import type { Employee, Shipment, ShipmentStatus } from '../types/ops';

interface ShipmentsViewProps {
  shipments: Shipment[];
  employees: Employee[];
  searchQuery: string;
  onBookShipment: (shipment: Omit<Shipment, 'id' | 'orderCode' | 'status'>) => void;
  onAdvanceStatus: (shipmentId: string, status: ShipmentStatus) => void;
}

const NEXT_STATUS: Record<ShipmentStatus, ShipmentStatus> = {
  Booked: 'Dispatched',
  Dispatched: 'In Transit',
  'In Transit': 'Delivered',
  Delivered: 'Delivered',
};

function statusBadgeStyle(status: ShipmentStatus) {
  switch (status) {
    case 'Delivered':
      return 'bg-success-container text-on-success-container';
    case 'In Transit':
      return 'bg-warning-container text-on-warning-container';
    case 'Dispatched':
      return 'bg-light-secondary-container text-light-on-secondary-container';
    case 'Booked':
    default:
      return 'bg-light-surface-container-high text-light-on-surface';
  }
}

export function ShipmentsView({
  shipments,
  employees,
  searchQuery,
  onBookShipment,
  onAdvanceStatus,
}: ShipmentsViewProps) {
  const [filterStatus, setFilterStatus] = useState<'all' | ShipmentStatus>('all');
  const [type, setType] = useState<'Pickup' | 'Delivery'>('Pickup');
  const [client, setClient] = useState('');
  const [hub, setHub] = useState('');
  const [empId, setEmpId] = useState(employees[0]?.id ?? '');
  const [scheduledTime, setScheduledTime] = useState('16:00');
  const [weightKg, setWeightKg] = useState('12.5');
  const [coldChain, setColdChain] = useState(true);
  const [priority, setPriority] = useState<'Standard' | 'Urgent'>('Urgent');
  const [manifestFile, setManifestFile] = useState<string | undefined>(undefined);

  const query = searchQuery.trim().toLowerCase();
  const filtered = shipments.filter((s) => {
    const matchesStatus = filterStatus === 'all' || s.status === filterStatus;
    const matchesQuery =
      !query ||
      `${s.orderCode} ${s.client} ${s.hub} ${s.empName} ${s.type}`.toLowerCase().includes(query);
    return matchesStatus && matchesQuery;
  });

  if (employees.length === 0) {
    return (
      <div className="rounded-md bg-light-surface-container-lowest border border-dashed border-light-outline-variant p-12 text-center">
        <h2 className="font-headline text-headline-md text-light-on-surface">No Field Reps to Assign</h2>
        <p className="font-body text-body-md text-light-on-surface-variant mt-1">
          Add your first employee from the Employees section to start booking and dispatching shipments.
        </p>
      </div>
    );
  }

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const emp = employees.find((item) => item.id === empId);
    if (!client.trim() || !hub.trim() || !emp) return;
    onBookShipment({
      type,
      client: client.trim(),
      hub: hub.trim(),
      empId: emp.id,
      empName: emp.name,
      scheduledTime,
      weightKg: Math.max(0.1, Number.parseFloat(weightKg || '1')),
      coldChain,
      priority,
      manifestFile,
    });
    setClient('');
    setHub('');
    setWeightKg('12.5');
    setManifestFile(undefined);
  };

  return (
    <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
      {/* Left: New Shipment Booking Form */}
      <section className="xl:col-span-4 rounded-md bg-light-surface-container-lowest border border-light-outline-variant p-5 flex flex-col gap-4">
        <div className="border-b border-light-outline-variant pb-3">
          <h2 className="font-headline text-headline-md text-light-on-surface">
            Book New Shipment
          </h2>
          <p className="font-body text-body-md text-light-on-surface-variant">
            Booked pickups and deliveries sync automatically to the rep’s Assigned Field Tasks.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="flex flex-col gap-3.5">
          <div className="grid grid-cols-2 gap-3">
            <label className="flex flex-col gap-1">
              <span className="font-label text-label-sm text-light-on-surface-variant">
                Shipment Type
              </span>
              <select
                value={type}
                onChange={(e) => setType(e.target.value as 'Pickup' | 'Delivery')}
                className="px-2.5 py-2 rounded-sm border border-light-outline-variant bg-light-surface text-light-on-surface font-body text-body-md focus:border-light-primary focus:ring-1 focus:ring-light-primary focus:outline-none"
              >
                <option value="Pickup">Pickup</option>
                <option value="Delivery">Delivery</option>
              </select>
            </label>

            <label className="flex flex-col gap-1">
              <span className="font-label text-label-sm text-light-on-surface-variant">Priority</span>
              <select
                value={priority}
                onChange={(e) => setPriority(e.target.value as 'Standard' | 'Urgent')}
                className="px-2.5 py-2 rounded-sm border border-light-outline-variant bg-light-surface text-light-on-surface font-body text-body-md focus:border-light-primary focus:ring-1 focus:ring-light-primary focus:outline-none"
              >
                <option value="Urgent">Urgent</option>
                <option value="Standard">Standard</option>
              </select>
            </label>
          </div>

          <label className="flex flex-col gap-1">
            <span className="font-label text-label-sm text-light-on-surface-variant">
              Client / Pharmacy Name
            </span>
            <input
              type="text"
              required
              value={client}
              onChange={(e) => setClient(e.target.value)}
              placeholder="e.g. Northgate Diagnostics"
              className="px-3 py-2 rounded-sm border border-light-outline-variant bg-light-surface text-light-on-surface font-body text-body-md focus:border-light-primary focus:ring-1 focus:ring-light-primary focus:outline-none"
            />
          </label>

          <label className="flex flex-col gap-1">
            <span className="font-label text-label-sm text-light-on-surface-variant">
              Destination Hub / Dock
            </span>
            <input
              type="text"
              required
              value={hub}
              onChange={(e) => setHub(e.target.value)}
              placeholder="e.g. North Cold Chain · Gate 2"
              className="px-3 py-2 rounded-sm border border-light-outline-variant bg-light-surface text-light-on-surface font-body text-body-md focus:border-light-primary focus:ring-1 focus:ring-light-primary focus:outline-none"
            />
          </label>

          <label className="flex flex-col gap-1">
            <span className="font-label text-label-sm text-light-on-surface-variant">
              Assign Field Rep
            </span>
            <select
              value={empId}
              onChange={(e) => setEmpId(e.target.value)}
              className="px-2.5 py-2 rounded-sm border border-light-outline-variant bg-light-surface text-light-on-surface font-body text-body-md focus:border-light-primary focus:ring-1 focus:ring-light-primary focus:outline-none"
            >
              {employees.map((emp) => (
                <option key={emp.id} value={emp.id}>
                  {emp.name} · {emp.territory} ({emp.statusLabel})
                </option>
              ))}
            </select>
          </label>

          <div className="grid grid-cols-2 gap-3">
            <label className="flex flex-col gap-1">
              <span className="font-label text-label-sm text-light-on-surface-variant">
                Scheduled (24h)
              </span>
              <input
                type="time"
                required
                value={scheduledTime}
                onChange={(e) => setScheduledTime(e.target.value)}
                className="px-2.5 py-2 rounded-sm border border-light-outline-variant bg-light-surface text-light-on-surface font-mono text-mono-md focus:border-light-primary focus:ring-1 focus:ring-light-primary focus:outline-none"
              />
            </label>

            <label className="flex flex-col gap-1">
              <span className="font-label text-label-sm text-light-on-surface-variant">
                Weight (kg)
              </span>
              <input
                type="number"
                step="0.1"
                min="0.1"
                required
                value={weightKg}
                onChange={(e) => setWeightKg(e.target.value)}
                className="px-2.5 py-2 rounded-sm border border-light-outline-variant bg-light-surface text-light-on-surface font-mono text-mono-md tabular-nums focus:border-light-primary focus:ring-1 focus:ring-light-primary focus:outline-none"
              />
            </label>
          </div>

          <label className="flex items-center gap-2.5 px-3 py-2 rounded-sm bg-light-surface-container-low border border-light-outline-variant cursor-pointer">
            <input
              type="checkbox"
              checked={coldChain}
              onChange={(e) => setColdChain(e.target.checked)}
              className="rounded border-light-outline-variant text-light-primary focus:ring-light-primary"
            />
            <Snowflake className="w-4 h-4 text-light-tertiary shrink-0" aria-hidden="true" />
            <span className="font-label text-label-md text-light-on-surface">
              Cold-Chain Temperature Controlled
            </span>
          </label>

          <label className="px-3 py-2 rounded-sm border border-dashed border-light-outline-variant bg-light-surface-container-low flex items-center justify-between gap-2 cursor-pointer hover:bg-light-surface-container">
            <span className="font-label text-label-sm text-light-on-surface-variant truncate">
              {manifestFile ? `Attached: ${manifestFile}` : 'Attach shipping manifest (PDF/IMG)'}
            </span>
            <Upload className="w-4 h-4 text-light-primary shrink-0" aria-hidden="true" />
            <input
              type="file"
              accept="image/*,.pdf"
              className="sr-only"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) setManifestFile(file.name);
              }}
            />
          </label>

          <button
            type="submit"
            className="mt-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-sm bg-light-primary text-light-on-primary font-label text-label-lg hover:opacity-90"
          >
            <Truck className="w-4 h-4" aria-hidden="true" />
            <span>Book &amp; Dispatch Shipment</span>
          </button>
        </form>
      </section>

      {/* Right: Shipment Ledger */}
      <section className="xl:col-span-8 rounded-md bg-light-surface-container-lowest border border-light-outline-variant p-5 flex flex-col gap-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="font-headline text-headline-md text-light-on-surface">
              Active Dispatch Ledger
            </h2>
            <p className="font-body text-body-md text-light-on-surface-variant">
              {shipments.length} shipments booked · {shipments.filter((s) => s.status === 'Delivered').length} delivered today
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Filter shipments">
            {(['all', 'Booked', 'Dispatched', 'In Transit', 'Delivered'] as const).map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setFilterStatus(st)}
                className={`px-2.5 py-1 rounded-sm font-label text-label-sm whitespace-nowrap ${
                  filterStatus === st
                    ? 'bg-light-primary text-light-on-primary'
                    : 'bg-light-surface-container-low text-light-on-surface-variant hover:text-light-on-surface'
                }`}
              >
                {st === 'all' ? 'All' : st}
              </button>
            ))}
          </div>
        </div>

        <div className="w-full overflow-x-auto rounded-md border border-light-outline-variant">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-light-outline-variant bg-light-surface-container-low">
                <th scope="col" className="py-3 px-3 font-label text-label-md text-light-on-surface-variant">
                  Order
                </th>
                <th scope="col" className="py-3 px-2.5 font-label text-label-md text-light-on-surface-variant">
                  Route &amp; Details
                </th>
                <th scope="col" className="py-3 px-2.5 font-label text-label-md text-light-on-surface-variant">
                  Assigned Rep
                </th>
                <th scope="col" className="py-3 px-2.5 font-label text-label-md text-light-on-surface-variant">
                  Status
                </th>
                <th scope="col" className="py-3 px-3 font-label text-label-md text-light-on-surface-variant text-right">
                  Action
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-light-outline-variant">
              {filtered.length === 0 ? (
                <tr>
                  <td
                    colSpan={5}
                    className="py-8 px-4 text-center font-body text-body-md text-light-on-surface-variant"
                  >
                    No shipments match the selected filter.
                  </td>
                </tr>
              ) : (
                filtered.map((s) => (
                  <tr key={s.id} className="hover:bg-light-surface-container-low/60">
                    <td className="py-3.5 px-3">
                      <span className="font-mono text-mono-md text-light-on-surface block tabular-nums">
                        {s.orderCode}
                      </span>
                      <span className="font-label text-label-sm text-light-on-surface-variant">
                        {s.type} · {s.priority}
                      </span>
                    </td>
                    <td className="py-3.5 px-2.5">
                      <p className="font-title text-title-md text-light-on-surface">{s.client}</p>
                      <p className="font-label text-label-sm text-light-on-surface-variant">
                        {s.hub} · {s.weightKg.toFixed(1)} kg
                        {s.coldChain ? ' · Cold-Chain' : ''}
                      </p>
                    </td>
                    <td className="py-3.5 px-2.5">
                      <span className="font-body text-body-md text-light-on-surface block">
                        {s.empName}
                      </span>
                      <span className="font-mono text-mono-sm text-light-on-surface-variant tabular-nums">
                        Due {s.scheduledTime}
                      </span>
                    </td>
                    <td className="py-3.5 px-2.5">
                      <span
                        className={`inline-flex items-center px-2 py-0.5 rounded-sm font-label text-label-sm whitespace-nowrap ${statusBadgeStyle(s.status)}`}
                      >
                        {s.status}
                      </span>
                    </td>
                    <td className="py-3.5 px-3 text-right">
                      {s.status === 'Delivered' ? (
                        <span className="inline-flex items-center gap-1 font-label text-label-sm text-success">
                          <PackageCheck className="w-4 h-4" aria-hidden="true" />
                          <span>Completed</span>
                        </span>
                      ) : (
                        <button
                          type="button"
                          onClick={() => onAdvanceStatus(s.id, NEXT_STATUS[s.status])}
                          className="px-2.5 py-1.5 rounded-sm border border-light-outline-variant bg-light-surface text-light-on-surface font-label text-label-sm hover:bg-light-surface-container-low whitespace-nowrap"
                        >
                          Mark {NEXT_STATUS[s.status]}
                        </button>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
