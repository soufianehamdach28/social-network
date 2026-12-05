export function ChatSkeleton() {
  return (
    <div
      style={{ display: 'flex', flexDirection: 'column', gap: 16, padding: 16 }}
      aria-hidden="true"
    >
      {/* Incoming */}
      <div style={{ display: 'flex', alignItems: 'flex-end', gap: 8 }}>
        <div className="skeleton" style={{ width: 28, height: 28, borderRadius: '50%', flexShrink: 0 }} />
        <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
          <div className="skeleton" style={{ height: 38, width: 196, borderRadius: '18px 18px 18px 4px' }} />
          <div className="skeleton" style={{ height: 10, width: 48, borderRadius: 6 }} />
        </div>
      </div>

      {/* Outgoing */}
      <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 5 }}>
          <div className="skeleton" style={{ height: 38, width: 164, borderRadius: '18px 18px 4px 18px' }} />
          <div className="skeleton" style={{ height: 10, width: 44, borderRadius: 6 }} />
        </div>
      </div>

      {/* Incoming longer */}
      <div style={{ display: 'flex', alignItems: 'flex-end', gap: 8 }}>
        <div className="skeleton" style={{ width: 28, height: 28, borderRadius: '50%', flexShrink: 0 }} />
        <div className="skeleton" style={{ height: 48, width: 230, borderRadius: '18px 18px 18px 4px' }} />
      </div>

      {/* Outgoing */}
      <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
        <div className="skeleton" style={{ height: 38, width: 205, borderRadius: '18px 18px 4px 18px' }} />
      </div>
    </div>
  );
}

export function ChatListSkeleton({ count = 6 }: { count?: number }) {
  return (
    <div aria-hidden="true">
      {Array.from({ length: count }).map((_, i) => (
        <div
          key={i}
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 12,
            padding: '12px 16px',
            borderBottom: '1px solid var(--border)',
          }}
        >
          <div className="skeleton" style={{ width: 42, height: 42, borderRadius: '50%', flexShrink: 0 }} />
          <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 7 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12 }}>
              <div className="skeleton" style={{ height: 13.5, width: 112, borderRadius: 6 }} />
              <div className="skeleton" style={{ height: 11, width: 34, borderRadius: 6 }} />
            </div>
            <div className="skeleton" style={{ height: 12, width: '78%', borderRadius: 6 }} />
          </div>
        </div>
      ))}
    </div>
  );
}
