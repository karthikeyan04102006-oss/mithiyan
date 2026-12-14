import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowRight, Menu, X } from "lucide-react";
import Logo from "./Logo";
import MagneticButton from "./MagneticButton";
import ThemeToggle from "./ThemeToggle";

const NAV_LINKS = [
  { id: "top", label: "Home", href: "#top" },
  { id: "features", label: "Features", href: "#features" },
  { id: "technology", label: "Technology", href: "#technology" },
  { id: "how-it-works", label: "How It Works", href: "#how-it-works" },
];

export default function Navbar() {
  const [scrolled, setScrolled] = useState(false);
  const [activeSection, setActiveSection] = useState("top");
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const onScroll = () => {
      setScrolled(window.scrollY > 12);
      const offsets = NAV_LINKS.map(({ id }) => {
        const el = document.getElementById(id);
        if (!el) return { id, top: Infinity };
        return { id, top: Math.abs(el.getBoundingClientRect().top - 120) };
      });
      offsets.sort((a, b) => a.top - b.top);
      if (offsets[0]) setActiveSection(offsets[0].id);
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return (
    <header
      className={`sticky top-0 inset-x-0 z-50 backdrop-blur-md border-b transition-all duration-300 ${
        scrolled
          ? "bg-[var(--bg-card)]/96 border-[var(--border-color)] shadow-md shadow-black/5 dark:shadow-black/30"
          : "bg-[var(--bg-main)]/85 border-transparent"
      }`}
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 sm:h-[72px] flex items-center justify-between gap-4">
        <a href="#top" aria-label="ProofLens Home">
          <Logo />
        </a>

        <nav className="hidden md:flex items-center gap-1.5 text-sm font-medium text-[var(--text-secondary)]">
          {NAV_LINKS.map((item) => {
            const active = activeSection === item.id;
            return (
              <a
                key={item.id}
                href={item.href}
                className={`relative px-4 py-2 rounded-full transition-colors ${
                  active
                    ? "text-[var(--green-primary)] dark:text-[var(--green-accent)] font-semibold"
                    : "hover:text-[var(--text-primary)]"
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="smartbiz-nav-pill"
                    transition={{ type: "spring", stiffness: 360, damping: 30 }}
                    className="absolute inset-0 rounded-full bg-[var(--green-soft)] -z-10"
                  />
                )}
                <span>{item.label}</span>
              </a>
            );
          })}
        </nav>

        <div className="hidden md:flex items-center gap-3">
          <Link
            to="/dashboard"
            className="px-4 py-2 rounded-full text-sm font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-subtle)] transition-colors"
          >
            Sign In
          </Link>
          <MagneticButton to="/upload" className="sb-btn-primary px-5 py-2.5 text-sm shadow-sm">
            <span>Get Started</span>
            <ArrowRight className="w-3.5 h-3.5 transition-transform duration-200 group-hover:translate-x-0.5" />
          </MagneticButton>
          <ThemeToggle />
        </div>

        <div className="flex md:hidden items-center gap-2">
          <ThemeToggle />
          <button
            type="button"
            onClick={() => setOpen((v) => !v)}
            className="p-2 rounded-xl border border-[var(--border-color)] bg-[var(--bg-card)] text-[var(--text-primary)]"
            aria-label="Toggle navigation menu"
          >
            {open ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.22 }}
            className="md:hidden overflow-hidden bg-[var(--bg-card)] border-t border-[var(--border-color)] px-5 py-4 space-y-2 text-sm"
          >
            {NAV_LINKS.map((item) => (
              <a
                key={item.id}
                href={item.href}
                onClick={() => setOpen(false)}
                className="block py-2 px-3 rounded-lg text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]"
              >
                {item.label}
              </a>
            ))}
            <div className="pt-3 border-t border-[var(--border-color)] flex flex-col gap-2.5">
              <Link
                to="/dashboard"
                onClick={() => setOpen(false)}
                className="sb-btn-secondary w-full py-2.5 text-sm"
              >
                Sign In
              </Link>
              <Link
                to="/upload"
                onClick={() => setOpen(false)}
                className="sb-btn-primary w-full py-2.5 text-sm"
              >
                Get Started
              </Link>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  );
}
