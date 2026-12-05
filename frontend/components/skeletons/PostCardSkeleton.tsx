interface PostCardSkeletonProps {
  withMedia?: boolean;
}

export function PostCardSkeleton({ withMedia = true }: PostCardSkeletonProps) {
  return (
    <article className="x-post" aria-hidden="true">
      {/* Left Avatar Column */}
      <div
        className="skeleton"
        style={{ width: 42, height: 42, borderRadius: '50%', flexShrink: 0 }}
      />

      {/* Right Body Column (matches PostCard 1:1) */}
      <div className="x-post-body">
        {/* Inline Author Row */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8 }}>
          <div className="skeleton" style={{ height: 14, width: 112, borderRadius: 6 }} />
          <div className="skeleton" style={{ height: 12, width: 78, borderRadius: 6 }} />
          <div className="skeleton" style={{ height: 12, width: 28, borderRadius: 6 }} />
        </div>

        {/* Post Copy Lines */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 7 }}>
          <div className="skeleton" style={{ height: 13.5, width: '96%', borderRadius: 6 }} />
          <div className="skeleton" style={{ height: 13.5, width: '74%', borderRadius: 6 }} />
        </div>

        {/* Optional Rounded Media Frame */}
        {withMedia && (
          <div
            className="skeleton"
            style={{
              height: 210,
              width: '100%',
              borderRadius: 16,
              marginTop: 12,
            }}
          />
        )}

        {/* Action Row */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 44, marginTop: 14 }}>
          <div className="skeleton" style={{ height: 18, width: 34, borderRadius: 9999 }} />
          <div className="skeleton" style={{ height: 18, width: 34, borderRadius: 9999 }} />
          <div className="skeleton" style={{ height: 18, width: 22, borderRadius: 9999 }} />
        </div>
      </div>
    </article>
  );
}
