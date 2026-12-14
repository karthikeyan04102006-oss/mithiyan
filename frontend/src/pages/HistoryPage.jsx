import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { motion } from "framer-motion";
import {
  Download,
  Eye,
  FolderOpen,
  Loader2,
  Search,
  Trash2,
  UploadCloud,
} from "lucide-react";
import AssessmentBadge from "../components/AssessmentBadge";
import MagneticButton from "../components/MagneticButton";
import { HistorySkeleton } from "../components/SkeletonLoader";
import TiltImageCard from "../components/TiltImageCard";
import {
  deleteAnalysis,
  fetchHistory,
  formatBytes,
  getReportDownloadUrl,
  resolveApiUrl,
} from "../services/api";

export default function HistoryPage() {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [query, setQuery] = useState("");
  const [deletingId, setDeletingId] = useState("");

  async function load() {
    setLoading(true);
    setError("");
    try {
      const data = await fetchHistory(150);
      setItems(data.items || []);
    } catch (err) {
      setError(err.message || "Failed to load history.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
  }, []);

  async function handleDelete(id, filename) {
    if (!window.confirm(`Delete investigation record for "${filename}"?`)) return;
    setDeletingId(id);
    try {
      await deleteAnalysis(id);
      setItems((prev) => prev.filter((item) => item.id !== id));
    } catch (err) {
      setError(err.message || "Failed to delete analysis record.");
    } finally {
      setDeletingId("");
    }
  }

  const filtered = items.filter(
    (item) =>
      !query ||
      item.filename.toLowerCase().includes(query.toLowerCase()) ||
      item.assessment.toLowerCase().includes(query.toLowerCase()) ||
      item.sha256.toLowerCase().includes(query.toLowerCase())
  );

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-[var(--text-primary)]">
            Analysis History
          </h1>
          <p className="text-sm text-[var(--text-secondary)] mt-1">
            Browse completed verifications, inspect reports, export PDFs, or clear records.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <div className="relative w-full sm:w-64">
            <Search className="w-4 h-4 text-[var(--text-secondary)] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search filename, hash, status..."
              className="w-full pl-9 pr-3 py-2.5 rounded-xl bg-[var(--bg-card)] border border-[var(--border-color)] text-xs text-[var(--text-primary)] placeholder:text-[var(--text-secondary)] focus:outline-none focus:border-[var(--green-accent)]"
            />
          </div>
          <MagneticButton to="/upload" className="sb-btn-primary px-5 py-2.5 text-xs shrink-0">
            <UploadCloud className="w-4 h-4" />
            <span>New</span>
          </MagneticButton>
        </div>
      </div>

      {error && (
        <div className="p-4 rounded-xl bg-red-50 dark:bg-red-500/15 border border-red-200 dark:border-red-500/35 text-red-700 dark:text-red-300 text-sm">
          {error}
        </div>
      )}

      {loading ? (
        <HistorySkeleton />
      ) : filtered.length === 0 ? (
        <div className="sb-panel p-14 text-center space-y-4">
          <FolderOpen className="w-10 h-10 text-[var(--text-secondary)] mx-auto" />
          <h2 className="text-lg font-bold text-[var(--text-primary)]">
            {items.length === 0 ? "No Forensic Records Yet" : "No Matching Records"}
          </h2>
          <p className="text-sm text-[var(--text-secondary)] max-w-md mx-auto">
            {items.length === 0
              ? "Start an investigation by uploading an image or loading a synthetic demo sample."
              : "Try clearing your search query to view all stored cases."}
          </p>
          {items.length === 0 && (
            <MagneticButton to="/upload" className="sb-btn-primary px-6 py-2.5 text-sm">
              <UploadCloud className="w-4 h-4" />
              <span>Start Free Analysis</span>
            </MagneticButton>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {filtered.map((item, idx) => (
            <motion.div
              key={item.id}
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: Math.min(idx * 0.04, 0.3), duration: 0.3 }}
            >
              <TiltImageCard className="flex flex-col h-full">
                <div className="relative h-44 bg-[var(--bg-main)] border-b border-[var(--border-color)] overflow-hidden">
                  <img
                    src={resolveApiUrl(item.thumbnail_url)}
                    alt={item.filename}
                    className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                  />
                  <div className="absolute bottom-2.5 left-2.5 right-2.5 flex justify-between items-center gap-2">
                    <span className="px-2 py-0.5 rounded-md bg-[var(--bg-card)]/90 border border-[var(--border-color)] text-[11px] font-mono font-semibold text-[var(--text-primary)]">
                      {item.width}×{item.height} • {item.format}
                    </span>
                    <span className="px-2 py-0.5 rounded-md bg-[var(--bg-card)]/90 border border-[var(--border-color)] text-[11px] font-mono text-[var(--text-secondary)]">
                      {formatBytes(item.size_bytes)}
                    </span>
                  </div>
                </div>

                <div className="p-5 flex-1 flex flex-col justify-between gap-4">
                  <div className="space-y-2.5">
                    <div
                      className="font-bold text-[var(--text-primary)] truncate"
                      title={item.filename}
                    >
                      {item.filename}
                    </div>
                    <AssessmentBadge
                      level={item.assessment_level}
                      label={item.assessment}
                      compact
                    />
                    <div className="text-[11px] text-[var(--text-secondary)] font-mono space-y-0.5 pt-1">
                      <div>Date: {item.created_at}</div>
                      <div>SHA-256: {item.sha256.slice(0, 20)}...</div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 pt-3 border-t border-[var(--border-color)]">
                    <Link
                      to={`/results/${item.id}`}
                      className="flex-1 inline-flex items-center justify-center gap-1.5 py-2 rounded-full bg-[var(--green-soft)] hover:bg-[var(--green-primary)] text-[var(--green-primary)] dark:text-[var(--green-accent)] hover:text-white dark:hover:text-white text-xs font-semibold transition-colors"
                    >
                      <Eye className="w-3.5 h-3.5" />
                      <span>View Report</span>
                    </Link>
                    <a
                      href={getReportDownloadUrl(item.id)}
                      className="p-2 rounded-full bg-[var(--bg-card)] hover:bg-[var(--bg-subtle)] border border-[var(--border-color)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors"
                      title="Download PDF"
                    >
                      <Download className="w-4 h-4" />
                    </a>
                    <button
                      type="button"
                      disabled={deletingId === item.id}
                      onClick={() => handleDelete(item.id, item.filename)}
                      className="p-2 rounded-full bg-red-50 dark:bg-red-500/15 hover:bg-red-100 dark:hover:bg-red-500/25 border border-red-200 dark:border-red-500/35 text-red-700 dark:text-red-300 transition-colors"
                      title="Delete record"
                    >
                      {deletingId === item.id ? (
                        <Loader2 className="w-4 h-4 animate-spin" />
                      ) : (
                        <Trash2 className="w-4 h-4" />
                      )}
                    </button>
                  </div>
                </div>
              </TiltImageCard>
            </motion.div>
          ))}
        </div>
      )}
    </div>
  );
}
