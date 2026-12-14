import { useEffect, useState } from "react";

export function useMotionPreferences() {
  const [prefs, setPrefs] = useState(() => {
    if (typeof window === "undefined") {
      return { reducedMotion: false, isTouch: false, allowHeavyEffects: true };
    }
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const isTouch =
      window.matchMedia("(pointer: coarse)").matches || window.innerWidth < 768;
    return {
      reducedMotion,
      isTouch,
      allowHeavyEffects: !reducedMotion && !isTouch,
    };
  });

  useEffect(() => {
    const motionMq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const pointerMq = window.matchMedia("(pointer: coarse)");

    const update = () => {
      const reducedMotion = motionMq.matches;
      const isTouch = pointerMq.matches || window.innerWidth < 768;
      setPrefs({
        reducedMotion,
        isTouch,
        allowHeavyEffects: !reducedMotion && !isTouch,
      });
    };

    update();
    motionMq.addEventListener("change", update);
    pointerMq.addEventListener("change", update);
    window.addEventListener("resize", update, { passive: true });
    return () => {
      motionMq.removeEventListener("change", update);
      pointerMq.removeEventListener("change", update);
      window.removeEventListener("resize", update);
    };
  }, []);

  return prefs;
}
