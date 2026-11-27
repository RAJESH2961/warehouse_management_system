import type { ReactNode } from "react";
import { AlertCircle, LoaderCircle } from "lucide-react";
export function ErrorNotice({ message }: { message: string }) {
  return message ? (
    <div role="alert" className="notice error">
      <AlertCircle size={18} />
      {message}
    </div>
  ) : null;
}
export function Loading() {
  return (
    <div role="status" className="flex items-center gap-3 p-10 text-slate-500">
      <LoaderCircle className="animate-spin" size={20} />
      Loading warehouse data…
    </div>
  );
}
export function PageHeading({
  eyebrow,
  title,
  description,
  action,
}: {
  eyebrow: string;
  title: string;
  description: string;
  action?: ReactNode;
}) {
  return (
    <div className="page-heading">
      <div>
        <p className="eyebrow">{eyebrow}</p>
        <h1>{title}</h1>
        <p className="text-sm text-slate-500 mt-2">{description}</p>
      </div>
      {action}
    </div>
  );
}
export function Stats({
  occupied,
  capacity = 24,
}: {
  occupied: number;
  capacity?: number;
}) {
  return (
    <div className="stats-grid">
      {[
        ["Storage capacity", String(capacity), "Dedicated pallet positions"],
        ["Occupied locations", String(occupied), "Pallets currently in stock"],
        [
          "Available locations",
          String(capacity - occupied),
          "Ready to receive pallets",
        ],
        [
          "Occupancy rate",
          `${Math.round((occupied / capacity) * 100)}%`,
          "Of total storage capacity",
        ],
      ].map(([label, value, sub], i) => (
        <section className="stat-card" key={label}>
          <div className="flex justify-between items-center">
            <span className="text-sm text-slate-500">{label}</span>
            <span className={`stat-dot dot-${i}`} />
          </div>
          <strong>{value}</strong>
          <span className="text-xs text-slate-400">{sub}</span>
        </section>
      ))}
    </div>
  );
}
