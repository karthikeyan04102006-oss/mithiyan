import { useEffect, useRef, useState } from "react";
import { motion, useMotionValue, useSpring } from "framer-motion";
import { useMotionPreferences } from "../hooks/useMotionPreferences";

const TRAIL_COUNT = 7;

export default function CustomCursor() {
  const { reducedMotion, isTouch } = useMotionPreferences();
  const [visible, setVisible] = useState(false);
  const [mode, setMode] = useState("default"); // default | button | image | text
  const [clicking, setClicking] = useState(false);

  const mouseX = useMotionValue(-100);
  const mouseY = useMotionValue(-100);

  const dotX = useSpring(mouseX, { stiffness: 900, damping: 42, mass: 0.25 });
  const dotY = useSpring(mouseY, { stiffness: 900, damping: 42, mass: 0.25 });

  const ringX = useSpring(mouseX, { stiffness: 260, damping: 28, mass: 0.55 });
  const ringY = useSpring(mouseY, { stiffness: 260, damping: 28, mass: 0.55 });

  // Lightweight particle trail refs updated via RAF only while moving
  const trailDotsRef = useRef([]);
  const trailPositionsRef = useRef(
    Array.from({ length: TRAIL_COUNT }, () => ({ x: -100, y: -100, alpha: 0 }))
  );
  const lastMoveRef = useRef(0);

  useEffect(() => {
    if (isTouch || reducedMotion) return;

    const handleMove = (e) => {
      mouseX.set(e.clientX);
      mouseY.set(e.clientY);
      lastMoveRef.current = performance.now();
      setVisible(true);

      // Update head of subtle trail
      const pts = trailPositionsRef.current;
      pts[0] = { x: e.clientX, y: e.clientY, alpha: 0.45 };

      const target = e.target;
      if (!target || !(target instanceof Element)) {
        setMode("default");
        return;
      }

      if (target.closest("[data-cursor='image'], img[data-forensic-zoom]")) {
        setMode("image");
      } else if (target.closest("a, button, [role='button'], input[type='range'], select")) {
        setMode("button");
      } else if (target.closest("input, textarea")) {
        setMode("text");
      } else {
        setMode("default");
      }
    };

    const handleDown = () => setClicking(true);
    const handleUp = () => setClicking(false);
    const handleLeave = () => setVisible(false);

    window.addEventListener("mousemove", handleMove, { passive: true });
    window.addEventListener("mousedown", handleDown, { passive: true });
    window.addEventListener("mouseup", handleUp, { passive: true });
    document.addEventListener("mouseleave", handleLeave);

    let rafId = 0;
    const tickTrail = () => {
      const pts = trailPositionsRef.current;
      for (let i = pts.length - 1; i > 0; i--) {
        pts[i].x += (pts[i - 1].x - pts[i].x) * 0.42;
        pts[i].y += (pts[i - 1].y - pts[i].y) * 0.42;
        pts[i].alpha *= 0.88;
      }
      pts[0].alpha *= 0.9;

      const idle = performance.now() - lastMoveRef.current > 240;
      trailDotsRef.current.forEach((el, idx) => {
        if (!el) return;
        const p = pts[idx];
        const opacity = idle ? 0 : Math.max(0, p.alpha * (1 - idx / TRAIL_COUNT));
        el.style.transform = `translate3d(${p.x - 2}px, ${p.y - 2}px, 0)`;
        el.style.opacity = opacity.toFixed(3);
      });

      rafId = requestAnimationFrame(tickTrail);
    };
    rafId = requestAnimationFrame(tickTrail);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener("mousemove", handleMove);
      window.removeEventListener("mousedown", handleDown);
      window.removeEventListener("mouseup", handleUp);
      document.removeEventListener("mouseleave", handleLeave);
    };
  }, [isTouch, reducedMotion, mouseX, mouseY]);

  if (isTouch || reducedMotion) return null;

  const ringScale =
    clicking ? 0.8 : mode === "button" ? 1.55 : mode === "image" ? 1.9 : mode === "text" ? 0.5 : 1;

  return (
    <div
      aria-hidden="true"
      className={`pointer-events-none fixed inset-0 z-[9999] transition-opacity duration-200 ${
        visible ? "opacity-100" : "opacity-0"
      }`}
    >
      {/* Subtle emerald particle trail */}
      {Array.from({ length: TRAIL_COUNT }).map((_, i) => (
        <span
          key={i}
          ref={(el) => {
            trailDotsRef.current[i] = el;
          }}
          className="fixed top-0 left-0 w-1 h-1 rounded-full bg-[#00A878]"
          style={{ opacity: 0, willChange: "transform, opacity" }}
        />
      ))}

      {/* Trailing transparent outer ring */}
      <motion.div
        style={{ x: ringX, y: ringY }}
        animate={{
          scale: ringScale,
          borderColor:
            mode === "image"
              ? "rgba(0, 168, 120, 0.9)"
              : mode === "button"
                ? "rgba(0, 168, 120, 0.75)"
                : "rgba(0, 168, 120, 0.45)",
          backgroundColor:
            mode === "button"
              ? "rgba(0, 168, 120, 0.09)"
              : mode === "image"
                ? "rgba(11, 23, 16, 0.45)"
                : "rgba(0, 0, 0, 0)",
        }}
        transition={{ duration: 0.18, ease: "easeOut" }}
        className="fixed top-0 left-0 -ml-5 -mt-5 w-10 h-10 rounded-full border flex items-center justify-center backdrop-blur-[1px]"
      >
        {mode === "image" && (
          <span className="text-[7px] font-mono font-bold tracking-widest text-[#00A878]">
            SCAN
          </span>
        )}
      </motion.div>

      {/* Inner glowing emerald dot */}
      <motion.div
        style={{ x: dotX, y: dotY }}
        animate={{
          scale: clicking ? 1.8 : mode === "image" ? 0 : 1,
        }}
        transition={{ duration: 0.12 }}
        className="fixed top-0 left-0 -ml-1.5 -mt-1.5 w-3 h-3 rounded-full bg-[#00A878] shadow-[0_0_12px_rgba(0,168,120,0.85)]"
      />
    </div>
  );
}
