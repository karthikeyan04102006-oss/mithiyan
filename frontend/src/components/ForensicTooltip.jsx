import { useState } from "react";
import { HelpCircle } from "lucide-react";

export default function ForensicTooltip({ term, explanation }) {
  const [open, setOpen] = useState(false);

  return (
    <span
      className="relative inline-flex items-center align-middle ml-1.5"
      onMouseEnter={() => setOpen(true)}
      onMouseLeave={() => setOpen(false)}
    >
      <button
        type="button"
        aria-label={`Explain ${term}`}
        onFocus={() => setOpen(true)}
        onBlur={() => setOpen(false)}
        onClick={() => setOpen((v) => !v)}
        className="text-[var(--text-secondary)] hover:text-[var(--green-accent)] focus:outline-none focus:text-[var(--green-accent)] transition-colors"
      >
        <HelpCircle className="w-3.5 h-3.5" />
      </button>
      {open && (
        <span
          role="tooltip"
          className="absolute z-50 bottom-full left-1/2 -translate-x-1/2 mb-2 w-64 p-3 rounded-xl bg-[var(--bg-card)] border border-[var(--border-color)] shadow-xl text-xs leading-relaxed text-[var(--text-primary)] pointer-events-none"
        >
          <span className="block font-semibold text-[var(--green-primary)] dark:text-[var(--green-accent)] mb-1">
            {term}
          </span>
          <span className="text-[var(--text-secondary)]">{explanation}</span>
        </span>
      )}
    </span>
  );
}
