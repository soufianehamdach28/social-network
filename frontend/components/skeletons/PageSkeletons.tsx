import { PostCardSkeleton } from './PostCardSkeleton';

export function NotificationSkeleton({ count = 6 }: { count?: number }) {
  return (
    <div aria-hidden="true">
      {Array.from({ length: count }).map((_, i) => (
        <div
          key={i}
          style={{
            display: 'flex',
            alignItems: 'flex-start',
            gap: 12,
            padding: '14px 16px',
            borderBottom: '1px solid var(--border)',
          }}
        >
          <div className="skeleton" style={{ width: 22, height: 22, borderRadius: '50%', marginTop: 6, flexShrink: 0 }} />
          <div className="skeleton" style={{ width: 36, height: 36, borderRadius: '50%', flexShrink: 0 }} />
          <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 7, paddingTop: 2 }}>
            <div className="skeleton" style={{ height: 13.5, width: `${62 + (i % 3) * 11}%`, borderRadius: 6 }} />
            <div className="skeleton" style={{ height: 11.5, width: 72, borderRadius: 6 }} />
          </div>
        </div>
      ))}
    </div>
  );
}

export function GroupCardSkeleton({ count = 5 }: { count?: number }) {
  return (
    <div aria-hidden="true">
      {Array.from({ length: count }).map((_, i) => (
        <div
          key={i}
          className="x-post"
          style={{ alignItems: 'center' }}
        >
          <div className="skeleton" style={{ width: 56, height: 56, borderRadius: 14, flexShrink: 0 }} />
          <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 7 }}>
            <div className="skeleton" style={{ height: 15, width: 176, borderRadius: 6 }} />
            <div className="skeleton" style={{ height: 12.5, width: '92%', borderRadius: 6 }} />
            <div className="skeleton" style={{ height: 12, width: 88, borderRadius: 6 }} />
          </div>
        </div>
      ))}
    </div>
  );
}

export function GroupDetailSkeleton() {
  return (
    <div aria-hidden="true">
      <div className="x-sticky-header">
        <div className="x-header-bar" style={{ justifyContent: 'flex-start', gap: 16 }}>
          <div className="skeleton" style={{ width: 28, height: 28, borderRadius: '50%' }} />
          <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
            <div className="skeleton" style={{ height: 15, width: 168, borderRadius: 6 }} />
            <div className="skeleton" style={{ height: 11, width: 76, borderRadius: 6 }} />
          </div>
        </div>
      </div>

      <div className="skeleton" style={{ height: 150, width: '100%', borderRadius: 0 }} />

      <div style={{ padding: 16, borderBottom: '1px solid var(--border)' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
          <div className="skeleton" style={{ height: 22, width: 210, borderRadius: 6 }} />
          <div className="skeleton" style={{ height: 32, width: 76, borderRadius: 9999 }} />
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 7 }}>
          <div className="skeleton" style={{ height: 13.5, width: '92%', borderRadius: 6 }} />
          <div className="skeleton" style={{ height: 13.5, width: '64%', borderRadius: 6 }} />
        </div>
        <div style={{ display: 'flex', gap: 14, marginTop: 14 }}>
          <div className="skeleton" style={{ height: 13, width: 92, borderRadius: 6 }} />
          <div className="skeleton" style={{ height: 13, width: 110, borderRadius: 6 }} />
        </div>
      </div>

      <PostCardSkeleton withMedia={false} />
      <PostCardSkeleton withMedia />
    </div>
  );
}

export function RightRailCardSkeleton({ rows = 3, withAvatar = false }: { rows?: number; withAvatar?: boolean }) {
  return (
    <section className="x-rail-card" aria-hidden="true">
      <div style={{ padding: '14px 16px 8px' }}>
        <div className="skeleton" style={{ height: 17, width: 118, borderRadius: 6 }} />
      </div>
      <div>
        {Array.from({ length: rows }).map((_, i) => (
          <div key={i} className="x-rail-item" style={{ gap: 10 }}>
            {withAvatar && (
              <div className="skeleton" style={{ width: 38, height: 38, borderRadius: '50%', flexShrink: 0 }} />
            )}
            <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 6 }}>
              <div className="skeleton" style={{ height: 13.5, width: withAvatar ? 104 : 156, borderRadius: 6 }} />
              <div className="skeleton" style={{ height: 11.5, width: withAvatar ? 76 : 86, borderRadius: 6 }} />
            </div>
            {withAvatar && (
              <div className="skeleton" style={{ height: 30, width: 66, borderRadius: 9999, flexShrink: 0 }} />
            )}
          </div>
        ))}
      </div>
    </section>
  );
}
