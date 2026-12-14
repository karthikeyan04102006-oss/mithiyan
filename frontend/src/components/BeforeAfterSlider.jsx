import { useRef, useState } from "react";
import { MoveHorizontal } from "lucide-react";

export default function BeforeAfterSlider({
  beforeSrc,
  afterSrc,
  beforeLabel = "Original",
  afterLabel = "ELA Overlay",
  className = "",
}) {
  const containerRef = useRef(null);
  const [position, setPosition] = useState(50);
  const [dragging, setDragging] = useState(false);

  const updateFromClientX = (clientX) => {
    if (!containerRef.current) return;
    const rect = containerRef.current.getBoundingClientRect();
    const pct = ((clientX - rect.left) / Math.max(rect.width, 1)) * 100;
    setPosition(Math.max(2, Math.min(98, pct)));
  };

  return (
    <div
      ref={containerRef}
      onPointerDown={(e) => {
        setDragging(true);
        e.currentTarget.setPointerCapture(e.pointerId);
        updateFromClientX(e.clientX);
      }}
      onPointerMove={(e) => {
        if (dragging) updateFromClientX(e.clientX);
      }}
      onPointerUp={() => setDragging(false)}
      onPointerCancel={() => setDragging(false)}
      className={`relative select-none overflow-hidden rounded-xl border border-[var(--border-color)] bg-[var(--bg-main)] cursor-ew-resize ${className}`}
    >
      <img
        src={afterSrc}
        alt={afterLabel}
        draggable={false}
        className="block max-h-[480px] w-full object-contain pointer-events-none"
      />

      <div
        className="absolute inset-0 overflow-hidden pointer-events-none"
        style={{ clipPath: `inset(0 ${100 - position}% 0 0)` }}
      >
        <img
          src={beforeSrc}
          alt={beforeLabel}
          draggable={false}
          className="block max-h-[480px] w-full object-contain"
        />
      </div>

      <span className="pointer-events-none absolute top-3 left-3 px-2.5 py-1 rounded-full bg-[var(--bg-card)]/90 border border-[var(--border-color)] text-[11px] font-mono text-[var(--text-primary)] shadow-sm">
        {beforeLabel}
      </span>
      <span className="pointer-events-none absolute top-3 right-3 px-2.5 py-1 rounded-full bg-[var(--green-primary)]/95 text-[11px] font-mono text-white shadow-sm">
        {afterLabel}
      </span>

      <div
        className="absolute inset-y-0 w-0.5 bg-[var(--green-accent)] shadow-md pointer-events-none"
        style={{ left: `${position}%` }}
      >
        <div
          role="slider"
          tabIndex={0}
          aria-label="Before and after image comparison slider"
          aria-valuemin={2}
          aria-valuemax={98}
          aria-valuenow={Math.round(position)}
          onKeyDown={(e) => {
            if (e.key === "ArrowLeft") setPosition((p) => Math.max(2, p - 4));
            if (e.key === "ArrowRight") setPosition((p) => Math.min(98, p + 4));
          }}
          className="pointer-events-auto absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-9 h-9 rounded-full bg-[var(--bg-card)] border-2 border-[var(--green-primary)] text-[var(--green-primary)] dark:text-[var(--green-accent)] flex items-center justify-center shadow-md focus:outline-none focus:ring-2 focus:ring-[var(--green-accent)]"
        >
          <MoveHorizontal className="w-4 h-4" />
        </div>
      </div>
    </div>
  );
}
