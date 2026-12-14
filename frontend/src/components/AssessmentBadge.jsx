import { AlertTriangle, CheckCircle2, HelpCircle, ShieldAlert } from "lucide-react";

const STYLES = {
  clear: {
    bg: "bg-[#E9F5EE] dark:bg-[#1B3528] border-[#16A36A]/35 text-[#145C3B] dark:text-[#52D69A]",
    Icon: CheckCircle2,
  },
  warning: {
    bg: "bg-amber-50 dark:bg-amber-500/15 border-amber-300 dark:border-amber-500/35 text-amber-800 dark:text-amber-300",
    Icon: AlertTriangle,
  },
  danger: {
    bg: "bg-red-50 dark:bg-red-500/15 border-red-300 dark:border-red-500/35 text-red-800 dark:text-red-300",
    Icon: ShieldAlert,
  },
  inconclusive: {
    bg: "bg-[var(--bg-subtle)] border-[var(--border-color)] text-[var(--text-secondary)]",
    Icon: HelpCircle,
  },
};

export default function AssessmentBadge({ level = "inconclusive", label, compact = false }) {
  const style = STYLES[level] || STYLES.inconclusive;
  const Icon = style.Icon;

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border font-semibold ${style.bg} ${
        compact ? "px-2.5 py-0.5 text-xs" : "px-3.5 py-1.5 text-xs sm:text-sm"
      }`}
    >
      <Icon className={compact ? "w-3.5 h-3.5 shrink-0" : "w-4 h-4 shrink-0"} />
      <span>{label}</span>
    </span>
  );
}
