export function UserCardSkeleton() {
  return (
    <div className="user-card" aria-hidden="true">
      <div
        className="skeleton"
        style={{ width: 42, height: 42, borderRadius: '50%', flexShrink: 0 }}
      />
      <div className="user-card-info" style={{ flex: 1, gap: 6 }}>
        <div className="skeleton" style={{ height: 14, width: 128, borderRadius: 6 }} />
        <div className="skeleton" style={{ height: 12, width: 88, borderRadius: 6 }} />
        <div className="skeleton" style={{ height: 12, width: '72%', borderRadius: 6 }} />
      </div>
      <div
        className="skeleton"
        style={{ height: 32, width: 72, borderRadius: 9999, flexShrink: 0 }}
      />
    </div>
  );
}
