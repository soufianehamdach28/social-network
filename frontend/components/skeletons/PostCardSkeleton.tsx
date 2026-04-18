export function PostCardSkeleton() {
  return (
    <div className="post-skeleton" aria-hidden="true">
      <div className="post-skeleton-header">
        <div className="skeleton avatar-md rounded-full" />
        <div className="post-skeleton-meta">
          <div className="skeleton h-4 w-32" />
          <div className="skeleton h-3 w-20 mt-1" />
        </div>
      </div>
      <div className="post-skeleton-body">
        <div className="skeleton h-4 w-full" />
        <div className="skeleton h-4 w-5/6 mt-2" />
        <div className="skeleton h-4 w-3/4 mt-2" />
        <div className="skeleton h-48 w-full mt-3 rounded-lg" />
      </div>
      <div className="post-skeleton-actions">
        <div className="skeleton h-8 w-20" />
        <div className="skeleton h-8 w-20" />
        <div className="skeleton h-8 w-20" />
      </div>
    </div>
  );
}
