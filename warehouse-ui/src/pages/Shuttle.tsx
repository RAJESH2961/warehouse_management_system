import { Bot, BatteryCharging, Clock } from "lucide-react";
import { api } from "../services/api";
import type { Shuttle as ShuttleType } from "../types";
import { usePolling } from "../hooks/usePolling";
import { ErrorNotice, Loading, PageHeading } from "../components/ui/common";
const fetchShuttles = () => api<ShuttleType[]>("/api/shuttle/");
export function Shuttle() {
  const { data, error, loading } = usePolling(fetchShuttles);
  return (
    <>
      <PageHeading
        eyebrow="EQUIPMENT MONITORING"
        title="Shuttle status"
        description="Equipment visibility for every member of your warehouse team."
      />
      <ErrorNotice message={error} />
      {loading ? (
        <Loading />
      ) : !data?.length ? (
        <div className="panel empty-state">
          No shuttle configured. Run the demo seed command.
        </div>
      ) : (
        <div className="shuttle-grid">
          {data.map((shuttle) => (
            <section className="panel shuttle-card" key={shuttle.identifier}>
              <div className="flex items-start justify-between">
                <div className="shuttle-icon">
                  <Bot size={36} />
                </div>
                <span className="status-badge">{shuttle.status}</span>
              </div>
              <h2 className="text-2xl font-bold mt-6">{shuttle.identifier}</h2>
              <p className="text-sm text-slate-400 mt-1">
                Warehouse transfer shuttle
              </p>
              <div className="mt-8 flex justify-between text-sm">
                <span className="flex gap-2 items-center text-slate-500">
                  <BatteryCharging size={18} />
                  Battery level
                </span>
                <b>{shuttle.battery_percentage}%</b>
              </div>
              <div
                role="progressbar"
                aria-label="Shuttle battery"
                aria-valuenow={shuttle.battery_percentage}
                aria-valuemin={0}
                aria-valuemax={100}
                className="battery-bar"
              >
                <span style={{ width: `${shuttle.battery_percentage}%` }} />
              </div>
              <p className="text-xs text-slate-400 flex gap-2 items-center mt-6">
                <Clock size={14} />
                Updated {new Date(shuttle.updated_at).toLocaleString()}
              </p>
              <div className="shuttle-note">
                Synthetic telemetry · No physical shuttle integration
              </div>
            </section>
          ))}
        </div>
      )}
    </>
  );
}
