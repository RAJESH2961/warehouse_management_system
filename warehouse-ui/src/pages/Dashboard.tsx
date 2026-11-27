import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
  Legend,
} from "recharts";
import { api } from "../services/api";
import type { HistoryPoint, Location, Statistics } from "../types";
import { usePolling } from "../hooks/usePolling";
import {
  ErrorNotice,
  Loading,
  PageHeading,
  Stats,
} from "../components/ui/common";
const fetchDashboard = async () => {
  const [stats, history, locations] = await Promise.all([
    api<Statistics>("/api/dashboard/"),
    api<HistoryPoint[]>("/api/dashboard/history/"),
    api<Location[]>("/api/warehouse/map/"),
  ]);
  return { stats, history, locations };
};
export function Dashboard() {
  const { data, error, loading } = usePolling(fetchDashboard);
  return (
    <>
      <PageHeading
        eyebrow="INSIGHTS & REPORTING"
        title="Analytics dashboard"
        description="Understand capacity, inspect inventory, and see the bigger picture."
      />
      <ErrorNotice message={error} />
      {loading ? (
        <Loading />
      ) : (
        data && (
          <>
            <Stats
              occupied={data.stats.occupied_count}
              capacity={data.stats.capacity}
            />
            <section className="panel">
              <div className="panel-heading">
                <div>
                  <h2>Seven-day occupancy</h2>
                  <p>
                    Daily capacity snapshots · {data.stats.occupancy_percentage}
                    % occupied right now
                  </p>
                </div>
                <span className="subtle-badge">Synthetic history</span>
              </div>
              <div className="chart-container">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart
                    data={data.history}
                    margin={{ top: 15, right: 25, bottom: 10, left: 0 }}
                  >
                    <CartesianGrid
                      strokeDasharray="3 3"
                      vertical={false}
                      stroke="#e8edf2"
                    />
                    <XAxis
                      dataKey="date"
                      tickFormatter={(date) => String(date).slice(5)}
                      tick={{ fontSize: 12 }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <YAxis
                      domain={[0, 24]}
                      allowDecimals={false}
                      tick={{ fontSize: 12 }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <Tooltip />
                    <Legend />
                    <Line
                      type="monotone"
                      dataKey="occupied_count"
                      name="Occupied capacity"
                      stroke="#ef6464"
                      strokeWidth={3}
                      dot={{ r: 4 }}
                    />
                    <Line
                      type="monotone"
                      dataKey="free_count"
                      name="Free capacity"
                      stroke="#10b981"
                      strokeWidth={3}
                      dot={{ r: 4 }}
                    />
                  </LineChart>
                </ResponsiveContainer>
              </div>
              <p className="chart-note">
                Historical points are reproducible synthetic daily examples, not
                reconstructed transaction records. Occupied + free always equals
                24. Current statistics above reflect actual stock.
              </p>
            </section>
            <section className="panel mt-6">
              <div className="panel-heading">
                <div>
                  <h2>Current pallet inventory</h2>
                  <p>All active pallets in warehouse storage</p>
                </div>
                <span className="subtle-badge">
                  {data.stats.pallets.length} pallets
                </span>
              </div>
              <div className="table-scroll">
                <table>
                  <thead>
                    <tr>
                      <th>Pallet number</th>
                      <th>Barcode</th>
                      <th>Product</th>
                      <th>Quantity</th>
                      <th>Location</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.stats.pallets.map((pallet) => (
                      <tr key={pallet.id}>
                        <td className="font-semibold">
                          {pallet.pallet_number}
                        </td>
                        <td>{pallet.barcode}</td>
                        <td>{pallet.product_name}</td>
                        <td>{pallet.quantity}</td>
                        <td>
                          <span className="subtle-badge">
                            {
                              data.locations.find(
                                (location) => location.id === pallet.location,
                              )?.code
                            }
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                {!data.stats.pallets.length && (
                  <div className="empty-state">
                    No active pallets. Inventory will appear here after loading.
                  </div>
                )}
              </div>
            </section>
          </>
        )
      )}
    </>
  );
}
