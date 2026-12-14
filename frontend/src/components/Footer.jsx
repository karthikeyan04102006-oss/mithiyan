import { Link } from "react-router-dom";
import Logo from "./Logo";

export default function Footer() {
  return (
    <footer className="border-t border-[var(--border-color)] bg-[var(--bg-subtle)] text-[var(--text-secondary)] transition-colors duration-300">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-10">
          <div className="lg:col-span-2 space-y-4">
            <Logo />
            <p className="text-sm text-[var(--text-secondary)] leading-relaxed max-w-sm">
              Commercial-grade digital image verification platform combining Error Level Analysis,
              metadata auditing, SHA-256 hashing, and modular AI detection.
            </p>
          </div>

          <div className="space-y-3 text-sm">
            <div className="text-xs font-semibold uppercase tracking-[0.14em] text-[var(--text-primary)]">
              Product
            </div>
            <ul className="space-y-2.5">
              <li>
                <Link to="/upload" className="hover:text-[var(--green-accent)] transition-colors">
                  Start Free Analysis
                </Link>
              </li>
              <li>
                <Link to="/dashboard" className="hover:text-[var(--green-accent)] transition-colors">
                  Dashboard
                </Link>
              </li>
              <li>
                <Link to="/compare" className="hover:text-[var(--green-accent)] transition-colors">
                  Image Comparison
                </Link>
              </li>
              <li>
                <Link to="/history" className="hover:text-[var(--green-accent)] transition-colors">
                  Analysis History
                </Link>
              </li>
            </ul>
          </div>

          <div className="space-y-3 text-sm">
            <div className="text-xs font-semibold uppercase tracking-[0.14em] text-[var(--text-primary)]">
              Technology
            </div>
            <ul className="space-y-2.5">
              <li>
                <a href="#features" className="hover:text-[var(--green-accent)] transition-colors">
                  AI Image Verification
                </a>
              </li>
              <li>
                <a href="#technology" className="hover:text-[var(--green-accent)] transition-colors">
                  Error Level Analysis
                </a>
              </li>
              <li>
                <a href="#technology" className="hover:text-[var(--green-accent)] transition-colors">
                  Metadata Extraction
                </a>
              </li>
              <li>
                <a href="#technology" className="hover:text-[var(--green-accent)] transition-colors">
                  SHA-256 Integrity
                </a>
              </li>
            </ul>
          </div>

          <div className="space-y-3 text-sm">
            <div className="text-xs font-semibold uppercase tracking-[0.14em] text-[var(--text-primary)]">
              About
            </div>
            <ul className="space-y-2.5">
              <li>
                <a href="#how-it-works" className="hover:text-[var(--green-accent)] transition-colors">
                  How It Works
                </a>
              </li>
              <li>
                <span>CSE AI & ML Project</span>
              </li>
              <li>
                <a
                  href="mailto:support@prooflens.local"
                  className="hover:text-[var(--green-accent)] transition-colors"
                >
                  support@prooflens.local
                </a>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-12 pt-7 border-t border-[var(--border-color)] flex flex-col sm:flex-row justify-between items-center gap-4 text-xs text-[var(--text-secondary)]">
          <span>© {new Date().getFullYear()} ProofLens. All rights reserved.</span>
          <span>
            Forensic results provide technical indicators and do not constitute definitive legal
            proof.
          </span>
        </div>
      </div>
    </footer>
  );
}
