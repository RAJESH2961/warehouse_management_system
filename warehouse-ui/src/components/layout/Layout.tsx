import { useState } from "react";
import { NavLink, Outlet } from "react-router-dom";
import {
  Boxes,
  LayoutGrid,
  BarChart3,
  Users,
  Bot,
  LogOut,
  Menu,
  ShieldCheck,
  ChevronRight,
} from "lucide-react";
import { useAuth } from "../../context/Auth";
export function Layout() {
  const { user, logout } = useAuth();
  const [open, setOpen] = useState(false);
  const links = [
    { path: "/warehouse", text: "Warehouse map", icon: LayoutGrid },
    { path: "/shuttle", text: "Shuttle status", icon: Bot },
    ...(user?.role !== "TECHNICIAN"
      ? [{ path: "/dashboard", text: "Analytics dashboard", icon: BarChart3 }]
      : []),
    ...(user?.role === "ADMIN"
      ? [{ path: "/users", text: "User management", icon: Users }]
      : []),
  ];
  return (
    <div className="app-shell">
      <aside className={`sidebar ${open ? "sidebar-open" : ""}`}>
        <div className="brand">
          <div className="brand-icon">
            <Boxes size={25} />
          </div>
          <div>
            stockroom<span>WAREHOUSE MANAGEMENT</span>
          </div>
        </div>
        <p className="nav-label">WORKSPACE</p>
        <nav aria-label="Main navigation">
          {links.map(({ path, text, icon: Icon }) => (
            <NavLink
              key={path}
              to={path}
              onClick={() => setOpen(false)}
              className={({ isActive }) =>
                isActive ? "nav-link active" : "nav-link"
              }
            >
              <Icon size={19} />
              {text}
            </NavLink>
          ))}
        </nav>
        <div className="sidebar-footer">
          <div className="flex gap-3 items-center">
            <ShieldCheck size={19} className="text-emerald-400" />
            <div>
              <b className="text-xs">Role-based workspace</b>
              <p className="text-xs text-slate-400 mt-1">
                Secure warehouse operations
              </p>
            </div>
          </div>
          <div className="user-card">
            <div className="avatar">
              {user?.username.slice(0, 2).toUpperCase()}
            </div>
            <div className="min-w-0 flex-1">
              <b className="block truncate text-sm">{user?.username}</b>
              <span className="text-xs text-slate-400">
                {user?.role.toLowerCase()}
              </span>
            </div>
            <button aria-label="Sign out" onClick={logout}>
              <LogOut size={18} />
            </button>
          </div>
        </div>
      </aside>
      {open && (
        <button
          className="mobile-scrim"
          aria-label="Close navigation"
          onClick={() => setOpen(false)}
        />
      )}
      <div className="main-shell">
        <header className="topbar">
          <div className="flex gap-3 items-center">
            <button
              className="mobile-menu"
              aria-label="Open navigation"
              onClick={() => setOpen(!open)}
            >
              <Menu />
            </button>
            <span className="text-slate-400">Workspace</span>
            <ChevronRight size={14} />
            <span>Warehouse operations</span>
          </div>
          <span className="environment-badge">
            <span />
            Live workspace
          </span>
        </header>
        <main>
          <Outlet />
        </main>
        <footer>
          Stockroom · Warehouse management system{" "}
          <span>25 grid positions / 24 storage locations</span>
        </footer>
      </div>
    </div>
  );
}
