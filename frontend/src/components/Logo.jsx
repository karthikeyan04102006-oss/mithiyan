import { ScanSearch } from "lucide-react";

export default function Logo({ compact = false }) {
  return (
    <div className="inline-flex items-center gap-2.5 group">
      <div className="w-9 h-9 rounded-xl bg-[var(--green-soft)] border border-[var(--border-color)] flex items-center justify-center transition-colors group-hover:bg-[var(--green-primary)] group-hover:border-[var(--green-primary)]">
        <ScanSearch className="w-4 h-4 text-[var(--green-primary)] group-hover:text-white transition-colors" />
      </div>
      <div className="leading-tight">
        <span className="text-[18px] font-extrabold tracking-tight text-[var(--text-primary)]">
          Proof<span className="text-[var(--green-accent)]">Lens</span>
        </span>
        {!compact && (
          <span className="block text-[10px] font-medium uppercase tracking-[0.14em] text-[var(--text-secondary)]">
            Image Verification
          </span>
        )}
      </div>
    </div>
  );
}
