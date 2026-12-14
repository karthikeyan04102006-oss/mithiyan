import { useEffect, useState } from "react";
import { useMotionPreferences } from "../hooks/useMotionPreferences";

export default function AnimatedNumber({ value, decimals = 0, duration = 650, suffix = "" }) {
  const { reducedMotion } = useMotionPreferences();
  const numeric = typeof value === "number" && Number.isFinite(value) ? value : null;
  const [display, setDisplay] = useState(numeric ?? 0);

  useEffect(() => {
    if (numeric === null) return;
    if (reducedMotion) {
      setDisplay(numeric);
      return;
    }

    let rafId = 0;
    const start = performance.now();
    const from = 0;

    const tick = (now) => {
      const t = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - t, 3);
      setDisplay(from + (numeric - from) * eased);
      if (t < 1) rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [numeric, duration, reducedMotion]);

  if (numeric === null) return <span>{value}</span>;
  return (
    <span>
      {display.toFixed(decimals)}
      {suffix}
    </span>
  );
}
