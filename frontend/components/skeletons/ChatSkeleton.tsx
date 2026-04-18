export function ChatSkeleton() {
  return (
    <div className="flex flex-col gap-4 p-4" aria-hidden="true">
      {/* Incoming */}
      <div className="flex items-end gap-2">
        <div className="skeleton w-8 h-8 rounded-full flex-shrink-0" />
        <div className="flex flex-col gap-1">
          <div className="skeleton h-10 w-52 rounded-2xl rounded-bl-none" />
          <div className="skeleton h-3 w-16" />
        </div>
      </div>

      {/* Outgoing */}
      <div className="flex items-end gap-2 justify-end">
        <div className="flex flex-col gap-1 items-end">
          <div className="skeleton h-10 w-40 rounded-2xl rounded-br-none" />
          <div className="skeleton h-3 w-12" />
        </div>
      </div>

      {/* Incoming (longer) */}
      <div className="flex items-end gap-2">
        <div className="skeleton w-8 h-8 rounded-full flex-shrink-0" />
        <div className="skeleton h-10 w-64 rounded-2xl rounded-bl-none" />
      </div>

      {/* Outgoing */}
      <div className="flex items-end gap-2 justify-end">
        <div className="skeleton h-10 w-56 rounded-2xl rounded-br-none" />
      </div>
    </div>
  );
}
