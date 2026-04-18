export function UserCardSkeleton() {
  return (
    <div className="user-card" aria-hidden="true">
      <div className="skeleton avatar-md rounded-full flex-shrink-0" />
      <div className="user-card-info flex-1">
        <div className="skeleton h-4 w-28" />
        <div className="skeleton h-3 w-44 mt-2" />
      </div>
      <div className="skeleton h-8 w-20 rounded-full" />
    </div>
  );
}
