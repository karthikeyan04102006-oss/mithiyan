import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { motion } from "framer-motion";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { ArrowRight, CheckCircle2, ShieldCheck } from "lucide-react";
import Footer from "../components/Footer";
import MagneticButton from "../components/MagneticButton";
import Navbar from "../components/Navbar";
import { useMotionPreferences } from "../hooks/useMotionPreferences";

gsap.registerPlugin(ScrollTrigger);

const HERO_VIDEO = "/videos/prooflens-hero.mp4";
const HERO_POSTER = "/videos/prooflens-hero-poster.jpg";
const HERO_FALLBACK_IMAGE =
  "https://images.unsplash.com/photo-1516035069371-29a1b244cc32?auto=format&fit=crop&w=1920&h=1080&q=85";

const INTRO_IMAGE =
  "https://images.unsplash.com/photo-1492691527719-9d1e07e534b4?auto=format&fit=crop&w=1400&h=900&q=85";

const STORYTELLING_SECTIONS = [
  {
    id: "story-manipulation",
    eyebrow: "01 / MANIPULATION DETECTION",
    heading: "Every Edit Leaves a Compression Signature.",
    description:
      "Uncover localized retouching, splicing, and recompression inconsistencies with calibrated Error Level Analysis and OpenCV residual mapping.",
    bullets: [
      "Configurable JPEG resave quality from Q=50 to Q=98",
      "Interactive Before / After slider and heatmap blend overlay",
      "Automated bounding boxes highlighting statistical outlier regions",
    ],
    image:
      "https://images.unsplash.com/photo-1542744094-3a31f272c490?auto=format&fit=crop&w=1200&h=800&q=85",
    imageAlt: "Forensic analyst inspecting visual editing traces on a studio display",
    reverse: false,
    ctaLabel: "Inspect Compression Residuals",
    ctaTo: "/upload",
  },
  {
    id: "story-ai",
    eyebrow: "02 / AI-GENERATED VERIFICATION",
    heading: "Distinguish Signal Evidence from Speculation.",
    description:
      "Evaluate synthetic generation likelihood using our modular PyTorch and HuggingFace classifier architecture—clearly separated from signal-based heuristics.",
    bullets: [
      "Supports TorchScript and HuggingFace vision checkpoints",
      "Explicit unavailable status when trained weights are not loaded",
      "Separate non-ML FFT spectral & JPEG blockiness telemetry",
    ],
    image:
      "https://images.unsplash.com/photo-1551288049-bebda4e38f71?auto=format&fit=crop&w=1200&h=800&q=85",
    imageAlt: "Digital analytical model evaluation screen",
    reverse: true,
    ctaLabel: "Test AI & Signal Pipeline",
    ctaTo: "/upload",
  },
  {
    id: "story-metadata",
    eyebrow: "03 / METADATA & FORENSIC ANALYSIS",
    heading: "Read the Context Hidden Inside Every File.",
    description:
      "Extract embedded EXIF camera hardware details, editing software footprints, capture timestamps, GPS fields, and container anomalies.",
    bullets: [
      "Full EXIF, GPS, and PNG/container tag inspection",
      "Automatic detection of editing software and timestamp drift",
      "Searchable metadata tables included in PDF case reports",
    ],
    image:
      "https://images.unsplash.com/photo-1512790182412-b19e6d62bc39?auto=format&fit=crop&w=1200&h=800&q=85",
    imageAlt: "Close-up of digital camera body and optical lens markings",
    reverse: false,
    ctaLabel: "Audit Image Metadata",
    ctaTo: "/upload",
  },
  {
    id: "story-compare",
    eyebrow: "04 / IMAGE COMPARISON",
    heading: "Compare Versions Pixel by Pixel.",
    description:
      "Place an original file beside a suspect derivative to quantify structural similarity, perceptual hash distance, and localized pixel divergence.",
    bullets: [
      "Structural Similarity Index (SSIM) and HSV histogram correlation",
      "64-bit perceptual dHash Hamming distance measurement",
      "Interactive draggable Before / After slider and diff heatmap",
    ],
    image:
      "https://images.unsplash.com/photo-1498050108023-c5249f4df085?auto=format&fit=crop&w=1200&h=800&q=85",
    imageAlt: "Side-by-side digital image review workstation",
    reverse: true,
    ctaLabel: "Compare Two Images",
    ctaTo: "/compare",
  },
  {
    id: "story-trust",
    eyebrow: "05 / SECURITY & TRUST",
    heading: "Cryptographic Integrity. Explainable Reports.",
    description:
      "Verify exact byte-level identity with SHA-256 digests, detect duplicate submissions across prior cases, and export structured PDF reports.",
    bullets: [
      "Instant SHA-256 cryptographic hashing and history deduplication",
      "Conservative, non-deterministic assessment labels",
      "Downloadable ReportLab PDF dossiers with visual evidence",
    ],
    image:
      "https://images.unsplash.com/photo-1563986768609-322da13575f3?auto=format&fit=crop&w=1200&h=800&q=85",
    imageAlt: "Digital security and verification workspace",
    reverse: false,
    ctaLabel: "Open Case Dashboard",
    ctaTo: "/dashboard",
  },
];

