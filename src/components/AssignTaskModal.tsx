import { useEffect, useState, type FormEvent } from 'react';
import { Upload, X } from 'lucide-react';
import type { Employee, TaskType } from '../types/ops';

interface AssignTaskModalProps {
  open: boolean;
  employees: Employee[];
  defaultEmpId: string;
  onClose: () => void;
  onSubmit: (payload: {
    empId: string;
    type: TaskType;
    title: string;
    location: string;
    due: string;
    notes: string;
    attachment?: string;
  }) => void;
}

export function AssignTaskModal({
  open,
  employees,
  defaultEmpId,
  onClose,
  onSubmit,
}: AssignTaskModalProps) {
  const [empId, setEmpId] = useState(defaultEmpId);
  const [type, setType] = useState<TaskType>('Pickup');
  const [title, setTitle] = useState('');
  const [location, setLocation] = useState('');
  const [due, setDue] = useState('16:30');
  const [notes, setNotes] = useState('');
  const [attachment, setAttachment] = useState<string | undefined>(undefined);

  useEffect(() => {
    if (open) {
      setEmpId(defaultEmpId);
    }
  }, [open, defaultEmpId]);

  if (!open) return null;

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !location.trim()) return;
    onSubmit({
      empId,
      type,
      title: title.trim(),
      location: location.trim(),
      due: due || '16:30',
      notes: notes.trim(),
      attachment,
    });
    setTitle('');
    setLocation('');
    setDue('16:30');
    setNotes('');
    setAttachment(undefined);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-light-on-surface/40 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="assign-task-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-lg rounded-md bg-light-surface-container-lowest border border-light-outline-variant p-6 flex flex-col gap-5 max-h-[92vh] overflow-y-auto">
        <div className="flex items-start justify-between gap-3 border-b border-light-outline-variant pb-4">
          <div>
            <span className="font-label text-label-sm text-light-secondary block mb-1">
              Field Dispatch
            </span>
            <h2 id="assign-task-title" className="font-headline text-headline-md text-light-on-surface">
              Assign Field Task
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-sm border border-light-outline-variant text-light-on-surface-variant hover:bg-light-surface-container-low flex items-center justify-center"
            aria-label="Close modal"
          >
            <X className="w-[18px] h-[18px]" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex flex-col gap-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <label className="flex flex-col gap-1.5">
              <span className="font-label text-label-md text-light-on-surface">Assign To</span>
              <select
                value={empId}
                onChange={(e) => setEmpId(e.target.value)}
                className="px-3 py-2 rounded-sm border border-light-outline-variant bg-light-surface text-light-on-surface font-body text-body-md focus:border-light-primary focus:ring-1 focus:ring-light-primary focus:outline-none"
              >
                {employees.map((emp) => (
                  <option key={emp.id} value={emp.id}>
                    {emp.name} · {emp.territory}
                  </option>
                ))}
              </select>
            </label>

            <label className="flex flex-col gap-1.5">
              <span className="font-label text-label-md text-light-on-surface">Task Type</span>
              <select
                value={type}
                onChange={(e) => setType(e.target.value as TaskType)}
                className="px-3 py-2 rounded-sm border border-light-outline-variant bg-light-surface text-light-on-surface font-body text-body-md focus:border-light-primary focus:ring-1 focus:ring-light-primary focus:outline-none"
              >
                <option value="Pickup">Pickup</option>
                <option value="Delivery">Delivery</option>
                <option value="Client Visit">Client Visit</option>
                <option value="Site Audit">Site Audit</option>
              </select>
            </label>
          </div>

          <label className="flex flex-col gap-1.5">
            <span className="font-label text-label-md text-light-on-surface">Task Title / Order ID</span>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Urgent Pharmacy Parcel Pickup #PK-412"
              className="px-3 py-2 rounded-sm border border-light-outline-variant bg-light-surface text-light-on-surface font-body text-body-md placeholder:text-light-on-surface-variant focus:border-light-primary focus:ring-1 focus:ring-light-primary focus:outline-none"
            />
          </label>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <label className="flex flex-col gap-1.5">
              <span className="font-label text-label-md text-light-on-surface">
                Pickup / Delivery Location
              </span>
              <input
                type="text"
                required
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                placeholder="e.g. Metro Pharma Hub · Bay 2"
                className="px-3 py-2 rounded-sm border border-light-outline-variant bg-light-surface text-light-on-surface font-body text-body-md placeholder:text-light-on-surface-variant focus:border-light-primary focus:ring-1 focus:ring-light-primary focus:outline-none"
              />
            </label>

            <label className="flex flex-col gap-1.5">
              <span className="font-label text-label-md text-light-on-surface">Due Time (24h)</span>
              <input
                type="time"
                required
                value={due}
                onChange={(e) => setDue(e.target.value)}
                className="px-3 py-2 rounded-sm border border-light-outline-variant bg-light-surface text-light-on-surface font-mono text-mono-md focus:border-light-primary focus:ring-1 focus:ring-light-primary focus:outline-none"
              />
            </label>
          </div>

          <label className="flex flex-col gap-1.5">
            <span className="font-label text-label-md text-light-on-surface">
              Dispatch Notes (Optional)
            </span>
            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Verify recipient signature and log odometer reading on arrival..."
              className="px-3 py-2 rounded-sm border border-light-outline-variant bg-light-surface text-light-on-surface font-body text-body-md placeholder:text-light-on-surface-variant focus:border-light-primary focus:ring-1 focus:ring-light-primary focus:outline-none"
            />
          </label>

          <div className="flex flex-col gap-1.5">
            <span className="font-label text-label-md text-light-on-surface">
              Task Attachment / Manifest Upload (Optional)
            </span>
            <label className="px-3.5 py-2.5 rounded-sm border border-dashed border-light-outline-variant bg-light-surface-container-low flex items-center justify-between gap-2 cursor-pointer hover:bg-light-surface-container">
              <span className="font-label text-label-md text-light-on-surface-variant truncate">
                {attachment
                  ? `Attached: ${attachment}`
                  : 'Upload pickup slip, manifest, or photo (PDF, JPG, PNG)'}
              </span>
              <span className="inline-flex items-center gap-1 font-label text-label-sm text-light-primary shrink-0">
                <Upload className="w-4 h-4" aria-hidden="true" />
                <span>Attach</span>
              </span>
              <input
                type="file"
                accept="image/*,.pdf"
                className="sr-only"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) setAttachment(file.name);
                }}
              />
            </label>
          </div>

          <div className="flex items-center justify-end gap-3 pt-2 border-t border-light-outline-variant">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-sm border border-light-outline-variant text-light-on-surface font-label text-label-lg hover:bg-light-surface-container-low"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 rounded-sm bg-light-primary text-light-on-primary font-label text-label-lg hover:opacity-90"
            >
              Assign Task
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
