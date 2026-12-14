import { useEffect, useState } from "react";
import { Link, useLocation, useParams } from "react-router-dom";
import { motion } from "framer-motion";
import {
  AlertTriangle,
  Bot,
  Camera,
  Check,
  Copy,
  Download,
  FileWarning,
  Fingerprint,
  GitCompare,
  Layers,
  Search,
  ShieldAlert,
  Sparkles,
  UploadCloud,
} from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import AnimatedNumber from "../components/AnimatedNumber";
import AssessmentBadge from "../components/AssessmentBadge";
import BeforeAfterSlider from "../components/BeforeAfterSlider";
import ForensicTooltip from "../components/ForensicTooltip";
import MagneticButton from "../components/MagneticButton";
import { ResultsSkeleton } from "../components/SkeletonLoader";
import { useTheme } from "../context/ThemeContext";
import {
  fetchAnalysisById,
  formatBytes,
  getReportDownloadUrl,
  resolveApiUrl,
} from "../services/api";

const VIEW_MODES = [
  { id: "beforeAfter", label: "Before / After" },
  { id: "regions", label: "Suspicious Regions" },
  { id: "ela", label: "ELA Map" },
  { id: "heatmap", label: "ELA Heatmap" },
  { id: "original", label: "Original" },
  { id: "blend", label: "Blend" },
];