const FEATURE_GALLERY = [
  {
    title: "AI Image Detection",
    description:
      "Modular PyTorch and HuggingFace model slot that surfaces authentic classification likelihoods when configured.",
    image:
      "https://images.unsplash.com/photo-1551288049-bebda4e38f71?auto=format&fit=crop&w=1000&h=650&q=85",
    imageAlt: "AI model analytics interface",
    to: "/upload",
  },
  {
    title: "Image Manipulation Analysis",
    description:
      "Detects localized noise-variance and compression outliers across spatial grid blocks using OpenCV and IsolationForest.",
    image:
      "https://images.unsplash.com/photo-1542744094-3a31f272c490?auto=format&fit=crop&w=1000&h=650&q=85",
    imageAlt: "Image manipulation inspection monitor",
    to: "/upload",
  },
  {
    title: "Metadata Extraction",
    description:
      "Parses EXIF camera fields, software tags, capture timestamps, ICC profiles, and container inconsistencies.",
    image:
      "https://images.unsplash.com/photo-1512790182412-b19e6d62bc39?auto=format&fit=crop&w=1000&h=650&q=85",
    imageAlt: "Camera hardware for EXIF metadata origin",
    to: "/upload",
  },
  {
    title: "Error Level Analysis",
    description:
      "Re-encodes images at controlled JPEG qualities to reveal pixel-level residual differences and heatmaps.",
    image:
      "https://images.unsplash.com/photo-1502920917128-1aa500764cbd?auto=format&fit=crop&w=1000&h=650&q=85",
    imageAlt: "Optical camera lens calibration",
    to: "/upload",
  },
  {
    title: "SHA-256 Verification",
    description:
      "Computes cryptographic SHA-256 digests and identifies whether identical bytes were analyzed in prior cases.",
    image:
      "https://images.unsplash.com/photo-1555066931-4365d14bab8c?auto=format&fit=crop&w=1000&h=650&q=85",
    imageAlt: "Cryptographic verification code screen",
    to: "/upload",
  },
  {
    title: "Image Comparison",
    description:
      "Quantifies visual similarity across two files using SSIM, dHash distance, histogram correlation, and diff maps.",
    image:
      "https://images.unsplash.com/photo-1498050108023-c5249f4df085?auto=format&fit=crop&w=1000&h=650&q=85",
    imageAlt: "Dual-image forensic review workstation",
    to: "/compare",
  },
];

const HOW_IT_WORKS = [
  {
    step: "01",
    title: "Upload an image.",
    description:
      "Drag and drop a JPG, JPEG, PNG, or WEBP file—or choose one of our clearly marked synthetic demo samples.",
    image:
      "https://images.unsplash.com/photo-1536632155857-9c7dba77c29d?auto=format&fit=crop&w=900&h=600&q=85",
    imageAlt: "Camera setup ready for image upload",
    to: "/upload",
  },
  {
    step: "02",
    title: "Run forensic analysis.",
    description:
      "ProofLens computes SHA-256 digests, parses EXIF metadata, and executes ELA + OpenCV region scanning.",
    image:
      "https://images.unsplash.com/photo-1460925895917-afdab827c52f?auto=format&fit=crop&w=900&h=600&q=85",
    imageAlt: "Forensic computation metrics display",
    to: "/upload",
  },
  {
    step: "03",
    title: "Review verification results.",
    description:
      "Explore interactive overlays, examine findings with tooltips, and download a structured PDF report.",
    image:
      "https://images.unsplash.com/photo-1452587925148-ce544e77e70d?auto=format&fit=crop&w=900&h=600&q=85",
    imageAlt: "Photographer reviewing verification findings",
    to: "/dashboard",
  },
];

