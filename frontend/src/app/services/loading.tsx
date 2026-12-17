export default function Loading() {
  return (
    <div className="snvora-container py-16" aria-busy="true" aria-live="polite">
      <div className="h-8 w-64 animate-pulse rounded-lg bg-lavender-100" />
      <div className="mt-8 grid gap-6 md:grid-cols-2 lg:grid-cols-3">
        {Array.from({ length: 6 }).map((_, i) => (
          <div key={i} className="h-72 animate-pulse rounded-2xl bg-lavender-100/70" />
        ))}
      </div>
    </div>
  );
}