export default function ResultsPage() {
  const { id } = useParams();
  const location = useLocation();
  const { isDark } = useTheme();
  const stateAnalysis = location.state?.analysis;

  const [analysis, setAnalysis] = useState(
    stateAnalysis && stateAnalysis.id === id ? stateAnalysis : null
  );
  const [loading, setLoading] = useState(!analysis);
  const [error, setError] = useState("");

  const [viewMode, setViewMode] = useState("beforeAfter");
  const [blendOpacity, setBlendOpacity] = useState(65);
  const [copiedHash, setCopiedHash] = useState(false);
  const [metaSearch, setMetaSearch] = useState("");

  useEffect(() => {
    if (stateAnalysis && stateAnalysis.id === id) {
      setAnalysis(stateAnalysis);
      setLoading(false);
      return;
    }
    let active = true;
    setLoading(true);
    fetchAnalysisById(id)
      .then((res) => {
        if (active) setAnalysis(res);
      })
      .catch((err) => {
        if (active) setError(err.message || "Failed to load forensic report.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [id, stateAnalysis]);

  function copySha256(hash) {
    navigator.clipboard?.writeText(hash);
    setCopiedHash(true);
    setTimeout(() => setCopiedHash(false), 1800);
  }

  if (loading) {
    return <ResultsSkeleton />;
  }

  if (error || !analysis) {
    return (
      <div className="max-w-3xl mx-auto px-6 py-16">
        <div className="sb-panel p-8 text-center space-y-4">
          <AlertTriangle className="w-10 h-10 text-amber-500 mx-auto" />
          <h1 className="text-xl font-bold text-[var(--text-primary)]">
            Forensic Report Not Found
          </h1>
          <p className="text-sm text-[var(--text-secondary)]">
            {error || "Unable to locate this investigation record."}
          </p>
          <Link to="/history" className="sb-btn-primary px-6 py-2.5 text-sm">
            Back to Case History
          </Link>
        </div>
      </div>
    );
  }

  const { overall_assessment: overall, ai_detection: ai, ela, metadata, integrity, artifacts } =
    analysis;
  const props = metadata.properties;
  const summary = metadata.summary;

  const origSrc = resolveApiUrl(artifacts?.original_url);
  const elaSrc = ela?.visualizations?.ela_map || resolveApiUrl(artifacts?.ela_map_url);
  const heatSrc = ela?.visualizations?.ela_heatmap || resolveApiUrl(artifacts?.ela_heatmap_url);
  const regSrc =
    ela?.visualizations?.suspicious_regions_overlay ||
    resolveApiUrl(artifacts?.suspicious_regions_url);

  const combinedMetaEntries = [
    ...Object.entries(metadata.exif || {}).map(([k, v]) => ({ group: "EXIF", key: k, value: v })),
    ...Object.entries(metadata.gps || {}).map(([k, v]) => ({ group: "GPS", key: k, value: v })),
    ...Object.entries(metadata.container_info || {}).map(([k, v]) => ({
      group: "Container",
      key: k,
      value: v,
    })),
  ].filter(
    (entry) =>
      !metaSearch ||
      entry.key.toLowerCase().includes(metaSearch.toLowerCase()) ||
      String(entry.value).toLowerCase().includes(metaSearch.toLowerCase())
  );

  const aiChartData = ai.available
    ? [
        { name: "AI Likelihood", value: ai.ai_likelihood ?? 0, color: "#DC2626" },
        { name: "Non-AI Likelihood", value: ai.human_likelihood ?? 0, color: isDark ? "#52D69A" : "#16A36A" },
      ]
    : null;

  const elaRegionChartData =
    ela.suspicious_regions.length > 0
      ? ela.suspicious_regions.map((r) => ({
          name: r.id,
          score: r.anomaly_score,
          color: r.anomaly_score >= 5 ? "#DC2626" : "#D97706",
        }))
      : [
          { name: "Mean ELA", score: ela.metrics.mean_error, color: isDark ? "#168653" : "#145C3B" },
          { name: "Std Dev", score: ela.metrics.std_error, color: isDark ? "#52D69A" : "#16A36A" },
          { name: "99th Pct", score: ela.metrics.p99_error, color: isDark ? "#B8C9BE" : "#52645A" },
        ];

  const chartGrid = isDark ? "#293B31" : "#E1EAE3";
  const chartText = isDark ? "#B8C9BE" : "#52645A";
  const tooltipStyle = {
    backgroundColor: isDark ? "#17231D" : "#FFFFFF",
    borderColor: isDark ? "#293B31" : "#E1EAE3",
    borderRadius: "10px",
    color: isDark ? "#FFFFFF" : "#14231B",
    fontSize: "11px",
  };

  const moduleReveal = (delay) => ({
    initial: { opacity: 0, y: 14 },
    animate: { opacity: 1, y: 0 },
    transition: { duration: 0.38, delay, ease: [0.22, 1, 0.36, 1] },
  });

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-7">
      <motion.div
        {...moduleReveal(0)}
        className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4"
      >
        <div>
          <div className="flex items-center gap-2 text-xs font-mono text-[var(--green-primary)] dark:text-[var(--green-accent)] font-semibold mb-1">
            <span>CASE {analysis.id}</span>
            <span className="text-[var(--text-secondary)]">•</span>
            <span className="text-[var(--text-secondary)]">{analysis.analyzed_at}</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-[var(--text-primary)] break-all">
            {analysis.filename}
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <MagneticButton
            href={getReportDownloadUrl(analysis.id)}
            className="sb-btn-primary px-5 py-2.5 text-sm shadow-sm"
          >
            <Download className="w-4 h-4" />
            <span>Download PDF Report</span>
          </MagneticButton>
          <MagneticButton to="/compare" className="sb-btn-secondary px-5 py-2.5 text-sm">
            <GitCompare className="w-4 h-4" />
            <span>Compare</span>
          </MagneticButton>
          <MagneticButton to="/upload" className="sb-btn-secondary px-5 py-2.5 text-sm">
            <UploadCloud className="w-4 h-4" />
            <span>New Analysis</span>
          </MagneticButton>
        </div>
      </motion.div>

      <motion.div
        {...moduleReveal(0.06)}
        className="sb-panel p-6 border-l-4 border-l-[var(--green-primary)] space-y-3"
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 flex-wrap">
            <span className="text-[11px] uppercase tracking-[0.12em] font-bold text-[var(--text-secondary)]">
              Overall Assessment
            </span>
            <AssessmentBadge level={overall.level} label={overall.label} />
          </div>
          <span className="text-xs font-mono text-[var(--text-secondary)]">
            {props.width}×{props.height} px • {props.format} • {formatBytes(props.size_bytes)}
          </span>
        </div>
        <p className="text-sm text-[var(--text-primary)] leading-relaxed">{overall.explanation}</p>
      </motion.div>

      <motion.div {...moduleReveal(0.12)} className="sb-panel p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h2 className="text-lg font-bold text-[var(--text-primary)] flex items-center gap-2">
              <Layers className="w-5 h-5 text-[var(--green-primary)] dark:text-[var(--green-accent)]" />
              <span>ELA & Regional Forensics</span>
              <ForensicTooltip
                term="Error Level Analysis (ELA)"
                explanation="Resaves the image at a controlled JPEG quality and measures absolute pixel differences."
              />
            </h2>
            <p className="text-xs text-[var(--text-secondary)] mt-0.5">
              JPEG Quality Q={ela.quality_used} • Amplification {ela.amplification_scale}×
            </p>
          </div>

          <div className="flex flex-wrap gap-1 bg-[var(--bg-main)] p-1 rounded-full border border-[var(--border-color)]">
            {VIEW_MODES.map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => setViewMode(m.id)}
                className={`px-3 py-1.5 rounded-full text-xs font-semibold transition-all ${
                  viewMode === m.id
                    ? "bg-[var(--green-primary)] text-white"
                    : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                }`}
              >
                {m.label}
              </button>
            ))}
          </div>
        </div>

        {viewMode === "blend" && (
          <div className="flex items-center gap-4 px-4 py-2.5 rounded-xl bg-[var(--bg-main)] border border-[var(--border-color)] text-xs">
            <span className="text-[var(--text-primary)] font-semibold">Heatmap Blend Opacity:</span>
            <input
              type="range"
              min={0}
              max={100}
              value={blendOpacity}
              onChange={(e) => setBlendOpacity(Number(e.target.value))}
              className="flex-1 max-w-xs accent-[#16A36A]"
            />
            <span className="font-mono text-[var(--green-primary)] dark:text-[var(--green-accent)] font-bold w-10">
              {blendOpacity}%
            </span>
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-8 bg-[var(--bg-main)] border border-[var(--border-color)] rounded-xl p-3 flex items-center justify-center min-h-[340px] relative overflow-hidden">
            {viewMode === "beforeAfter" && (
              <BeforeAfterSlider
                beforeSrc={origSrc}
                afterSrc={regSrc}
                beforeLabel="Original"
                afterLabel="Suspicious Regions"
                className="w-full"
              />
            )}
            {viewMode === "original" && (
              <img src={origSrc} alt="Original evidence" className="max-h-[480px] w-auto rounded-lg" />
            )}
            {viewMode === "ela" && (
              <img src={elaSrc} alt="ELA difference map" className="max-h-[480px] w-auto rounded-lg" />
            )}
            {viewMode === "heatmap" && (
              <img src={heatSrc} alt="ELA heatmap" className="max-h-[480px] w-auto rounded-lg" />
            )}
            {viewMode === "regions" && (
              <img
                src={regSrc}
                alt="Suspicious regions overlay"
                className="max-h-[480px] w-auto rounded-lg"
              />
            )}
            {viewMode === "blend" && (
              <div className="relative inline-block">
                <img
                  src={origSrc}
                  alt="Base image"
                  className="max-h-[480px] w-auto rounded-lg block"
                />
                <img
                  src={heatSrc}
                  alt="ELA heatmap blend"
                  style={{ opacity: blendOpacity / 100 }}
                  className="absolute inset-0 w-full h-full object-contain rounded-lg pointer-events-none"
                />
              </div>
            )}
          </div>

          <div className="lg:col-span-4 space-y-4">
            <div className="p-4 rounded-xl bg-[var(--bg-main)] border border-[var(--border-color)] space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold uppercase tracking-[0.12em] text-[var(--text-secondary)]">
                  ELA Residual Stats
                </span>
                <span
                  className={`px-2 py-0.5 rounded-md text-[11px] font-bold uppercase ${
                    ela.indicator_level === "elevated"
                      ? "bg-amber-100 dark:bg-amber-500/20 text-amber-800 dark:text-amber-300"
                      : "bg-[var(--green-soft)] text-[var(--green-primary)] dark:text-[var(--green-accent)]"
                  }`}
                >
                  {ela.indicator_level}
                </span>
              </div>

              <div className="grid grid-cols-2 gap-2.5 text-xs">
                <div className="p-2.5 rounded-lg bg-[var(--bg-card)] border border-[var(--border-color)]">
                  <div className="text-[var(--text-secondary)]">Mean Error</div>
                  <div className="font-mono font-bold text-[var(--text-primary)] text-sm mt-0.5">
                    <AnimatedNumber value={ela.metrics.mean_error} decimals={3} />
                  </div>
                </div>
                <div className="p-2.5 rounded-lg bg-[var(--bg-card)] border border-[var(--border-color)]">
                  <div className="text-[var(--text-secondary)]">Std Dev</div>
                  <div className="font-mono font-bold text-[var(--text-primary)] text-sm mt-0.5">
                    <AnimatedNumber value={ela.metrics.std_error} decimals={3} />
                  </div>
                </div>
                <div className="p-2.5 rounded-lg bg-[var(--bg-card)] border border-[var(--border-color)]">
                  <div className="text-[var(--text-secondary)]">99th Pct</div>
                  <div className="font-mono font-bold text-[var(--text-primary)] text-sm mt-0.5">
                    <AnimatedNumber value={ela.metrics.p99_error} decimals={2} />
                  </div>
                </div>
                <div className="p-2.5 rounded-lg bg-[var(--bg-card)] border border-[var(--border-color)]">
                  <div className="text-[var(--text-secondary)]">Max Diff</div>
                  <div className="font-mono font-bold text-[var(--text-primary)] text-sm mt-0.5">
                    <AnimatedNumber value={ela.metrics.max_error} decimals={1} />
                  </div>
                </div>
              </div>

              <p className="text-xs text-[var(--text-secondary)] leading-relaxed">{ela.summary}</p>
            </div>

            <div className="p-4 rounded-xl bg-[var(--bg-main)] border border-[var(--border-color)] space-y-2">
              <div className="text-[11px] font-bold uppercase tracking-[0.12em] text-[var(--text-secondary)]">
                {aiChartData
                  ? "AI Classifier Confidence (%)"
                  : ela.suspicious_regions.length > 0
                    ? "Region Anomaly Scores"
                    : "ELA Residual Distribution"}
              </div>
              <div className="h-36">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={aiChartData || elaRegionChartData}
                    margin={{ top: 8, right: 6, left: -20, bottom: 0 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke={chartGrid} />
                    <XAxis dataKey="name" stroke={chartText} fontSize={10} />
                    <YAxis stroke={chartText} fontSize={10} />
                    <Tooltip contentStyle={tooltipStyle} />
                    <Bar dataKey={aiChartData ? "value" : "score"} radius={[4, 4, 0, 0]}>
                      {(aiChartData || elaRegionChartData).map((entry) => (
                        <Cell key={entry.name} fill={entry.color} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>
        </div>

        {ela.suspicious_regions.length > 0 && (
          <div className="pt-2">
            <div className="text-xs font-bold uppercase tracking-[0.12em] text-[var(--text-secondary)] mb-3">
              Localized Outlier Regions (
              <AnimatedNumber value={ela.suspicious_regions.length} decimals={0} />)
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
              {ela.suspicious_regions.map((r) => (
                <div
                  key={r.id}
                  className="p-3.5 rounded-xl bg-[var(--bg-main)] border border-[var(--border-color)] text-xs space-y-1"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-mono font-bold text-[var(--green-primary)] dark:text-[var(--green-accent)]">
                      {r.id} • ({r.x}, {r.y}) {r.width}×{r.height}
                    </span>
                    <span className="font-mono text-amber-600 dark:text-amber-400 font-bold">
                      Score {r.anomaly_score}
                    </span>
                  </div>
                  <div className="text-[var(--text-secondary)]">{r.reason}</div>
                </div>
              ))}
            </div>
          </div>
        )}
      </motion.div>

      <motion.div {...moduleReveal(0.18)} className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="sb-panel p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold text-[var(--text-primary)] flex items-center gap-2">
              <Bot className="w-4 h-4 text-[var(--green-primary)] dark:text-[var(--green-accent)]" />
              <span>AI Image Detection</span>
            </h2>
            <span
              className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${
                ai.available
                  ? "bg-[var(--green-soft)] text-[var(--green-primary)] dark:text-[var(--green-accent)] border-[var(--green-accent)]/35"
                  : "bg-[var(--bg-main)] text-[var(--text-secondary)] border-[var(--border-color)]"
              }`}
            >
              {ai.available ? "Active" : "Unavailable"}
            </span>
          </div>

          {ai.available ? (
            <div className="space-y-3">
              <div className="p-4 rounded-xl bg-[var(--bg-main)] border border-[var(--border-color)]">
                <div className="text-xs text-[var(--text-secondary)]">Model Prediction</div>
                <div className="text-base font-bold text-[var(--text-primary)] mt-1">
                  {ai.prediction}
                </div>
                <div className="text-xs font-mono text-[var(--green-primary)] dark:text-[var(--green-accent)] font-semibold mt-1">
                  AI Likelihood: <AnimatedNumber value={ai.ai_likelihood} decimals={1} suffix="%" />{" "}
                  • {ai.model_name}
                </div>
              </div>
              <p className="text-xs text-[var(--text-secondary)]">{ai.message}</p>
            </div>
          ) : (
            <div className="space-y-3">
              <div className="p-4 rounded-xl bg-[var(--bg-main)] border border-[var(--border-color)] text-xs text-[var(--text-secondary)] leading-relaxed">
                <div className="font-bold text-amber-700 dark:text-amber-300 mb-1">
                  Classifier Weights Not Loaded
                </div>
                {ai.message}
              </div>
              <div className="text-[11px] text-[var(--text-secondary)] font-mono bg-[var(--bg-main)] p-2.5 rounded-lg border border-[var(--border-color)]">
                Ready for TorchScript / HuggingFace via{" "}
                <code className="text-[var(--green-primary)] dark:text-[var(--green-accent)] font-semibold">
                  AI_DETECTOR_BACKEND
                </code>
              </div>
            </div>
          )}
        </div>

        <div className="sb-panel p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold text-[var(--text-primary)] flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-[var(--green-primary)] dark:text-[var(--green-accent)]" />
              <span>Signal Heuristics</span>
            </h2>
            <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-[var(--green-soft)] text-[var(--green-primary)] dark:text-[var(--green-accent)]">
              NON-ML METRICS
            </span>
          </div>

          <div className="space-y-2.5 text-xs">
            <div className="flex justify-between p-3 rounded-xl bg-[var(--bg-main)] border border-[var(--border-color)]">
              <span className="text-[var(--text-secondary)] flex items-center">
                FFT High/Low Ratio
                <ForensicTooltip
                  term="FFT Spectral Ratio"
                  explanation="Measures high-frequency versus low-frequency energy via 2D FFT."
                />
              </span>
              <span className="font-mono font-semibold text-[var(--text-primary)]">
                {ela.signal_heuristics.high_to_low_freq_ratio}
              </span>
            </div>
            <div className="flex justify-between p-3 rounded-xl bg-[var(--bg-main)] border border-[var(--border-color)]">
              <span className="text-[var(--text-secondary)] flex items-center">
                JPEG 8×8 Blockiness
                <ForensicTooltip
                  term="JPEG 8×8 Blockiness"
                  explanation="Gradient discontinuity ratio along 8×8 JPEG DCT block boundaries."
                />
              </span>
              <span className="font-mono font-semibold text-[var(--text-primary)]">
                {ela.signal_heuristics.jpeg_8x8_blockiness_ratio}
              </span>
            </div>
            <div className="flex justify-between p-3 rounded-xl bg-[var(--bg-main)] border border-[var(--border-color)]">
              <span className="text-[var(--text-secondary)]">Laplacian Sharpness</span>
              <span className="font-mono font-semibold text-[var(--text-primary)]">
                {ela.signal_heuristics.laplacian_sharpness_variance}
              </span>
            </div>
          </div>

          <p className="text-[11px] text-[var(--text-secondary)] leading-relaxed">
            {ela.signal_heuristics.disclaimer}
          </p>
        </div>

        <div className="sb-panel p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold text-[var(--text-primary)] flex items-center gap-2">
              <Fingerprint className="w-4 h-4 text-[var(--green-primary)] dark:text-[var(--green-accent)]" />
              <span>Cryptographic Integrity</span>
            </h2>
            <ForensicTooltip
              term="SHA-256 & dHash"
              explanation="SHA-256 verifies exact byte-level identity across investigations."
            />
          </div>

          <div className="space-y-3 text-xs">
            <div className="p-3 rounded-xl bg-[var(--bg-main)] border border-[var(--border-color)]">
              <div className="flex items-center justify-between text-[var(--text-secondary)] mb-1">
                <span>SHA-256 Digest</span>
                <button
                  type="button"
                  onClick={() => copySha256(integrity.sha256)}
                  className="inline-flex items-center gap-1 text-[var(--green-primary)] dark:text-[var(--green-accent)] font-semibold hover:underline"
                >
                  {copiedHash ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copiedHash ? "Copied" : "Copy"}</span>
                </button>
              </div>
              <div className="font-mono text-[11px] text-[var(--green-primary)] dark:text-[var(--green-accent)] font-semibold break-all">
                {integrity.sha256}
              </div>
            </div>

            <div className="flex justify-between p-3 rounded-xl bg-[var(--bg-main)] border border-[var(--border-color)]">
              <span className="text-[var(--text-secondary)]">Perceptual dHash</span>
              <span className="font-mono font-semibold text-[var(--text-primary)]">
                {integrity.dhash}
              </span>
            </div>

            <div
              className={`p-3 rounded-xl border ${
                integrity.previously_analyzed
                  ? "bg-amber-50 dark:bg-amber-500/15 border-amber-200 dark:border-amber-500/35 text-amber-900 dark:text-amber-200"
                  : "bg-[var(--bg-main)] border-[var(--border-color)] text-[var(--text-secondary)]"
              }`}
            >
              {integrity.previously_analyzed ? (
                <>
                  <div className="font-bold">Duplicate File Detected in History</div>
                  <div className="mt-1 text-[11px]">
                    {integrity.previous_matches.length} prior match(es) recorded (latest:{" "}
                    {integrity.previous_matches[0].created_at}).
                  </div>
                </>
              ) : (
                <span>No identical SHA-256 file found in prior investigations.</span>
              )}
            </div>
          </div>
        </div>
      </motion.div>

      <motion.div {...moduleReveal(0.24)} className="sb-panel p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold text-[var(--text-primary)] flex items-center gap-2">
              <Camera className="w-5 h-5 text-[var(--green-primary)] dark:text-[var(--green-accent)]" />
              <span>Metadata & EXIF Inspection</span>
            </h2>
            <p className="text-xs text-[var(--text-secondary)] mt-0.5">
              EXIF: <AnimatedNumber value={summary.exif_tag_count} /> • Container:{" "}
              <AnimatedNumber value={summary.container_tag_count} /> • GPS:{" "}
              <AnimatedNumber value={summary.gps_tag_count} /> • ICC Profile:{" "}
              {props.has_icc_profile ? "Present" : "Absent"}
            </p>
          </div>
          <div className="relative w-full sm:w-64">
            <Search className="w-4 h-4 text-[var(--text-secondary)] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={metaSearch}
              onChange={(e) => setMetaSearch(e.target.value)}
              placeholder="Filter metadata tags..."
              className="w-full pl-9 pr-3 py-2 rounded-xl bg-[var(--bg-main)] border border-[var(--border-color)] text-xs text-[var(--text-primary)] placeholder:text-[var(--text-secondary)] focus:outline-none focus:border-[var(--green-accent)]"
            />
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
          {[
            {
              label: "Camera Hardware",
              val:
                summary.camera_make || summary.camera_model
                  ? `${summary.camera_make || ""} ${summary.camera_model || ""}`.trim()
                  : "Not Recorded",
            },
            { label: "Software Tag", val: summary.software || "Not Recorded" },
            { label: "Capture Timestamp", val: summary.date_time_original || "Not Recorded" },
            { label: "Color & Resolution", val: `${props.color_mode} • ${props.megapixels} MP` },
          ].map((item) => (
            <div
              key={item.label}
              className="p-3.5 rounded-xl bg-[var(--bg-main)] border border-[var(--border-color)]"
            >
              <div className="text-[var(--text-secondary)]">{item.label}</div>
              <div className="font-bold text-[var(--text-primary)] mt-1 truncate">{item.val}</div>
            </div>
          ))}
        </div>

        {metadata.findings.length > 0 && (
          <div className="space-y-2">
            {metadata.findings.map((f, idx) => (
              <div
                key={idx}
                className={`p-3.5 rounded-xl border text-xs flex items-start gap-2.5 ${
                  f.severity === "warning"
                    ? "bg-amber-50 dark:bg-amber-500/15 border-amber-200 dark:border-amber-500/35 text-amber-900 dark:text-amber-200"
                    : "bg-[var(--bg-main)] border-[var(--border-color)] text-[var(--text-secondary)]"
                }`}
              >
                <FileWarning
                  className={`w-4 h-4 shrink-0 mt-0.5 ${
                    f.severity === "warning"
                      ? "text-amber-600 dark:text-amber-400"
                      : "text-[var(--green-primary)] dark:text-[var(--green-accent)]"
                  }`}
                />
                <div>
                  <span className="font-bold text-[var(--text-primary)]">{f.title}: </span>
                  <span>{f.detail}</span>
                </div>
              </div>
            ))}
          </div>
        )}

        {combinedMetaEntries.length > 0 ? (
          <div className="max-h-72 overflow-y-auto rounded-xl border border-[var(--border-color)]">
            <table className="w-full text-left text-xs">
              <thead className="bg-[var(--bg-main)] sticky top-0 text-[var(--text-secondary)] uppercase">
                <tr>
                  <th className="py-2.5 px-4 w-24">Source</th>
                  <th className="py-2.5 px-4 w-48">Tag</th>
                  <th className="py-2.5 px-4">Value</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-color)] bg-[var(--bg-card)]">
                {combinedMetaEntries.map((item, i) => (
                  <tr key={`${item.group}-${item.key}-${i}`}>
                    <td className="py-2 px-4 font-mono font-semibold text-[var(--green-primary)] dark:text-[var(--green-accent)]">
                      {item.group}
                    </td>
                    <td className="py-2 px-4 font-mono text-[var(--text-primary)]">{item.key}</td>
                    <td className="py-2 px-4 text-[var(--text-secondary)] break-all">
                      {String(item.value)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="p-4 rounded-xl bg-[var(--bg-main)] border border-[var(--border-color)] text-xs text-[var(--text-secondary)]">
            No EXIF, GPS, or container tags matched your filter.
          </div>
        )}
      </motion.div>

      <div className="p-5 rounded-2xl bg-[var(--bg-card)] border border-[var(--border-color)] flex items-start gap-3 text-xs text-[var(--text-secondary)] leading-relaxed">
        <ShieldAlert className="w-5 h-5 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
        <div>
          <span className="font-bold text-[var(--text-primary)]">Forensic Limitations: </span>
          ProofLens surfaces compression residuals, statistical region outliers, and metadata traces
          to support human verification. Neither ELA anomalies nor absent EXIF fields constitute
          definitive proof of authenticity or tampering.
        </div>
      </div>
    </div>
  );
}
