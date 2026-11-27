import { useState, type FormEvent } from "react";
import {
  ArrowDownToLine,
  ArrowUpFromLine,
  Box,
  ArrowLeftRight,
  RefreshCw,
  Info,
} from "lucide-react";
import { useAuth } from "../context/Auth";
import { api, post } from "../services/api";
import { usePolling } from "../hooks/usePolling";
import type { Location } from "../types";
import { Button } from "../components/ui/button";
import { Modal } from "../components/ui/Modal";
import {
  ErrorNotice,
  Loading,
  PageHeading,
  Stats,
} from "../components/ui/common";
const fetchMap = () => api<Location[]>("/api/warehouse/map/");
export function Warehouse() {
  const { user } = useAuth();
  const canOperate = user?.role !== "AUDITOR";
  const { data: locations, error, loading, refresh } = usePolling(fetchMap);
  const [selected, setSelected] = useState<number | null>(null);
  const [loadOpen, setLoadOpen] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy] = useState(false);
  const [formError, setFormError] = useState("");
  const [notice, setNotice] = useState("");
  const occupied = locations?.filter((location) => location.pallet).length || 0;
  const current = locations?.find((location) => location.id === selected);
  const available =
    locations?.filter(
      (location) => !location.is_transfer_point && !location.pallet,
    ) || [];
  async function loadPallet(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const values = Object.fromEntries(new FormData(event.currentTarget));
    setBusy(true);
    setFormError("");
    try {
      await post("/api/warehouse/load/", {
        ...values,
        quantity: Number(values.quantity),
        location: Number(values.location),
      });
      setLoadOpen(false);
      setNotice("Pallet loaded successfully.");
      await refresh();
    } catch (reason) {
      setFormError(reason instanceof Error ? reason.message : "Load failed.");
      await refresh();
    } finally {
      setBusy(false);
    }
  }
  async function unloadPallet() {
    if (!current || busy) return;
    setBusy(true);
    setFormError("");
    try {
      await post("/api/warehouse/unload/", { location: current.id });
      setSelected(null);
      setConfirm(false);
      setNotice("Pallet unloaded successfully.");
      await refresh();
    } catch (reason) {
      setFormError(reason instanceof Error ? reason.message : "Unload failed.");
      await refresh();
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <PageHeading
        eyebrow="OPERATIONS OVERVIEW"
        title="Warehouse map"
        description="A real-time view of your warehouse. Every pallet, in its place."
        action={
          canOperate && (
            <Button
              onClick={() => {
                setLoadOpen(true);
                setFormError("");
                setNotice("");
              }}
              disabled={!available.length}
            >
              <ArrowDownToLine size={17} />
              Load pallet
            </Button>
          )
        }
      />
      <ErrorNotice message={error} />
      {notice && (
        <div role="status" className="notice success">
          {notice}
          <button
            aria-label="Dismiss notification"
            onClick={() => setNotice("")}
          >
            ×
          </button>
        </div>
      )}
      {loading ? (
        <Loading />
      ) : (
        locations && (
          <>
            <Stats occupied={occupied} />
            <section className="panel">
              <div className="panel-heading">
                <div>
                  <h2>Storage overview</h2>
                  <p>Click an occupied location to inspect its pallet.</p>
                </div>
                <button
                  onClick={() => void refresh()}
                  className="live-indicator"
                  aria-label="Refresh warehouse map"
                >
                  <RefreshCw size={13} />
                  Auto-refresh · 4s
                </button>
              </div>
              <div className="map-layout">
                <div
                  className="warehouse-grid"
                  aria-label="Warehouse locations"
                >
                  {locations.map((location) => (
                    <button
                      key={location.id}
                      data-testid={`location-${location.code}`}
                      data-occupied={!!location.pallet}
                      aria-label={`${location.code} ${location.is_transfer_point ? "Transfer point" : location.pallet ? "Occupied" : "Available"}`}
                      onClick={() => {
                        if (location.pallet) {
                          setSelected(location.id);
                          setConfirm(false);
                          setFormError("");
                        }
                      }}
                      className={`location-cell ${location.is_transfer_point ? "transfer" : location.pallet ? "occupied" : "available"}`}
                    >
                      <span className="cell-code">{location.code}</span>
                      {location.is_transfer_point ? (
                        <ArrowLeftRight className="cell-icon" size={24} />
                      ) : (
                        <Box className="cell-icon" size={25} />
                      )}
                      <span className="cell-status">
                        {location.is_transfer_point
                          ? "Transfer point"
                          : location.pallet
                            ? "Occupied"
                            : "Available"}
                      </span>
                      {location.pallet && (
                        <span className="pallet-label">
                          {location.pallet.pallet_number}
                        </span>
                      )}
                    </button>
                  ))}
                </div>
                <aside className="map-info">
                  <div className="info-icon">
                    <Info size={22} />
                  </div>
                  <h3>
                    Your warehouse,
                    <br />
                    at a glance.
                  </h3>
                  <p>
                    25 positions organized in a 5 × 5 grid. A1 is reserved for
                    immediate pallet transfers.
                  </p>
                  <div className="capacity-bar">
                    <span style={{ width: `${(occupied / 24) * 100}%` }} />
                  </div>
                  <div className="flex justify-between text-xs">
                    <b>{occupied} occupied</b>
                    <span className="text-slate-400">24 capacity</span>
                  </div>
                  <hr />
                  <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400">
                    Map legend
                  </h4>
                  <ul className="legend">
                    <li>
                      <i className="legend-available" />
                      Available storage
                    </li>
                    <li>
                      <i className="legend-occupied" />
                      Occupied storage
                    </li>
                    <li>
                      <i className="legend-transfer" />
                      Transfer point
                    </li>
                  </ul>
                  <div className="text-xs text-slate-400 leading-relaxed mt-5">
                    Changes from other sessions appear automatically. All
                    transfers complete immediately.
                  </div>
                </aside>
              </div>
              <div className="panel-bottom">
                <span className="flex items-center gap-2">
                  <span className="small-dot" />
                  Live inventory
                </span>
                <span>{available.length} locations ready for loading</span>
              </div>
            </section>
          </>
        )
      )}
      {loadOpen && (
        <Modal
          title="Load pallet"
          description="Transfer a new pallet from A1 to an available storage location."
          onClose={() => {
            if (!busy) setLoadOpen(false);
          }}
        >
          <form onSubmit={loadPallet}>
            <ErrorNotice message={formError} />
            <div className="form-grid">
              <label>
                Pallet number
                <input name="pallet_number" required maxLength={100} />
              </label>
              <label>
                Barcode
                <input name="barcode" required maxLength={100} />
              </label>
            </div>
            <label>
              Product name
              <input name="product_name" required maxLength={200} />
            </label>
            <div className="form-grid">
              <label>
                Quantity
                <input
                  name="quantity"
                  type="number"
                  min="1"
                  max="2147483647"
                  step="1"
                  required
                />
              </label>
              <label>
                Destination location
                <select name="location" required defaultValue="">
                  <option value="" disabled>
                    Select a location
                  </option>
                  {available.map((location) => (
                    <option key={location.id} value={location.id}>
                      {location.code}
                    </option>
                  ))}
                </select>
              </label>
            </div>
            <div className="modal-actions">
              <Button
                type="button"
                variant="outline"
                disabled={busy}
                onClick={() => setLoadOpen(false)}
              >
                Cancel
              </Button>
              <Button disabled={busy || !available.length}>
                {busy ? "Loading…" : "Confirm load"}
              </Button>
            </div>
          </form>
        </Modal>
      )}
      {current?.pallet && (
        <Modal
          title={confirm ? "Confirm unloading" : "Pallet details"}
          description={
            confirm
              ? "This removes the pallet from active warehouse stock. Its record will be archived."
              : `Inventory stored at location ${current.code}.`
          }
          onClose={() => {
            if (!busy) setSelected(null);
          }}
        >
          <ErrorNotice message={formError} />
          <dl className="detail-list">
            {[
              ["Location", current.code],
              ["Pallet number", current.pallet.pallet_number],
              ["Barcode", current.pallet.barcode],
              ["Product name", current.pallet.product_name],
              ["Quantity", current.pallet.quantity],
            ].map(([key, value]) => (
              <div key={key}>
                <dt>{key}</dt>
                <dd>{value}</dd>
              </div>
            ))}
          </dl>
          <div className="modal-actions">
            <Button
              variant="outline"
              disabled={busy}
              onClick={() => setSelected(null)}
            >
              Close
            </Button>
            {canOperate &&
              (confirm ? (
                <Button
                  variant="destructive"
                  disabled={busy}
                  onClick={() => void unloadPallet()}
                >
                  {busy ? "Unloading…" : "Confirm unload"}
                </Button>
              ) : (
                <Button variant="destructive" onClick={() => setConfirm(true)}>
                  <ArrowUpFromLine size={17} />
                  Unload pallet
                </Button>
              ))}
          </div>
        </Modal>
      )}
    </>
  );
}
