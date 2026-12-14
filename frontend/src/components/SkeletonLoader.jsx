export function DashboardSkeleton() {
  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8 animate-pulse">
      <div className="flex justify-between items-center">
        <div className="space-y-2">
          <div className="h-7 w-56 rounded-lg bg-[var(--border-color)]" />
          <div className="h-4 w-80 rounded-lg bg-[var(--bg-subtle)]" />
        </div>
        <div className="h-10 w-40 rounded-full bg-[var(--green-soft)]" />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
        {Array.from({ length: 4 }).map((_, i) => (
          <div key={i} className="sb-card p-5 h-32 space-y-3">
            <div className="h-3 w-28 rounded bg-[var(--border-color)]" />
            <div className="h-8 w-20 rounded bg-[var(--green-soft)]" />
            <div className="h-3 w-36 rounded bg-[var(--bg-subtle)]" />
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 sb-panel h-72" />
        <div className="sb-panel h-72" />
      </div>
    </div>
  );
}

export function ResultsSkeleton() {
  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-7 animate-pulse">
      <div className="flex justify-between items-center">
        <div className="space-y-2">
          <div className="h-4 w-44 rounded bg-[var(--green-soft)]" />
          <div className="h-8 w-72 rounded-lg bg-[var(--border-color)]" />
        </div>
        <div className="h-10 w-44 rounded-full bg-[var(--green-soft)]" />
      </div>
      <div className="sb-panel h-24" />
      <div className="sb-panel h-[420px]" />
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="sb-panel h-56" />
        <div className="sb-panel h-56" />
        <div className="sb-panel h-56" />
      </div>
    </div>
  );
}

export function HistorySkeleton() {
  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5 animate-pulse">
      {Array.from({ length: 6 }).map((_, i) => (
        <div key={i} className="sb-card overflow-hidden">
          <div className="h-44 bg-[var(--border-color)]" />
          <div className="p-5 space-y-3">
            <div className="h-4 w-40 rounded bg-[var(--border-color)]" />
            <div className="h-6 w-32 rounded-full bg-[var(--green-soft)]" />
            <div className="h-3 w-48 rounded bg-[var(--bg-subtle)]" />
          </div>
        </div>
      ))}
    </div>
  );
}
