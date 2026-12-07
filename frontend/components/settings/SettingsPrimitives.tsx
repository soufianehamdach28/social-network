'use client';

import React from 'react';

export function ToggleSwitch({
  checked,
  disabled,
  onChange,
  label,
}: {
  checked: boolean;
  disabled?: boolean;
  onChange: (next: boolean) => void;
  label: string;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      style={{
        width: 44,
        height: 25,
        borderRadius: 999,
        padding: 3,
        border: 'none',
        background: checked ? 'var(--accent)' : 'var(--border-strong)',
        display: 'inline-flex',
        alignItems: 'center',
        justifyContent: checked ? 'flex-end' : 'flex-start',
        cursor: disabled ? 'not-allowed' : 'pointer',
        opacity: disabled ? 0.5 : 1,
        transition: 'background 160ms ease',
        flexShrink: 0,
      }}
    >
      <span
        style={{
          width: 19,
          height: 19,
          borderRadius: '50%',
          background: '#ffffff',
          boxShadow: '0 1px 3px rgba(0, 0, 0, 0.28)',
        }}
      />
    </button>
  );
}

export function ComingSoonBadge({ label = 'Soon' }: { label?: string }) {
  return (
    <span
      style={{
        fontSize: 10.5,
        fontWeight: 700,
        letterSpacing: '0.04em',
        textTransform: 'uppercase',
        padding: '2px 7px',
        borderRadius: 999,
        background: 'var(--bg-elevated)',
        border: '1px solid var(--border)',
        color: 'var(--text-muted)',
        lineHeight: 1.4,
      }}
    >
      {label}
    </span>
  );
}

export function SectionHeading({
  category,
  title,
  subtitle,
}: {
  category: string;
  title: string;
  subtitle: string;
}) {
  return (
    <div style={{ marginBottom: 24 }}>
      <div
        style={{
          fontSize: 11.5,
          fontWeight: 700,
          textTransform: 'uppercase',
          letterSpacing: '0.06em',
          color: 'var(--accent)',
          marginBottom: 6,
        }}
      >
        Settings · {category}
      </div>
      <h2
        style={{
          margin: '0 0 6px',
          fontSize: 23,
          fontWeight: 800,
          letterSpacing: '-0.03em',
          color: 'var(--text-primary)',
        }}
      >
        {title}
      </h2>
      <p style={{ margin: 0, fontSize: 14, lineHeight: 1.55, color: 'var(--text-secondary)' }}>
        {subtitle}
      </p>
    </div>
  );
}

export function SettingsGroupCard({
  label,
  children,
}: {
  label?: string;
  children: React.ReactNode;
}) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
      {label && (
        <div
          style={{
            paddingLeft: 4,
            fontSize: 12,
            fontWeight: 700,
            textTransform: 'uppercase',
            letterSpacing: '0.05em',
            color: 'var(--text-muted)',
          }}
        >
          {label}
        </div>
      )}
      <div
        style={{
          borderRadius: 16,
          border: '1px solid var(--border)',
          background: 'var(--bg-base)',
          overflow: 'hidden',
        }}
      >
        {children}
      </div>
    </div>
  );
}

export function SettingRow({
  icon,
  title,
  description,
  badge,
  right,
  danger,
  divider = false,
}: {
  icon?: React.ReactNode;
  title: string;
  description?: string;
  badge?: React.ReactNode;
  right?: React.ReactNode;
  danger?: boolean;
  divider?: boolean;
}) {
  return (
    <div
      style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: 16,
        padding: '15px 18px',
        borderTop: divider ? '1px solid var(--border)' : 'none',
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: 13, minWidth: 0, flex: 1 }}>
        {icon && (
          <span
            style={{
              width: 34,
              height: 34,
              borderRadius: 10,
              background: danger ? 'var(--danger-muted)' : 'var(--bg-surface)',
              border: '1px solid var(--border)',
              color: danger ? 'var(--danger)' : 'var(--text-secondary)',
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              flexShrink: 0,
            }}
          >
            {icon}
          </span>
        )}
        <div style={{ minWidth: 0 }}>
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 8,
              flexWrap: 'wrap',
              fontSize: 14.5,
              fontWeight: 600,
              color: danger ? 'var(--danger)' : 'var(--text-primary)',
            }}
          >
            <span>{title}</span>
            {badge}
          </div>
          {description && (
            <div
              style={{
                fontSize: 12.5,
                lineHeight: 1.45,
                color: 'var(--text-secondary)',
                marginTop: 2,
              }}
            >
              {description}
            </div>
          )}
        </div>
      </div>

      {right && <div style={{ flexShrink: 0 }}>{right}</div>}
    </div>
  );
}

export function SegmentedChoice({
  options,
  value,
  onSelect,
}: {
  options: { id: string; label: string }[];
  value: string;
  onSelect: (id: string) => void;
}) {
  return (
    <div
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        padding: 3,
        borderRadius: 10,
        background: 'var(--bg-surface)',
        border: '1px solid var(--border)',
        gap: 2,
      }}
    >
      {options.map((opt) => {
        const active = opt.id === value;
        return (
          <button
            key={opt.id}
            type="button"
            onClick={() => onSelect(opt.id)}
            style={{
              height: 28,
              padding: '0 10px',
              borderRadius: 7,
              border: active ? '1px solid var(--border-strong)' : '1px solid transparent',
              background: active ? 'var(--bg-base)' : 'transparent',
              color: active ? 'var(--text-primary)' : 'var(--text-secondary)',
              fontSize: 12,
              fontWeight: active ? 700 : 500,
              cursor: 'pointer',
              fontFamily: 'inherit',
              whiteSpace: 'nowrap',
            }}
          >
            {opt.label}
          </button>
        );
      })}
    </div>
  );
}
