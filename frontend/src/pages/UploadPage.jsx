import { useEffect, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { AnimatePresence, motion } from "framer-motion";
import {
  AlertCircle,
  CheckCircle2,
  FlaskConical,
  ImagePlus,
  Loader2,
  RefreshCw,
  ScanSearch,
  Trash2,
  UploadCloud,
} from "lucide-react";
import ForensicTooltip from "../components/ForensicTooltip";
import MagneticButton from "../components/MagneticButton";
import TiltImageCard from "../components/TiltImageCard";
import {
  analyzeImageWithLifecycle,
  fetchSamples,
  formatBytes,
  resolveApiUrl,
} from "../services/api";

const ALLOWED_MIME = ["image/jpeg", "image/png", "image/webp"];
const ALLOWED_EXT = [".jpg", ".jpeg", ".png", ".webp"];
const MAX_SIZE_BYTES = 15 * 1024 * 1024;

export default function UploadPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const inputRef = useRef(null);

  const [file, setFile] = useState(null);
  const [previewUrl, setPreviewUrl] = useState("");
  const [dimensions, setDimensions] = useState(null);
  const [elaQuality, setElaQuality] = useState(90);
  const [isDragging, setIsDragging] = useState(false);
  const [error, setError] = useState("");

  const [analyzing, setAnalyzing] = useState(false);
  const [lifecycle, setLifecycle] = useState({ phase: "idle", uploadPercent: 0 });

  const [samples, setSamples] = useState([]);
  const [loadingSampleId, setLoadingSampleId] = useState("");

  useEffect(() => {
    fetchSamples()
      .then((res) => setSamples(res.samples || []))
      .catch(() => {});
  }, []);

  useEffect(() => {
    const incoming = location.state?.initialFile;
    if (incoming instanceof File) {
      validateAndSelectFile(incoming);
      navigate(location.pathname, { replace: true, state: {} });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  function validateAndSelectFile(candidate) {
    setError("");
    if (!candidate) return;

    const lower = candidate.name.toLowerCase();
    const hasValidExt = ALLOWED_EXT.some((ext) => lower.endsWith(ext));
    const hasValidMime = !candidate.type || ALLOWED_MIME.includes(candidate.type);

    if (!hasValidExt || !hasValidMime) {
      setError("Unsupported file type. Please upload a JPG, JPEG, PNG, or WEBP image.");
      return;
    }

    if (candidate.size <= 0) {
      setError("Selected file appears to be empty.");
      return;
    }

    if (candidate.size > MAX_SIZE_BYTES) {
      setError("File exceeds the 15 MB upload limit.");
      return;
    }

    if (previewUrl) URL.revokeObjectURL(previewUrl);
    const nextUrl = URL.createObjectURL(candidate);
    setFile(candidate);
    setPreviewUrl(nextUrl);
    setDimensions(null);

    const img = new Image();
    img.onload = () => {
      setDimensions({ width: img.naturalWidth, height: img.naturalHeight });
    };
    img.src = nextUrl;
  }

  function clearSelection() {
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setFile(null);
    setPreviewUrl("");
    setDimensions(null);
    setError("");
    if (inputRef.current) inputRef.current.value = "";
  }

  async function handleLoadSample(sample) {
    setError("");
    setLoadingSampleId(sample.id);
    try {
      const resp = await fetch(resolveApiUrl(sample.url));
      if (!resp.ok) throw new Error("Could not fetch demo sample.");
      const blob = await resp.blob();
      const sampleFile = new File([blob], sample.id, { type: blob.type || "image/jpeg" });
      validateAndSelectFile(sampleFile);
    } catch (err) {
      setError(err.message || "Failed to load demo image.");
    } finally {
      setLoadingSampleId("");
    }
  }

  async function handleAnalyze() {
    if (!file || analyzing) return;
    setError("");
    setAnalyzing(true);
    setLifecycle({ phase: "uploading", uploadPercent: 0 });
    try {
      const result = await analyzeImageWithLifecycle(file, elaQuality, (stage) => {
        setLifecycle(stage);
      });
      navigate(`/results/${result.id}`, { state: { analysis: result } });
    } catch (err) {
      setError(err.message || "Forensic analysis failed. Check that the backend API is running.");
      setAnalyzing(false);
      setLifecycle({ phase: "idle", uploadPercent: 0 });
    }
  }

  const realStages = [
    {
      label:
        lifecycle.phase === "uploading"
          ? `Uploading evidence (${lifecycle.uploadPercent}%)`
          : "Evidence bytes transmitted (100%)",
      done: lifecycle.phase === "processing" || lifecycle.phase === "done",
      active: lifecycle.phase === "uploading",
    },
    {
      label: "Backend OpenCV ELA, IsolationForest & EXIF analysis",
      done: lifecycle.phase === "done",
      active: lifecycle.phase === "processing",
    },
    {
      label: "Report persisted & artifacts ready",
      done: lifecycle.phase === "done",
      active: false,
    },
  ];

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      <div>
        <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-[var(--text-primary)]">
          Analyze Your Image
        </h1>
        <p className="text-sm text-[var(--text-secondary)] mt-1">
          Submit a JPG, JPEG, PNG, or WEBP image (up to 15 MB) to inspect ELA residuals, metadata,
          and cryptographic hashes.
        </p>
      </div>

      {error && (
        <div
          role="alert"
          className="p-4 rounded-xl bg-red-50 dark:bg-red-500/15 border border-red-200 dark:border-red-500/35 text-red-700 dark:text-red-300 text-sm flex items-start gap-2.5"
        >
          <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      <div className="sb-panel p-6 sm:p-8">
        <input
          ref={inputRef}
          type="file"
          accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp"
          className="hidden"
          onChange={(e) => validateAndSelectFile(e.target.files?.[0])}
        />

        <AnimatePresence mode="wait" initial={false}>
          {!file ? (
            <motion.div
              key="dropzone"
              initial={{ opacity: 0, scale: 0.99 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.99 }}
              transition={{ duration: 0.2 }}
              onDragOver={(e) => {
                e.preventDefault();
                setIsDragging(true);
              }}
              onDragLeave={() => setIsDragging(false)}
              onDrop={(e) => {
                e.preventDefault();
                setIsDragging(false);
                validateAndSelectFile(e.dataTransfer.files?.[0]);
              }}
              className={`border-2 border-dashed rounded-2xl p-12 sm:p-16 text-center transition-all duration-200 ${
                isDragging
                  ? "border-[var(--green-accent)] bg-[var(--green-soft)]"
                  : "border-[var(--border-color)] hover:border-[var(--green-accent)] bg-[var(--bg-main)]"
              }`}
            >
              <div className="w-14 h-14 rounded-2xl bg-[var(--green-soft)] border border-[var(--border-color)] flex items-center justify-center mx-auto mb-5">
                <UploadCloud className="w-7 h-7 text-[var(--green-primary)] dark:text-[var(--green-accent)]" />
              </div>
              <h2 className="text-lg font-bold text-[var(--text-primary)] mb-1.5">
                Drag and drop your image here
              </h2>
              <p className="text-sm text-[var(--text-secondary)] mb-6">
                Supports JPG, JPEG, PNG, and WEBP up to 15 MB
              </p>
              <MagneticButton
                type="button"
                onClick={() => inputRef.current?.click()}
                className="sb-btn-primary px-6 py-3 text-sm"
              >
                <ImagePlus className="w-4 h-4" />
                <span>Browse Files</span>
              </MagneticButton>
            </motion.div>
          ) : (
            <motion.div
              key={file.name}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.25 }}
              className="grid grid-cols-1 md:grid-cols-12 gap-6 items-start"
            >
              <div className="md:col-span-6 relative overflow-hidden bg-[var(--bg-main)] border border-[var(--border-color)] rounded-xl p-3 flex items-center justify-center min-h-[270px]">
                <img
                  src={previewUrl}
                  alt={file.name}
                  className="max-h-72 w-auto rounded-lg object-contain relative z-[1]"
                />
                {analyzing && (
                  <>
                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-x-0 top-0 h-8 bg-gradient-to-b from-transparent via-[var(--green-accent)]/35 to-transparent border-b-2 border-[var(--green-accent)] animate-scan-line z-[3]"
                    />
                    <span className="absolute top-3 left-3 z-[4] px-2.5 py-1 rounded-full bg-[var(--bg-card)]/95 border border-[var(--border-color)] text-[10px] font-mono font-bold uppercase tracking-wider text-[var(--green-primary)] dark:text-[var(--green-accent)] shadow-sm">
                      Analyzing
                    </span>
                  </>
                )}
              </div>

              <div className="md:col-span-6 space-y-5">
                <div className="p-4 rounded-xl bg-[var(--bg-main)] border border-[var(--border-color)] space-y-1.5">
                  <div className="text-[11px] uppercase tracking-[0.12em] text-[var(--text-secondary)] font-bold">
                    Selected Image
                  </div>
                  <div className="text-sm font-bold text-[var(--text-primary)] break-all">
                    {file.name}
                  </div>
                  <div className="flex flex-wrap gap-4 text-xs text-[var(--text-secondary)] font-mono pt-1">
                    <span>Size: {formatBytes(file.size)}</span>
                    {dimensions && (
                      <span>
                        Dimensions: {dimensions.width}×{dimensions.height} px
                      </span>
                    )}
                  </div>
                </div>

                <div className="p-4 rounded-xl bg-[var(--bg-main)] border border-[var(--border-color)]">
                  <div className="flex items-center justify-between text-xs mb-2">
                    <span className="font-semibold text-[var(--text-primary)] flex items-center">
                      ELA Resave Quality
                      <ForensicTooltip
                        term="ELA Resave Quality"
                        explanation="JPEG quality level (50–98) used to re-encode the image and compute pixelwise compression differences."
                      />
                    </span>
                    <span className="font-mono text-[var(--green-primary)] dark:text-[var(--green-accent)] font-bold">
                      Q={elaQuality}
                    </span>
                  </div>
                  <input
                    type="range"
                    min={50}
                    max={98}
                    value={elaQuality}
                    disabled={analyzing}
                    onChange={(e) => setElaQuality(Number(e.target.value))}
                    className="w-full accent-[#16A36A] cursor-pointer"
                  />
                  <div className="flex justify-between text-[11px] text-[var(--text-secondary)] mt-1">
                    <span>50 (Aggressive)</span>
                    <span>90 (Baseline)</span>
                    <span>98 (Subtle)</span>
                  </div>
                </div>

                <div className="flex flex-wrap gap-3">
                  <MagneticButton
                    type="button"
                    onClick={handleAnalyze}
                    disabled={analyzing}
                    className="sb-btn-primary px-6 py-3 text-sm disabled:opacity-60"
                  >
                    {analyzing ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" />
                        <span>
                          {lifecycle.phase === "uploading"
                            ? `Uploading ${lifecycle.uploadPercent}%`
                            : "Analyzing..."}
                        </span>
                      </>
                    ) : (
                      <>
                        <ScanSearch className="w-4 h-4" />
                        <span>Analyze Image</span>
                      </>
                    )}
                  </MagneticButton>

                  <button
                    type="button"
                    disabled={analyzing}
                    onClick={() => inputRef.current?.click()}
                    className="sb-btn-secondary px-4 py-3 text-sm disabled:opacity-50"
                  >
                    <RefreshCw className="w-4 h-4" />
                    <span>Replace</span>
                  </button>

                  <button
                    type="button"
                    disabled={analyzing}
                    onClick={clearSelection}
                    className="inline-flex items-center gap-1.5 px-4 py-3 rounded-full bg-red-50 dark:bg-red-500/15 hover:bg-red-100 dark:hover:bg-red-500/25 border border-red-200 dark:border-red-500/35 disabled:opacity-50 text-red-700 dark:text-red-300 text-sm font-semibold transition-colors"
                  >
                    <Trash2 className="w-4 h-4" />
                    <span>Remove</span>
                  </button>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {analyzing && (
          <motion.div
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            className="mt-6 pt-6 border-t border-[var(--border-color)] space-y-3"
          >
            <div className="flex items-center justify-between text-xs font-semibold">
              <span className="text-[var(--green-primary)] dark:text-[var(--green-accent)]">
                {lifecycle.phase === "uploading"
                  ? "Uploading file to forensic backend..."
                  : "Executing OpenCV, ELA, EXIF & hashing on backend..."}
              </span>
              <span className="font-mono text-[var(--text-secondary)]">
                {lifecycle.phase === "uploading"
                  ? `${lifecycle.uploadPercent}% uploaded`
                  : "Awaiting server response"}
              </span>
            </div>

            <div className="w-full h-1.5 rounded-full bg-[var(--border-color)] overflow-hidden">
              {lifecycle.phase === "uploading" ? (
                <div
                  className="h-full bg-[var(--green-accent)] transition-all duration-200"
                  style={{ width: `${lifecycle.uploadPercent}%` }}
                />
              ) : (
                <motion.div
                  animate={{ x: ["-40%", "140%"] }}
                  transition={{ repeat: Infinity, duration: 1.2, ease: "easeInOut" }}
                  className="h-full w-2/5 rounded-full bg-gradient-to-r from-transparent via-[var(--green-accent)] to-transparent"
                />
              )}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5 pt-1">
              {realStages.map((stage) => (
                <div
                  key={stage.label}
                  className={`flex items-center gap-2 text-xs px-3 py-2.5 rounded-xl border ${
                    stage.done
                      ? "bg-[var(--green-soft)] border-[var(--green-accent)]/40 text-[var(--green-primary)] dark:text-[var(--green-accent)] font-semibold"
                      : stage.active
                        ? "bg-[var(--bg-card)] border-[var(--green-primary)] text-[var(--text-primary)] font-medium"
                        : "bg-[var(--bg-main)] border-[var(--border-color)] text-[var(--text-secondary)]"
                  }`}
                >
                  {stage.done ? (
                    <CheckCircle2 className="w-3.5 h-3.5 shrink-0 text-[var(--green-accent)]" />
                  ) : stage.active ? (
                    <Loader2 className="w-3.5 h-3.5 shrink-0 animate-spin text-[var(--green-accent)]" />
                  ) : (
                    <span className="w-3.5 h-3.5 rounded-full border border-[var(--border-color)] shrink-0" />
                  )}
                  <span className="truncate">{stage.label}</span>
                </div>
              ))}
            </div>
          </motion.div>
        )}
      </div>

      <div className="sb-panel p-6">
        <div className="flex items-center justify-between flex-wrap gap-2 mb-3">
          <div className="flex items-center gap-2">
            <FlaskConical className="w-4 h-4 text-[var(--green-primary)] dark:text-[var(--green-accent)]" />
            <h2 className="text-base font-bold text-[var(--text-primary)]">Demo Test Samples</h2>
          </div>
          <span className="px-2.5 py-0.5 rounded-full bg-amber-50 dark:bg-amber-500/15 border border-amber-200 dark:border-amber-500/35 text-amber-800 dark:text-amber-300 text-[11px] font-bold uppercase tracking-wider">
            Demo Data
          </span>
        </div>
        <p className="text-xs text-[var(--text-secondary)] mb-5">
          Load a clearly marked synthetic sample to test baseline EXIF, ELA splice detection, and
          edited container metadata.
        </p>

        {samples.length === 0 ? (
          <div className="text-xs text-[var(--text-secondary)] py-4">
            Demo samples load when the backend service is active.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {samples.map((s) => (
              <TiltImageCard key={s.id} className="flex flex-col">
                <div className="relative h-36 bg-[var(--bg-main)] overflow-hidden border-b border-[var(--border-color)]">
                  <img
                    src={resolveApiUrl(s.url)}
                    alt={s.title}
                    className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                  />
                  <span className="absolute top-2.5 left-2.5 px-2 py-0.5 rounded-md bg-[var(--bg-card)]/95 border border-amber-300 dark:border-amber-500/40 text-amber-800 dark:text-amber-300 text-[10px] font-bold shadow-xs">
                    {s.badge}
                  </span>
                </div>
                <div className="p-4 flex-1 flex flex-col justify-between gap-3">
                  <div>
                    <h3 className="text-sm font-bold text-[var(--text-primary)]">{s.title}</h3>
                    <p className="text-xs text-[var(--text-secondary)] mt-1 leading-relaxed">
                      {s.description}
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={analyzing || loadingSampleId === s.id}
                    onClick={() => handleLoadSample(s)}
                    className="w-full py-2 rounded-full bg-[var(--green-soft)] hover:bg-[var(--green-primary)] text-[var(--green-primary)] dark:text-[var(--green-accent)] hover:text-white dark:hover:text-white text-xs font-semibold transition-colors"
                  >
                    {loadingSampleId === s.id ? "Loading..." : "Load Demo Sample"}
                  </button>
                </div>
              </TiltImageCard>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
