import { PostCardSkeleton } from './PostCardSkeleton';

export function ProfileSkeleton() {
  return (
    <div aria-hidden="true">
      {/* Sticky Top Header */}
      <div className="x-sticky-header">
        <div className="x-header-bar" style={{ justifyContent: 'flex-start', gap: 16 }}>
          <div className="skeleton" style={{ width: 28, height: 28, borderRadius: '50%' }} />
          <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
            <div className="skeleton" style={{ height: 15, width: 132, borderRadius: 6 }} />
            <div className="skeleton" style={{ height: 11, width: 58, borderRadius: 6 }} />
          </div>
        </div>
      </div>

      {/* Cover Banner */}
      <div className="skeleton" style={{ height: 170, width: '100%', borderRadius: 0 }} />

      {/* Avatar + Action Button + Info */}
      <div style={{ padding: '0 16px 16px', borderBottom: '1px solid var(--border)' }}>
        <div
          style={{
            display: 'flex',
            alignItems: 'flex-end',
            justifyContent: 'space-between',
            marginTop: -44,
            marginBottom: 14,
          }}
        >
          <div
            className="skeleton"
            style={{
              width: 96,
              height: 96,
              borderRadius: '50%',
              border: '4px solid var(--bg-base)',
            }}
          />
          <div className="skeleton" style={{ height: 34, width: 104, borderRadius: 9999 }} />
        </div>

        <div className="skeleton" style={{ height: 20, width: 164, borderRadius: 6 }} />
        <div className="skeleton" style={{ height: 13, width: 108, borderRadius: 6, marginTop: 6 }} />

        <div style={{ display: 'flex', flexDirection: 'column', gap: 7, marginTop: 14 }}>
          <div className="skeleton" style={{ height: 13, width: '88%', borderRadius: 6 }} />
          <div className="skeleton" style={{ height: 13, width: '58%', borderRadius: 6 }} />
        </div>

        <div style={{ display: 'flex', gap: 18, marginTop: 14 }}>
          <div className="skeleton" style={{ height: 13, width: 76, borderRadius: 6 }} />
          <div className="skeleton" style={{ height: 13, width: 76, borderRadius: 6 }} />
          <div className="skeleton" style={{ height: 13, width: 58, borderRadius: 6 }} />
        </div>
      </div>

      {/* Posts Feed Skeletons */}
      <PostCardSkeleton withMedia />
      <PostCardSkeleton withMedia={false} />
    </div>
  );
}
