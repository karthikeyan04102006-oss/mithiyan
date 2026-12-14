import { useEffect, useState } from "react";
import { Link, NavLink, useLocation } from "react-router-dom";
import { motion } from "framer-motion";
import {
  Activity,
  GitCompare,
  History,
  Home,
  LayoutDashboard,
  Menu,
  Plus,
  UploadCloud,
  X,
} from "lucide-react";
import { checkHealth } from "../services/api";
import Logo from "./Logo";
import MagneticButton from "./MagneticButton";
import ThemeToggle from "./ThemeToggle";

const SIDEBAR_LINKS = [
  { to: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { to: "/upload", label: "Analyze Image", icon: UploadCloud },
  { to: "/compare", label: "Compare Evidence", icon: GitCompare },
  { to: "/history", label: "Case History", icon: History },
];

export default function WorkspaceLayout({ children }) {
  const location = useLocation();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [health, setHealth] = useState({ status: "checking", aiAvailable: false });

  useEffect(() => {
    let active = true;
    checkHealth()
      .then((res) => {
        if (active) {
          setHealth({
            status: res.status === "ok" ? "online" : "degraded",
            aiAvailable: Boolean(res.ai_detector?.available),
          });
        }
      })
      .catch(() => {
        if (active) setHealth({ status: "offline", aiAvailable: false });
      });
    return () => {
      active = false;
    };
  }, []);

  const SidebarContent = (
    <div className="flex flex-col h-full bg-[var(--bg-card)] border-r border-[var(--border-color)] w-64 transition-colors duration-300">
      <div className="h-16 px-5 flex items-center justify-between border-b border-[var(--border-color)]">
        <Link to="/" onClick={() => setSidebarOpen(false)}>
          <Logo />
        </Link>
        <div className="flex items-center gap-1.5">
          <ThemeToggle className="hidden lg:inline-flex" />
          <button
            type="button"
            onClick={() => setSidebarOpen(false)}
            className="lg:hidden p-1.5 rounded-lg text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
            aria-label="Close sidebar"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      <div className="p-4">
        <MagneticButton
          to="/upload"
          onClick={() => setSidebarOpen(false)}
          className="sb-btn-primary w-full py-2.5 px-4 text-sm shadow-sm"
        >
          <Plus className="w-4 h-4" />
          <span>New Analysis</span>
        </MagneticButton>
      </div>

      <nav className="flex-1 px-3 space-y-1" aria-label="Workspace navigation">
        <div className="px-3 py-1.5 text-[10px] font-bold uppercase tracking-[0.14em] text-[var(--text-secondary)]">
          Workspace
        </div>
        {SIDEBAR_LINKS.map(({ to, label, icon: Icon }) => {
          const isActive = location.pathname.startsWith(to);
          return (
            <NavLink
              key={to}
              to={to}
              onClick={() => setSidebarOpen(false)}
              className={`relative flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium transition-colors ${
                isActive
                  ? "text-[var(--green-primary)] dark:text-[var(--green-accent)] font-semibold"
                  : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
              }`}
            >
              {isActive && (
                <motion.span
                  layoutId="workspace-nav-pill"
                  transition={{ type: "spring", stiffness: 360, damping: 30 }}
                  className="absolute inset-0 rounded-xl bg-[var(--green-soft)]"
                />
              )}
              <Icon
                className={`w-4 h-4 shrink-0 relative z-10 ${
                  isActive
                    ? "text-[var(--green-primary)] dark:text-[var(--green-accent)]"
                    : "text-[var(--text-secondary)]"
                }`}
              />
              <span className="relative z-10">{label}</span>
            </NavLink>
          );
        })}

        <div className="pt-4">
          <div className="px-3 py-1.5 text-[10px] font-bold uppercase tracking-[0.14em] text-[var(--text-secondary)]">
            Website
          </div>
          <Link
            to="/"
            onClick={() => setSidebarOpen(false)}
            className="flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-subtle)] transition-all"
          >
            <Home className="w-4 h-4 shrink-0" />
            <span>Back to Home</span>
          </Link>
        </div>
      </nav>

      <div className="p-4 border-t border-[var(--border-color)]">
        <div className="p-3 rounded-xl bg-[var(--bg-main)] border border-[var(--border-color)] text-xs space-y-1.5">
          <div className="flex items-center justify-between">
            <span className="text-[var(--text-secondary)] font-medium flex items-center gap-1.5">
              <Activity
                className={`w-3.5 h-3.5 ${
                  health.status === "online"
                    ? "text-[var(--green-accent)]"
                    : health.status === "offline"
                      ? "text-red-500"
                      : "text-amber-500 animate-pulse"
                }`}
              />
              Forensic API
            </span>
            <span
              className={`font-mono text-[11px] font-semibold ${
                health.status === "online"
                  ? "text-[var(--green-primary)] dark:text-[var(--green-accent)]"
                  : health.status === "offline"
                    ? "text-red-500"
                    : "text-amber-500"
              }`}
            >
              {health.status === "online"
                ? "Online"
                : health.status === "offline"
                  ? "Offline"
                  : "..."}
            </span>
          </div>
          <div className="flex items-center justify-between text-[11px]">
            <span className="text-[var(--text-secondary)]">AI Classifier</span>
            <span className="font-mono text-[var(--text-primary)]">
              {health.aiAvailable ? "Active" : "Modular Slot"}
            </span>
          </div>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex bg-[var(--bg-main)] text-[var(--text-primary)] transition-colors duration-300">
      <aside className="hidden lg:block shrink-0 sticky top-0 h-screen">{SidebarContent}</aside>

      {sidebarOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-black/50 backdrop-blur-sm"
            onClick={() => setSidebarOpen(false)}
          />
          <div className="relative z-10 h-full">{SidebarContent}</div>
        </div>
      )}

      <div className="flex-1 min-w-0 flex flex-col">
        <header className="lg:hidden sticky top-0 z-30 h-14 px-4 border-b border-[var(--border-color)] bg-[var(--bg-card)]/95 backdrop-blur-md flex items-center justify-between">
          <button
            type="button"
            onClick={() => setSidebarOpen(true)}
            className="p-2 rounded-xl border border-[var(--border-color)] bg-[var(--bg-card)] text-[var(--text-primary)]"
            aria-label="Open navigation sidebar"
          >
            <Menu className="w-4 h-4" />
          </button>
          <Link to="/">
            <Logo compact />
          </Link>
          <div className="flex items-center gap-2">
            <ThemeToggle />
            <Link to="/upload" className="sb-btn-primary px-3.5 py-1.5 text-xs">
              Analyze
            </Link>
          </div>
        </header>

        <main className="flex-1">{children}</main>
      </div>
    </div>
  );
}
