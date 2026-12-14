import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { motion } from "framer-motion";
import {
  AlertTriangle,
  ArrowUpRight,
  Bot,
  FileText,
  Image as ImageIcon,
  ShieldCheck,
  UploadCloud,
} from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import AnimatedNumber from "../components/AnimatedNumber";
import AssessmentBadge from "../components/AssessmentBadge";
import MagneticButton from "../components/MagneticButton";
import { DashboardSkeleton } from "../components/SkeletonLoader";
import { useTheme } from "../context/ThemeContext";
import { checkHealth, fetchHistory, getReportDownloadUrl, resolveApiUrl } from "../services/api";

export default function DashboardPage() {
  const { isDark } = useTheme();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [stats, setStats] = useState(null);
  const [items, setItems] = useState([]);
  const [health, setHealth] = useState(null);

  useEffect(() => {
    let active = true;
    Promise.all([fetchHistory(25), checkHealth().catch(() => null)])
      .then(([histData, healthData]) => {
        if (!active) return;
        setStats(histData.stats);
        setItems(histData.items || []);
        setHealth(healthData);
      })
      .catch((err) => {
        if (active) setError(err.message || "Failed to load dashboard data.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  if (loading) {
    return <DashboardSkeleton />;
  }

  const breakdownColors = {
    "No Strong Indicators": isDark ? "#52D69A" : "#16A36A",
    "Potential Manipulation": "#D97706",
    "Possible AI Content": "#DC2626",
    Inconclusive: isDark ? "#7E9487" : "#647067",
  };

  const chartGrid = isDark ? "#293B31" : "#E1EAE3";
  const chartText = isDark ? "#B8C9BE" : "#52645A";
  const tooltipStyle = {
    backgroundColor: isDark ? "#17231D" : "#FFFFFF",
    borderColor: isDark ? "#293B31" : "#E1EAE3",
    borderRadius: "12px",
    color: isDark ? "#FFFFFF" : "#14231B",
    fontSize: "12px",
  };

  const statCards = [
    {
      label: "Total Investigations",
      value: stats?.total_analyzed ?? 0,
      isNumeric: true,
      sub: "Verified evidence files",
      icon: ImageIcon,
      highlight: "text-[var(--green-primary)] dark:text-[var(--green-accent)]",
    },
    {
      label: "Manipulation Indicators",
      value: stats?.potential_manipulation_count ?? 0,
      isNumeric: true,
      sub: "Elevated ELA or metadata warnings",
      icon: AlertTriangle,
      highlight: "text-amber-600 dark:text-amber-400",
    },
    {
      label: "AI Model Assessments",
      value: health?.ai_detector?.available
        ? `${stats?.ai_flagged_count ?? 0} / ${stats?.ai_evaluated_count ?? 0}`
        : stats?.ai_flagged_count > 0
          ? `${stats.ai_flagged_count} (Metadata)`
          : "Slot Standby",
      isNumeric: false,
      sub: health?.ai_detector?.available
        ? `Active: ${health.ai_detector.model_name}`
        : "Modular PyTorch / HF slot",
      icon: Bot,
      highlight: "text-[var(--text-primary)]",
    },
    {
      label: "No Strong Indicators",
      value: stats?.no_strong_indicators_count ?? 0,
      isNumeric: true,
      sub: "Uniform ELA & clean metadata",
      icon: ShieldCheck,
      highlight: "text-[var(--green-accent)]",
    },
  ];

  const nonZeroBreakdown = (stats?.breakdown || [])
    .filter((b) => b.value > 0)
    .map((b) => ({
      ...b,
      color: breakdownColors[b.name] || b.color,
    }));

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-[var(--text-primary)]">
            Investigation Dashboard
          </h1>
          <p className="text-sm text-[var(--text-secondary)] mt-1">
            Overview of analyzed digital evidence, forensic indicator trends, and case history.
          </p>
        </div>
        <MagneticButton to="/upload" className="sb-btn-primary px-6 py-2.5 text-sm shadow-sm">
          <UploadCloud className="w-4 h-4" />
          <span>Start Free Analysis</span>
        </MagneticButton>
      </div>

      {error && (
        <div className="p-4 rounded-xl bg-red-50 dark:bg-red-500/15 border border-red-200 dark:border-red-500/35 text-red-700 dark:text-red-300 text-sm">
          {error}
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
        {statCards.map(({ label, value, isNumeric, sub, icon: Icon, highlight }, idx) => (
          <motion.div
            key={label}
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: idx * 0.05, duration: 0.35 }}
            className="sb-card-hover p-5"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-[11px] font-bold uppercase tracking-[0.12em] text-[var(--text-secondary)]">
                  {label}
                </p>
                <p className={`text-2xl sm:text-3xl font-extrabold mt-2 ${highlight}`}>
                  {isNumeric ? <AnimatedNumber value={value} /> : value}
                </p>
                <p className="text-xs text-[var(--text-secondary)] mt-1">{sub}</p>
              </div>
              <div className="w-10 h-10 rounded-xl bg-[var(--green-soft)] flex items-center justify-center shrink-0">
                <Icon className="w-4 h-4 text-[var(--green-primary)] dark:text-[var(--green-accent)]" />
              </div>
            </div>
          </motion.div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 sb-panel p-6">
          <div className="mb-5">
            <h2 className="text-base font-bold text-[var(--text-primary)]">Verification Activity</h2>
            <p className="text-xs text-[var(--text-secondary)] mt-0.5">
              Daily volume categorized by forensic assessment level
            </p>
          </div>
          {stats?.timeline?.length > 0 ? (
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={stats.timeline}>
                  <CartesianGrid strokeDasharray="3 3" stroke={chartGrid} />
                  <XAxis dataKey="date" stroke={chartText} fontSize={11} />
                  <YAxis stroke={chartText} fontSize={11} allowDecimals={false} />
                  <Tooltip contentStyle={tooltipStyle} />
                  <Bar
                    dataKey="clear"
                    name="No Strong Indicators"
                    stackId="a"
                    fill={isDark ? "#52D69A" : "#16A36A"}
                  />
                  <Bar
                    dataKey="inconclusive"
                    name="Inconclusive"
                    stackId="a"
                    fill={isDark ? "#647067" : "#94A3B8"}
                  />
                  <Bar
                    dataKey="flagged"
                    name="Flagged / Manipulation"
                    stackId="a"
                    fill="#D97706"
                    radius={[4, 4, 0, 0]}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <div className="h-64 flex flex-col items-center justify-center text-center border border-dashed border-[var(--border-color)] rounded-xl p-6 bg-[var(--bg-main)]">
              <p className="text-sm text-[var(--text-primary)] font-semibold">
                No investigations recorded yet
              </p>
              <p className="text-xs text-[var(--text-secondary)] mt-1 mb-4">
                Upload an image or test a demo sample to populate analytics.
              </p>
              <Link
                to="/upload"
                className="text-xs font-semibold text-[var(--green-primary)] dark:text-[var(--green-accent)] hover:underline inline-flex items-center gap-1"
              >
                <span>Start First Analysis</span>
                <ArrowUpRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          )}
        </div>

        <div className="sb-panel p-6">
          <h2 className="text-base font-bold text-[var(--text-primary)]">Assessment Breakdown</h2>
          <p className="text-xs text-[var(--text-secondary)] mt-0.5 mb-4">
            Distribution across stored cases
          </p>
          {nonZeroBreakdown.length > 0 ? (
            <>
              <div className="h-48">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={nonZeroBreakdown}
                      dataKey="value"
                      nameKey="name"
                      cx="50%"
                      cy="50%"
                      innerRadius={48}
                      outerRadius={74}
                      paddingAngle={3}
                    >
                      {nonZeroBreakdown.map((entry) => (
                        <Cell
                          key={entry.name}
                          fill={entry.color}
                          stroke={isDark ? "#17231D" : "#FFFFFF"}
                          strokeWidth={2}
                        />
                      ))}
                    </Pie>
                    <Tooltip contentStyle={tooltipStyle} />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <div className="space-y-2.5 mt-3">
                {nonZeroBreakdown.map((entry) => (
                  <div key={entry.name} className="flex items-center justify-between text-xs">
                    <span className="flex items-center gap-2 text-[var(--text-secondary)]">
                      <span
                        className="w-2.5 h-2.5 rounded-full"
                        style={{ backgroundColor: entry.color }}
                      />
                      {entry.name}
                    </span>
                    <span className="font-mono font-semibold text-[var(--text-primary)]">
                      {entry.value}
                    </span>
                  </div>
                ))}
              </div>
            </>
          ) : (
            <div className="h-56 flex items-center justify-center text-xs text-[var(--text-secondary)] border border-dashed border-[var(--border-color)] rounded-xl bg-[var(--bg-main)]">
              Awaiting investigation data
            </div>
          )}
        </div>
      </div>

      <div className="sb-panel overflow-hidden">
        <div className="p-6 border-b border-[var(--border-color)] flex items-center justify-between">
          <div>
            <h2 className="text-base font-bold text-[var(--text-primary)]">Recent Activity</h2>
            <p className="text-xs text-[var(--text-secondary)] mt-0.5">
              Latest forensic verifications
            </p>
          </div>
          <Link
            to="/history"
            className="text-xs font-semibold text-[var(--green-primary)] dark:text-[var(--green-accent)] hover:underline"
          >
            View All Cases →
          </Link>
        </div>

        {items.length === 0 ? (
          <div className="p-10 text-center text-sm text-[var(--text-secondary)]">
            No images analyzed yet. Visit{" "}
            <Link
              to="/upload"
              className="text-[var(--green-primary)] dark:text-[var(--green-accent)] font-semibold hover:underline"
            >
              Analyze Image
            </Link>{" "}
            to upload an image or load a demo sample.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-[var(--bg-main)] text-[11px] uppercase tracking-wider text-[var(--text-secondary)]">
                <tr>
                  <th className="py-3 px-5">Evidence</th>
                  <th className="py-3 px-5">Properties</th>
                  <th className="py-3 px-5">ELA Regions</th>
                  <th className="py-3 px-5">Assessment</th>
                  <th className="py-3 px-5">Timestamp</th>
                  <th className="py-3 px-5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-color)]">
                {items.slice(0, 6).map((row) => (
                  <tr
                    key={row.id}
                    className="hover:bg-[var(--bg-subtle)]/70 transition-colors"
                  >
                    <td className="py-3.5 px-5">
                      <div className="flex items-center gap-3">
                        <img
                          src={resolveApiUrl(row.thumbnail_url)}
                          alt={row.filename}
                          className="w-10 h-10 rounded-lg object-cover border border-[var(--border-color)] bg-[var(--bg-main)]"
                        />
                        <div>
                          <div className="font-semibold text-[var(--text-primary)] truncate max-w-[200px]">
                            {row.filename}
                          </div>
                          <div className="text-[11px] font-mono text-[var(--text-secondary)]">
                            {row.sha256.slice(0, 14)}...
                          </div>
                        </div>
                      </div>
                    </td>
                    <td className="py-3.5 px-5 text-xs font-mono text-[var(--text-secondary)]">
                      {row.width}×{row.height} • {row.format}
                    </td>
                    <td className="py-3.5 px-5 text-xs font-mono font-semibold text-[var(--green-primary)] dark:text-[var(--green-accent)]">
                      {row.suspicious_region_count} region(s)
                    </td>
                    <td className="py-3.5 px-5">
                      <AssessmentBadge
                        level={row.assessment_level}
                        label={row.assessment}
                        compact
                      />
                    </td>
                    <td className="py-3.5 px-5 text-xs text-[var(--text-secondary)] whitespace-nowrap">
                      {row.created_at}
                    </td>
                    <td className="py-3.5 px-5 text-right">
                      <div className="inline-flex items-center gap-2">
                        <Link
                          to={`/results/${row.id}`}
                          className="px-3.5 py-1.5 rounded-full bg-[var(--green-soft)] hover:bg-[var(--green-primary)] text-[var(--green-primary)] dark:text-[var(--green-accent)] hover:text-white dark:hover:text-white text-xs font-semibold transition-colors"
                        >
                          Open Report
                        </Link>
                        <a
                          href={getReportDownloadUrl(row.id)}
                          className="p-1.5 rounded-lg bg-[var(--bg-card)] hover:bg-[var(--bg-subtle)] border border-[var(--border-color)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                          title="Download PDF Report"
                        >
                          <FileText className="w-3.5 h-3.5" />
                        </a>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
