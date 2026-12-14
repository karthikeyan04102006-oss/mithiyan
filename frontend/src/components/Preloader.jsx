import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { useMotionPreferences } from "../hooks/useMotionPreferences";

const SESSION_KEY = "prooflens_intro_shown";

export default function Preloader() {
  const { reducedMotion } = useMotionPreferences();
  const [active, setActive] = useState(() => {
    if (typeof window === "undefined") return false;
    return !sessionStorage.getItem(SESSION_KEY);
  });

  useEffect(() => {
    if (!active) return;
    sessionStorage.setItem(SESSION_KEY, "1");
    const timer = setTimeout(() => setActive(false), reducedMotion ? 200 : 800);
    return () => clearTimeout(timer);
  }, [active, reducedMotion]);

  if (!active || reducedMotion) return null;

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed top-0 inset-x-0 z-[9990] h-0.5 overflow-hidden"
    >
      <motion.div
        initial={{ x: "-100%" }}
        animate={{ x: "100%" }}
        transition={{ duration: 0.75, ease: [0.22, 1, 0.36, 1] }}
        className="h-full w-1/2 bg-gradient-to-r from-transparent via-[#16A36A] to-transparent"
      />
    </div>
  );
}
