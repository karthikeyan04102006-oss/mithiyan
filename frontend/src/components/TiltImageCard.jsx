export default function TiltImageCard({ children, className = "" }) {
  return (
    <div
      className={`group relative overflow-hidden rounded-2xl border border-[var(--border-color)] bg-[var(--bg-card)] transition-all duration-300 hover:border-[var(--green-accent)] hover:shadow-lg ${className}`}
    >
      {children}
    </div>
  );
}