export default function LandingPage() {
  const pageRef = useRef(null);
  const videoRef = useRef(null);
  const { reducedMotion, isTouch } = useMotionPreferences();
  const [videoFailed, setVideoFailed] = useState(false);
  const [posterSrc, setPosterSrc] = useState(HERO_POSTER);
  const showVideo = !videoFailed && !reducedMotion && !isTouch;

  useEffect(() => {
    if (showVideo && videoRef.current) {
      videoRef.current.play().catch(() => {});
    }
  }, [showVideo]);

  useEffect(() => {
    if (reducedMotion || !pageRef.current) return;
    let ctx;
    try {
      ctx = gsap.context(() => {
        const heroBgEls = gsap.utils.toArray(".sb-hero-bg");
        if (heroBgEls.length) {
          gsap.fromTo(
            heroBgEls,
            { yPercent: -3, scale: 1.05 },
            {
              yPercent: 5,
              scale: 1.05,
              ease: "none",
              scrollTrigger: {
                trigger: "#top",
                start: "top top",
                end: "bottom top",
                scrub: 0.6,
              },
            }
          );
        }

        gsap.utils.toArray(".sq-reveal-block").forEach((block) => {
          gsap.from(block, {
            y: 26,
            immediateRender: false,
            duration: 0.75,
            ease: "power3.out",
            scrollTrigger: { trigger: block, start: "top 84%", once: true },
          });
        });

        gsap.from(".sq-gallery-card", {
          y: 24,
          immediateRender: false,
          stagger: 0.08,
          duration: 0.65,
          ease: "power3.out",
          scrollTrigger: { trigger: "#technology", start: "top 82%", once: true },
        });

        gsap.from(".sq-hiw-card", {
          y: 24,
          immediateRender: false,
          stagger: 0.1,
          duration: 0.65,
          ease: "power3.out",
          scrollTrigger: { trigger: "#how-it-works", start: "top 82%", once: true },
        });
      }, pageRef);
    } catch (err) {
      console.warn("GSAP animation fallback:", err);
    }
    return () => {
      if (ctx) ctx.revert();
    };
  }, [reducedMotion]);

  return (
    <div
      ref={pageRef}
      id="top"
      className="min-h-screen bg-[var(--bg-main)] text-[var(--text-primary)] flex flex-col transition-colors duration-300"
    >
      <Navbar />

      <main className="flex-1">
        {/* 1. HERO SECTION — Full-width video, dark gradient overlay, editorial typography */}
        <section className="relative overflow-hidden bg-[#101A16]">
          <div className="relative min-h-[82vh] max-h-[860px] flex items-center">
            <img
              src={posterSrc}
              onError={() => setPosterSrc(HERO_FALLBACK_IMAGE)}
              alt="Digital camera lens optics"
              className="sb-hero-bg pointer-events-none absolute inset-0 w-full h-full object-cover object-center blur-[1.5px] will-change-transform"
            />

            {showVideo && (
              <video
                ref={videoRef}
                autoPlay
                muted
                loop
                playsInline
                preload="metadata"
                poster={posterSrc}
                onError={() => setVideoFailed(true)}
                className="sb-hero-bg pointer-events-none absolute inset-0 z-[1] w-full h-full object-cover object-center blur-[1.5px] will-change-transform"
              >
                <source src={HERO_VIDEO} type="video/mp4" />
              </video>
            )}

            <div className="pointer-events-none absolute inset-0 z-[2] bg-gradient-to-r from-[#09120E]/88 via-[#0B1712]/72 to-[#145C3B]/50" />
            <div className="pointer-events-none absolute inset-0 z-[2] bg-gradient-to-t from-[#09120E]/75 via-[#09120E]/35 to-[#09120E]/45" />

            <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-24 sm:py-32 w-full">
              <div className="max-w-3xl space-y-7">
                <motion.div
                  initial={reducedMotion ? false : { y: 10 }}
                  animate={{ y: 0 }}
                  transition={{ duration: 0.45 }}
                  className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-black/45 backdrop-blur-md border border-white/25 text-xs font-semibold tracking-wider uppercase text-[#52D69A]"
                >
                  <ShieldCheck className="w-4 h-4 text-[#52D69A]" />
                  <span>ProofLens Digital Forensics</span>
                </motion.div>

                <motion.h1
                  initial={reducedMotion ? false : { y: 16 }}
                  animate={{ y: 0 }}
                  transition={{ duration: 0.6, delay: 0.06 }}
                  className="text-4xl sm:text-6xl lg:text-[68px] font-extrabold tracking-[-0.03em] text-white leading-[1.05] [text-shadow:0_2px_20px_rgba(0,0,0,0.55)]"
                >
                  <span className="block">Trust What You See.</span>
                  <span className="block text-[#E9F5EE]">Verify What You Share.</span>
                </motion.h1>

                <motion.p
                  initial={reducedMotion ? false : { y: 14 }}
                  animate={{ y: 0 }}
                  transition={{ duration: 0.55, delay: 0.14 }}
                  className="text-lg sm:text-xl text-[#E6ECE8] max-w-2xl leading-relaxed font-normal [text-shadow:0_1px_10px_rgba(0,0,0,0.45)]"
                >
                  AI-powered image verification and forensic analysis—combining Error Level
                  Analysis, EXIF auditing, SHA-256 hashing, and modular ML detection in one refined
                  platform.
                </motion.p>

                <motion.div
                  initial={reducedMotion ? false : { y: 12 }}
                  animate={{ y: 0 }}
                  transition={{ duration: 0.55, delay: 0.22 }}
                  className="flex flex-wrap items-center gap-4 pt-2"
                >
                  <MagneticButton
                    to="/upload"
                    className="inline-flex items-center justify-center gap-2 px-8 py-4 rounded-full bg-[#16A36A] hover:bg-[#145C3B] text-white text-sm sm:text-base font-semibold shadow-lg shadow-black/30 transition-colors"
                  >
                    <span>Start Free Analysis</span>
                    <ArrowRight className="w-4 h-4 transition-transform duration-200 group-hover:translate-x-1" />
                  </MagneticButton>
                  <MagneticButton
                    href="#features"
                    className="inline-flex items-center justify-center gap-2 px-8 py-4 rounded-full bg-white/15 hover:bg-white/25 border border-white/40 text-white text-sm sm:text-base font-semibold backdrop-blur-md transition-colors"
                  >
                    <span>Explore Features</span>
                  </MagneticButton>
                </motion.div>
              </div>
            </div>
          </div>
        </section>

        {/* 2. EDITORIAL INTRODUCTION — Introduce ProofLens */}
        <section className="bg-[var(--bg-main)] py-24 sm:py-32 border-b border-[var(--border-color)] transition-colors duration-300">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-14">
            <div className="sq-reveal-block grid grid-cols-1 lg:grid-cols-12 gap-8 items-end">
              <div className="lg:col-span-7 space-y-4">
                <span className="text-xs font-bold uppercase tracking-[0.18em] text-[var(--green-primary)] dark:text-[var(--green-accent)]">
                  Introducing ProofLens
                </span>
                <h2 className="text-3xl sm:text-5xl font-extrabold tracking-[-0.025em] text-[var(--text-primary)] leading-[1.08]">
                  Built for clarity in an era of synthetic imagery.
                </h2>
              </div>
              <div className="lg:col-span-5">
                <p className="text-base sm:text-lg text-[var(--text-secondary)] leading-relaxed">
                  Every visual asset carries technical footprints. ProofLens brings laboratory-grade
                  forensic verification into a calm, editorial workflow—helping you examine evidence
                  without guesswork.
                </p>
              </div>
            </div>

            <div className="sq-reveal-block group overflow-hidden rounded-2xl border border-[var(--border-color)] bg-[var(--bg-subtle)] aspect-[16/9] max-h-[560px]">
              <img
                src={INTRO_IMAGE}
                alt="Editorial photography and digital asset review"
                loading="lazy"
                className="w-full h-full object-cover object-center transition-transform duration-700 ease-out group-hover:scale-[1.03]"
              />
            </div>
          </div>
        </section>

        {/* 3. VISUAL STORYTELLING SECTIONS — Alternating editorial bands */}
        <section
          id="features"
          className="bg-[var(--bg-main)] py-24 sm:py-32 transition-colors duration-300"
        >
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-24 sm:space-y-32">
            {STORYTELLING_SECTIONS.map((sec) => (
              <div
                key={sec.id}
                className="sq-reveal-block grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-16 items-center"
              >
                <div
                  className={`lg:col-span-6 ${sec.reverse ? "lg:order-2" : "lg:order-1"}`}
                >
                  <div className="group overflow-hidden rounded-2xl border border-[var(--border-color)] shadow-sm bg-[var(--bg-subtle)] aspect-[3/2]">
                    <img
                      src={sec.image}
                      alt={sec.imageAlt}
                      loading="lazy"
                      className="w-full h-full object-cover object-center transition-transform duration-700 ease-out group-hover:scale-105"
                    />
                  </div>
                </div>

                <div
                  className={`lg:col-span-6 space-y-5 ${
                    sec.reverse ? "lg:order-1" : "lg:order-2"
                  }`}
                >
                  <span className="inline-block text-xs font-mono font-bold tracking-[0.16em] text-[var(--green-primary)] dark:text-[var(--green-accent)]">
                    {sec.eyebrow}
                  </span>
                  <h2 className="text-3xl sm:text-4xl lg:text-[42px] font-extrabold tracking-[-0.02em] text-[var(--text-primary)] leading-[1.12]">
                    {sec.heading}
                  </h2>
                  <p className="text-base sm:text-lg text-[var(--text-secondary)] leading-relaxed">
                    {sec.description}
                  </p>

                  <ul className="space-y-3 pt-2">
                    {sec.bullets.map((b) => (
                      <li
                        key={b}
                        className="flex items-start gap-2.5 text-sm text-[var(--text-primary)]"
                      >
                        <CheckCircle2 className="w-4 h-4 text-[var(--green-accent)] shrink-0 mt-0.5" />
                        <span>{b}</span>
                      </li>
                    ))}
                  </ul>

                  <div className="pt-3">
                    <Link
                      to={sec.ctaTo}
                      className="inline-flex items-center gap-2 text-sm font-semibold text-[var(--green-primary)] dark:text-[var(--green-accent)] hover:underline underline-offset-4"
                    >
                      <span>{sec.ctaLabel}</span>
                      <ArrowRight className="w-4 h-4" />
                    </Link>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* 4. FEATURE GALLERY — 6 Large Visual Image Cards */}
        <section
          id="technology"
          className="bg-[var(--bg-subtle)] border-y border-[var(--border-color)] py-24 sm:py-32 transition-colors duration-300"
        >
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="max-w-2xl mb-16 space-y-4">
              <span className="text-xs font-bold uppercase tracking-[0.18em] text-[var(--green-primary)] dark:text-[var(--green-accent)]">
                Feature Gallery
              </span>
              <h2 className="text-3xl sm:text-5xl font-extrabold tracking-[-0.025em] text-[var(--text-primary)] leading-tight">
                Six Forensic Modules. One Cohesive Workspace.
              </h2>
              <p className="text-base sm:text-lg text-[var(--text-secondary)] leading-relaxed">
                Explore each verification instrument built into ProofLens—from compression residual
                maps to cryptographic integrity digests.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
              {FEATURE_GALLERY.map((card) => (
                <Link
                  key={card.title}
                  to={card.to}
                  className="sq-gallery-card group sb-card-hover overflow-hidden flex flex-col"
                >
                  <div className="aspect-[16/10] bg-[var(--bg-main)] overflow-hidden border-b border-[var(--border-color)]">
                    <img
                      src={card.image}
                      alt={card.imageAlt}
                      loading="lazy"
                      className="w-full h-full object-cover object-center transition-transform duration-700 ease-out group-hover:scale-105"
                    />
                  </div>
                  <div className="p-7 space-y-2.5 flex-1 flex flex-col justify-between">
                    <div className="space-y-2">
                      <h3 className="text-xl font-bold text-[var(--text-primary)] group-hover:text-[var(--green-primary)] dark:group-hover:text-[var(--green-accent)] transition-colors">
                        {card.title}
                      </h3>
                      <p className="text-sm text-[var(--text-secondary)] leading-relaxed">
                        {card.description}
                      </p>
                    </div>
                    <div className="pt-3 inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[var(--green-primary)] dark:text-[var(--green-accent)]">
                      <span>Launch Module</span>
                      <ArrowRight className="w-3.5 h-3.5 transition-transform duration-200 group-hover:translate-x-1" />
                    </div>
                  </div>
                </Link>
              ))}
            </div>
          </div>
        </section>

        {/* 5. HOW IT WORKS — Three Editorial Steps */}
        <section
          id="how-it-works"
          className="bg-[var(--bg-main)] py-24 sm:py-32 transition-colors duration-300"
        >
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="text-center max-w-2xl mx-auto mb-16 space-y-4">
              <span className="text-xs font-bold uppercase tracking-[0.18em] text-[var(--green-primary)] dark:text-[var(--green-accent)]">
                How It Works
              </span>
              <h2 className="text-3xl sm:text-5xl font-extrabold tracking-[-0.025em] text-[var(--text-primary)] leading-tight">
                From Upload to Verified Report
              </h2>
              <p className="text-base sm:text-lg text-[var(--text-secondary)]">
                Three deliberate steps designed for accuracy, transparency, and speed.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
              {HOW_IT_WORKS.map((item) => (
                <Link
                  key={item.step}
                  to={item.to}
                  className="sq-hiw-card group sb-card-hover overflow-hidden flex flex-col"
                >
                  <div className="aspect-[3/2] bg-[var(--bg-subtle)] overflow-hidden border-b border-[var(--border-color)]">
                    <img
                      src={item.image}
                      alt={item.imageAlt}
                      loading="lazy"
                      className="w-full h-full object-cover object-center transition-transform duration-700 ease-out group-hover:scale-105"
                    />
                  </div>
                  <div className="p-7 space-y-3 flex-1 flex flex-col justify-between">
                    <div className="space-y-2.5">
                      <span className="inline-block px-3 py-0.5 rounded-full bg-[var(--green-soft)] text-[var(--green-primary)] dark:text-[var(--green-accent)] text-xs font-mono font-bold">
                        STEP {item.step}
                      </span>
                      <h3 className="text-xl font-bold text-[var(--text-primary)] group-hover:text-[var(--green-accent)] transition-colors">
                        {item.title}
                      </h3>
                      <p className="text-sm text-[var(--text-secondary)] leading-relaxed">
                        {item.description}
                      </p>
                    </div>
                    <div className="pt-2 inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--green-primary)] dark:text-[var(--green-accent)]">
                      <span>Continue</span>
                      <ArrowRight className="w-3.5 h-3.5 transition-transform group-hover:translate-x-1" />
                    </div>
                  </div>
                </Link>
              ))}
            </div>
          </div>
        </section>

        {/* 6. CLOSING EDITORIAL CTA */}
        <section className="bg-gradient-to-br from-[#145C3B] to-[#0E442B] dark:from-[#168653] dark:to-[#103D28] text-white py-24 sm:py-28">
          <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 text-center space-y-6">
            <h2 className="text-3xl sm:text-5xl font-extrabold tracking-[-0.02em] leading-tight">
              Every Image Has a Story. Discover It.
            </h2>
            <p className="text-base sm:text-xl text-[#E9F5EE]/90 max-w-2xl mx-auto leading-relaxed">
              Start your digital investigation with ProofLens—upload an image or test our demo
              evidence samples right now.
            </p>
            <div className="pt-3">
              <MagneticButton
                to="/upload"
                className="inline-flex items-center justify-center gap-2 px-8 py-4 rounded-full bg-white hover:bg-[#E9F5EE] text-[#145C3B] text-base font-bold shadow-lg transition-colors"
              >
                <span>Analyze Your Image</span>
                <ArrowRight className="w-4 h-4 transition-transform duration-200 group-hover:translate-x-1" />
              </MagneticButton>
            </div>
          </div>
        </section>
      </main>

      <Footer />
    </div>
  );
}
