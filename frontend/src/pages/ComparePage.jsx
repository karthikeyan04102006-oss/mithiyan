import { useRef, useState } from "react";
import { motion } from "framer-motion";
import {
  AlertCircle,
  CheckCircle2,
  GitCompare,
  ImagePlus,
  Loader2,
  Trash2,
} from "lucide-react";
import AnimatedNumber from "../components/AnimatedNumber";
import BeforeAfterSlider from "../components/BeforeAfterSlider";
import ForensicTooltip from "../components/ForensicTooltip";
import MagneticButton from "../components/MagneticButton";
import { compareImages, formatBytes } from "../services/api";

function DropSlot({ label, file, previewUrl, onSelect, onClear, disabled }) {
  const inputRef = useRef(null);
  return (
    <div className="sb-panel p-5 space-y-4">
      <div className="flex items-center justify-between">
        <span className="text-sm font-bold text-[var(--text-primary)]">{label}</span>
        {file && (
          <button
            type="button"
            disabled={disabled}
            onClick={onClear}
            className="text-xs text-red-600 dark:text-red-400 hover:opacity-80 font-semibold inline-flex items-center gap-1"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>Clear</span>
          </button>
        )}
      </div>
      <input
        ref={inputRef}
        type="file"
        accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp"
        className="hidden"
        onChange={(e) => onSelect(e.target.files?.[0])}
      />
      {!file ? (
        <button
          type="button"
          disabled={disabled}
          onClick={() => inputRef.current?.click()}
          className="w-full h-56 border-2 border-dashed border-[var(--border-color)] hover:border-[var(--green-accent)] rounded-xl flex flex-col items-center justify-center gap-2 text-[var(--text-secondary)] hover:text-[var(--green-primary)] dark:hover:text-[var(--green-accent)] transition-all bg-[var(--bg-main)]"
        >
          <ImagePlus className="w-7 h-7" />
          <span className="text-xs font-semibold">Select {label} (JPG, PNG, WEBP)</span>
        </button>
      ) : (
        <div className="space-y-2">
          <div className="h-56 bg-[var(--bg-main)] border border-[var(--border-color)] rounded-xl p-2 flex items-center justify-center">
            <img
              src={previewUrl}
              alt={file.name}
              className="max-h-full w-auto rounded-lg object-contain"
            />
          </div>
          <div className="flex justify-between text-xs text-[var(--text-secondary)] font-mono">
            <span className="truncate max-w-[200px] text-[var(--text-primary)] font-semibold">
              {file.name}
            </span>
            <span>{formatBytes(file.size)}</span>
          </div>
        </div>
      )}
    </div>
  );
}

