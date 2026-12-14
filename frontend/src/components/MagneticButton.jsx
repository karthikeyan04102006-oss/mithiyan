import { useRef } from "react";
import { Link } from "react-router-dom";
import { motion, useMotionValue, useSpring } from "framer-motion";
import { useMotionPreferences } from "../hooks/useMotionPreferences";

export default function MagneticButton({
  to,
  href,
  onClick,
  type = "button",
  disabled = false,
  className = "",
  strength = 0.22,
  children,
  ...rest
}) {
  const ref = useRef(null);
  const { allowHeavyEffects } = useMotionPreferences();
  const x = useMotionValue(0);
  const y = useMotionValue(0);
  const springX = useSpring(x, { stiffness: 320, damping: 22, mass: 0.4 });
  const springY = useSpring(y, { stiffness: 320, damping: 22, mass: 0.4 });

  const handleMouseMove = (e) => {
    if (!allowHeavyEffects || disabled || !ref.current) return;
    const rect = ref.current.getBoundingClientRect();
    const dx = (e.clientX - (rect.left + rect.width / 2)) * strength;
    const dy = (e.clientY - (rect.top + rect.height / 2)) * strength;
    x.set(Math.max(-10, Math.min(10, dx)));
    y.set(Math.max(-8, Math.min(8, dy)));
  };

  const handleMouseLeave = () => {
    x.set(0);
    y.set(0);
  };

  const motionProps = {
    ref,
    onMouseMove: handleMouseMove,
    onMouseLeave: handleMouseLeave,
    style: allowHeavyEffects ? { x: springX, y: springY } : undefined,
    whileHover: !disabled && allowHeavyEffects ? { scale: 1.02 } : undefined,
    whileTap: !disabled ? { scale: 0.98 } : undefined,
    transition: { type: "spring", stiffness: 400, damping: 24 },
  };

  if (to) {
    return (
      <motion.div {...motionProps} className="inline-block">
        <Link to={to} className={`group relative overflow-hidden ${className}`} {...rest}>
          {children}
        </Link>
      </motion.div>
    );
  }

  if (href) {
    return (
      <motion.div {...motionProps} className="inline-block">
        <a href={href} className={`group relative overflow-hidden ${className}`} {...rest}>
          {children}
        </a>
      </motion.div>
    );
  }

  return (
    <motion.button
      {...motionProps}
      type={type}
      disabled={disabled}
      onClick={onClick}
      className={`group relative overflow-hidden ${className}`}
      {...rest}
    >
      {children}
    </motion.button>
  );
}
