import { useState } from "react";
import { NavLink, Outlet } from "react-router-dom";
import {
  Activity,
  AlertTriangle,
  BookOpen,
  CheckSquare,
  LogOut,
  Menu,
  Moon,
  Server,
  ShieldAlert,
  Sun,
  X,
} from "lucide-react";
import { useAuth } from "../context/AuthContext";

const navItems = [
  { to: "/", label: "Overview", icon: Activity, end: true },
  { to: "/incidents", label: "Incidents", icon: AlertTriangle },
  { to: "/services", label: "Services", icon: Server },
  { to: "/runbooks", label: "Runbooks", icon: BookOpen },
  { to: "/action-items", label: "Action Items", icon: CheckSquare },
];

export function Layout({ theme, onToggleTheme }) {
  const { user, logout } = useAuth();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const initials = (user?.name || "U")
    .split(" ")
    .slice(0, 2)
    .map((p) => p[0])
    .join("")
    .toUpperCase();

  return (
    <div className="app-shell">
      <aside className={`sidebar ${sidebarOpen ? "open" : ""}`}>
        <div className="sidebar-brand">
          <div className="brand-mark">
            <ShieldAlert size={18} />
          </div>
          <div>
            <div className="brand-title">IncidentLens</div>
            <div className="brand-sub">ops-command-v1</div>
          </div>
          <button
            type="button"
            className="btn btn-ghost btn-icon mobile-menu-btn"
            style={{ marginLeft: "auto", color: "#94a3b8" }}
            onClick={() => setSidebarOpen(false)}
            aria-label="Close navigation"
          >
            <X size={18} />
          </button>
        </div>

        <nav className="sidebar-nav" aria-label="Primary navigation">
          <div className="nav-section-label">Workspace</div>
          {navItems.map(({ to, label, icon: Icon, end }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              className={({ isActive }) => `nav-link ${isActive ? "active" : ""}`}
              onClick={() => setSidebarOpen(false)}
            >
              <Icon size={17} />
              <span>{label}</span>
            </NavLink>
          ))}
        </nav>

        <div className="sidebar-footer">
          <div className="user-pill">
            <div className="avatar">{initials}</div>
            <div className="user-meta">
              <div className="user-name">{user?.name}</div>
              <div className="user-role">{user?.team || user?.role}</div>
            </div>
          </div>
          <button
            type="button"
            className="btn btn-ghost"
            style={{ justifyContent: "flex-start", color: "#94a3b8" }}
            onClick={logout}
          >
            <LogOut size={16} />
            Sign out
          </button>
        </div>
      </aside>

      <div className="main-area">
        <header className="topbar">
          <div className="topbar-left">
            <button
              type="button"
              className="btn btn-ghost btn-icon mobile-menu-btn"
              onClick={() => setSidebarOpen(true)}
              aria-label="Open navigation"
            >
              <Menu size={19} />
            </button>
            <span className="live-indicator">
              <span className="pulse-dot" />
              Reliability Telemetry Live
            </span>
          </div>

          <div className="topbar-right">
            <button
              type="button"
              className="btn btn-secondary btn-icon"
              onClick={onToggleTheme}
              title={theme === "dark" ? "Switch to light mode" : "Switch to dark mode"}
              aria-label="Toggle color theme"
            >
              {theme === "dark" ? <Sun size={16} /> : <Moon size={16} />}
            </button>
          </div>
        </header>

        <main className="page-content">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
