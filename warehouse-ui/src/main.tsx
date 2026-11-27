import ReactDOM from "react-dom/client";
import {
  BrowserRouter,
  Navigate,
  Outlet,
  Route,
  Routes,
} from "react-router-dom";
import { AuthProvider, useAuth } from "./context/Auth";
import type { Role } from "./types";
import { Layout } from "./components/layout/Layout";
import { Loading } from "./components/ui/common";
import { Login } from "./pages/Login";
import { Warehouse } from "./pages/Warehouse";
import { Dashboard } from "./pages/Dashboard";
import { Shuttle } from "./pages/Shuttle";
import { Users } from "./pages/Users";
import "./styles.css";
function Guard({ roles }: { roles?: Role[] }) {
  const { user, loading } = useAuth();
  if (loading) return <Loading />;
  if (!user) return <Navigate to="/login" replace />;
  if (roles && !roles.includes(user.role))
    return (
      <section className="panel p-10" role="alert">
        <h1>Access denied</h1>
        <p>Your role does not have permission to view this page.</p>
      </section>
    );
  return <Outlet />;
}
ReactDOM.createRoot(document.getElementById("root")!).render(
  <BrowserRouter>
    <AuthProvider>
      <Routes>
        <Route path="/login" element={<Login />} />
        <Route element={<Guard />}>
          <Route element={<Layout />}>
            <Route index element={<Navigate to="/warehouse" replace />} />
            <Route path="warehouse" element={<Warehouse />} />
            <Route path="shuttle" element={<Shuttle />} />
            <Route element={<Guard roles={["ADMIN", "AUDITOR"]} />}>
              <Route path="dashboard" element={<Dashboard />} />
            </Route>
            <Route element={<Guard roles={["ADMIN"]} />}>
              <Route path="users" element={<Users />} />
            </Route>
            <Route path="*" element={<Navigate to="/warehouse" replace />} />
          </Route>
        </Route>
      </Routes>
    </AuthProvider>
  </BrowserRouter>,
);