export default function ComparePage() {
  const [fileA, setFileA] = useState(null);
  const [previewA, setPreviewA] = useState("");
  const [fileB, setFileB] = useState(null);
  const [previewB, setPreviewB] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState(null);
  const [diffView, setDiffView] = useState("slider");

  function selectSlot(slot, candidate) {
    if (!candidate) return;
    setError("");
    setResult(null);
    const url = URL.createObjectURL(candidate);
    if (slot === "A") {
      if (previewA) URL.revokeObjectURL(previewA);
      setFileA(candidate);
      setPreviewA(url);
    } else {
      if (previewB) URL.revokeObjectURL(previewB);
      setFileB(candidate);
      setPreviewB(url);
    }
  }

  function clearSlot(slot) {
    setResult(null);
    if (slot === "A") {
      if (previewA) URL.revokeObjectURL(previewA);
      setFileA(null);
      setPreviewA("");
    } else {
      if (previewB) URL.revokeObjectURL(previewB);
      setFileB(null);
      setPreviewB("");
    }
  }

  async function handleCompare() {
    if (!fileA || !fileB || loading) return;
    setError("");
    setLoading(true);
    try {
      const data = await compareImages(fileA, fileB);
      setResult(data);
    } catch (err) {
      setError(err.message || "Comparison failed.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      <div>
        <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-[var(--text-primary)]">
          Image Comparison
        </h1>
        <p className="text-sm text-[var(--text-secondary)] mt-1">
          Measure cryptographic identity, structural similarity (SSIM), perceptual hash distance,
          and localized pixel changes across two images.
        </p>
      </div>

      {error && (
        <div className="p-4 rounded-xl bg-red-50 dark:bg-red-500/15 border border-red-200 dark:border-red-500/35 text-red-700 dark:text-red-300 text-sm flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <DropSlot
          label="Reference Image (A)"
          file={fileA}
          previewUrl={previewA}
          onSelect={(f) => selectSlot("A", f)}
          onClear={() => clearSlot("A")}
          disabled={loading}
        />
        <DropSlot
          label="Comparison Image (B)"
          file={fileB}
          previewUrl={previewB}
          onSelect={(f) => selectSlot("B", f)}
          onClear={() => clearSlot("B")}
          disabled={loading}
        />
      </div>

      <div className="flex justify-center">
        <MagneticButton
          type="button"
          disabled={!fileA || !fileB || loading}
          onClick={handleCompare}
          className="sb-btn-primary px-8 py-3.5 text-sm disabled:opacity-40 shadow-sm"
        >
          {loading ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" />
              <span>Comparing Images...</span>
            </>
          ) : (
            <>
              <GitCompare className="w-4 h-4" />
              <span>Run Similarity Comparison</span>
            </>
          )}
        </MagneticButton>
      </div>

      {result && (
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35 }}
          className="space-y-6"
        >
          <div className="sb-panel p-6 border-l-4 border-l-[var(--green-primary)] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <div className="text-[11px] uppercase tracking-[0.12em] text-[var(--text-secondary)] font-bold">
                Comparison Assessment
              </div>
              <div className="text-lg font-bold text-[var(--text-primary)] mt-1">
                {result.assessment}
              </div>
              <div className="text-xs text-[var(--text-secondary)] mt-1 font-mono">
                {result.image_a.width}×{result.image_a.height} vs {result.image_b.width}×
                {result.image_b.height} •{" "}
                {result.dimensions_match ? "Dimensions Match" : "Aligned for Comparison"}
              </div>
            </div>
            {result.identical_bytes && (
              <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[var(--green-soft)] border border-[var(--green-accent)]/35 text-[var(--green-primary)] dark:text-[var(--green-accent)] text-xs font-bold">
                <CheckCircle2 className="w-4 h-4" />
                Identical SHA-256
              </span>
            )}
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            <div className="sb-card p-4">
              <div className="text-xs text-[var(--text-secondary)] flex items-center">
                SSIM Similarity
                <ForensicTooltip
                  term="SSIM (Structural Similarity)"
                  explanation="Evaluates luminance, contrast, and structural alignment between the two images."
                />
              </div>
              <div className="text-2xl font-extrabold font-mono text-[var(--green-primary)] dark:text-[var(--green-accent)] mt-1">
                <AnimatedNumber value={result.metrics.ssim_percent} decimals={1} suffix="%" />
              </div>
            </div>
            <div className="sb-card p-4">
              <div className="text-xs text-[var(--text-secondary)]">dHash Similarity</div>
              <div className="text-2xl font-extrabold font-mono text-[var(--text-primary)] mt-1">
                <AnimatedNumber
                  value={result.metrics.perceptual_hash_similarity}
                  decimals={1}
                  suffix="%"
                />
              </div>
              <div className="text-[11px] text-[var(--text-secondary)] font-mono">
                Hamming: {result.metrics.dhash_hamming_distance}/64
              </div>
            </div>
            <div className="sb-card p-4">
              <div className="text-xs text-[var(--text-secondary)]">Histogram Correlation</div>
              <div className="text-2xl font-extrabold font-mono text-[var(--text-primary)] mt-1">
                <AnimatedNumber value={result.metrics.histogram_correlation} decimals={3} />
              </div>
            </div>
            <div className="sb-card p-4">
              <div className="text-xs text-[var(--text-secondary)]">Changed Pixels</div>
              <div className="text-2xl font-extrabold font-mono text-amber-600 dark:text-amber-400 mt-1">
                <AnimatedNumber
                  value={result.metrics.changed_pixels_percent}
                  decimals={1}
                  suffix="%"
                />
              </div>
              <div className="text-[11px] text-[var(--text-secondary)] font-mono">
                MAE: {result.metrics.mean_pixel_difference}
              </div>
            </div>
          </div>

          <div className="sb-panel p-6 space-y-4">
            <div className="flex items-center justify-between flex-wrap gap-3">
              <h2 className="text-base font-bold text-[var(--text-primary)]">
                Interactive Comparison & Pixel Difference
              </h2>
              <div className="flex flex-wrap gap-1 bg-[var(--bg-main)] p-1 rounded-full border border-[var(--border-color)]">
                <button
                  type="button"
                  onClick={() => setDiffView("slider")}
                  className={`px-3.5 py-1.5 rounded-full text-xs font-semibold ${
                    diffView === "slider"
                      ? "bg-[var(--green-primary)] text-white"
                      : "text-[var(--text-secondary)]"
                  }`}
                >
                  Before / After Slider
                </button>
                <button
                  type="button"
                  onClick={() => setDiffView("overlay")}
                  className={`px-3.5 py-1.5 rounded-full text-xs font-semibold ${
                    diffView === "overlay"
                      ? "bg-[var(--green-primary)] text-white"
                      : "text-[var(--text-secondary)]"
                  }`}
                >
                  Overlay on Image A
                </button>
                <button
                  type="button"
                  onClick={() => setDiffView("heatmap")}
                  className={`px-3.5 py-1.5 rounded-full text-xs font-semibold ${
                    diffView === "heatmap"
                      ? "bg-[var(--green-primary)] text-white"
                      : "text-[var(--text-secondary)]"
                  }`}
                >
                  Difference Heatmap
                </button>
              </div>
            </div>

            <div className="bg-[var(--bg-main)] border border-[var(--border-color)] rounded-xl p-3 flex justify-center">
              {diffView === "slider" ? (
                <BeforeAfterSlider
                  beforeSrc={previewA}
                  afterSrc={previewB}
                  beforeLabel="Image A"
                  afterLabel="Image B"
                  className="w-full"
                />
              ) : (
                <img
                  src={
                    diffView === "overlay"
                      ? result.visualizations.difference_overlay
                      : result.visualizations.difference_heatmap
                  }
                  alt="Difference visualization"
                  className="max-h-[440px] w-auto rounded-lg"
                />
              )}
            </div>
          </div>
        </motion.div>
      )}
    </div>
  );
}
