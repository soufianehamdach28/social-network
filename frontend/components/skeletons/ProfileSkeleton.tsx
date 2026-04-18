export function ProfileSkeleton() {
  return (
    <div aria-hidden="true">
      {/* Cover */}
      <div className="skeleton h-48 w-full rounded-none" />

      {/* Header */}
      <div className="profile-skeleton-header">
        <div className="skeleton avatar-xl rounded-full -mt-12 border-4 border-[var(--bg-base)]" />
        <div className="flex-1 mt-3">
          <div className="skeleton h-5 w-40" />
          <div className="skeleton h-3 w-24 mt-2" />
        </div>
        <div className="skeleton h-9 w-28 rounded-full mt-3" />
      </div>

      {/* Bio */}
      <div className="px-4 mt-4 space-y-2">
        <div className="skeleton h-3 w-full" />
        <div className="skeleton h-3 w-3/4" />
      </div>

      {/* Stats */}
      <div className="flex gap-6 px-4 mt-4">
        {[1, 2, 3].map((i) => (
          <div key={i} className="flex flex-col items-center gap-1">
            <div className="skeleton h-5 w-10" />
            <div className="skeleton h-3 w-16" />
          </div>
        ))}
      </div>
    </div>
  );
}
