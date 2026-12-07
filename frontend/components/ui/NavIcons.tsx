'use client';

interface NavIconProps {
  size?: number;
  active?: boolean;
  className?: string;
}

/**
 * Consumer-social navigation icon pack (outline when inactive, bold solid fill when active)
 * crafted for Sayplaza's Editorial Monochrome + Crimson Spark design language.
 */

export function HomeIcon({ size = 23, active = false, className }: NavIconProps) {
  if (active) {
    return (
      <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
        <path
          d="M12.97 2.59a1.5 1.5 0 0 0-1.94 0l-7.5 6.36A1.5 1.5 0 0 0 3 10.09V19.5A2.5 2.5 0 0 0 5.5 22h3.75a.75.75 0 0 0 .75-.75V16a2 2 0 0 1 4 0v5.25c0 .414.336.75.75.75h3.75A2.5 2.5 0 0 0 21 19.5v-9.41a1.5 1.5 0 0 0-.53-1.14l-7.5-6.36Z"
          fill="currentColor"
        />
      </svg>
    );
  }
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <path
        d="M3.75 10.15L11.35 3.7a1 1 0 0 1 1.3 0l7.6 6.45a1 1 0 0 1 .35.76V19.25A1.75 1.75 0 0 1 18.85 21H14.5v-5.25a2.5 2.5 0 0 0-5 0V21H5.15a1.75 1.75 0 0 1-1.75-1.75v-8.34a1 1 0 0 1 .35-.76Z"
        stroke="currentColor"
        strokeWidth="1.9"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function ExploreIcon({ size = 23, active = false, className }: NavIconProps) {
  if (active) {
    return (
      <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
        <path
          fillRule="evenodd"
          clipRule="evenodd"
          d="M12 2.25C6.615 2.25 2.25 6.615 2.25 12S6.615 21.75 12 21.75 21.75 17.385 21.75 12 17.385 2.25 12 2.25Zm3.82 5.93a.75.75 0 0 1 .18.78l-1.92 5.12a.75.75 0 0 1-.44.44l-5.12 1.92a.75.75 0 0 1-.96-.96l1.92-5.12a.75.75 0 0 1 .44-.44l5.12-1.92a.75.75 0 0 1 .78.18ZM12 10.75a1.25 1.25 0 1 0 0 2.5 1.25 1.25 0 0 0 0-2.5Z"
          fill="currentColor"
        />
      </svg>
    );
  }
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <circle cx="12" cy="12" r="9.25" stroke="currentColor" strokeWidth="1.9" />
      <path
        d="M15.4 8.6L13.55 13.55L8.6 15.4L10.45 10.45L15.4 8.6Z"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function NotificationsIcon({ size = 23, active = false, className }: NavIconProps) {
  if (active) {
    return (
      <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
        <path
          d="M12 2.25a6.75 6.75 0 0 0-6.75 6.75v3.52c0 .65-.2 1.29-.58 1.82l-1.15 1.61A1.25 1.25 0 0 0 4.54 18h14.92a1.25 1.25 0 0 0 1.02-2.05l-1.15-1.61a3.13 3.13 0 0 1-.58-1.82V9A6.75 6.75 0 0 0 12 2.25Z"
          fill="currentColor"
        />
        <path
          d="M9.4 19.5a2.75 2.75 0 0 0 5.2 0H9.4Z"
          fill="currentColor"
        />
      </svg>
    );
  }
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <path
        d="M18 9a6 6 0 1 0-12 0v3.6c0 .8-.26 1.58-.74 2.22L4.2 16.25A.9.9 0 0 0 4.92 17.7h14.16a.9.9 0 0 0 .72-1.45l-1.06-1.43a3.7 3.7 0 0 1-.74-2.22V9Z"
        stroke="currentColor"
        strokeWidth="1.9"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M9.6 20a2.5 2.5 0 0 0 4.8 0"
        stroke="currentColor"
        strokeWidth="1.9"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function MessagesIcon({ size = 23, active = false, className }: NavIconProps) {
  if (active) {
    return (
      <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
        <path
          fillRule="evenodd"
          clipRule="evenodd"
          d="M12 2.75C6.75 2.75 2.5 6.7 2.5 11.6c0 2.08.78 4 2.08 5.52-.12 1.24-.56 2.43-1.26 3.36a.65.65 0 0 0 .58 1.03c1.66-.1 3.3-.62 4.54-1.35 1.12.34 2.31.54 3.56.54 5.25 0 9.5-3.95 9.5-8.85S17.25 2.75 12 2.75Zm-3.65 7.9a1.15 1.15 0 1 0 0 2.3 1.15 1.15 0 0 0 0-2.3Zm3.65 0a1.15 1.15 0 1 0 0 2.3 1.15 1.15 0 0 0 0-2.3Zm3.65 0a1.15 1.15 0 1 0 0 2.3 1.15 1.15 0 0 0 0-2.3Z"
          fill="currentColor"
        />
      </svg>
    );
  }
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <path
        d="M20.75 11.65c0 4.5-3.92 8.15-8.75 8.15-1.2 0-2.34-.22-3.38-.63-.95.58-2.3 1.05-3.77 1.13.56-.83.93-1.85 1.05-2.9A7.82 7.82 0 0 1 3.25 11.65c0-4.5 3.92-8.15 8.75-8.15s8.75 3.65 8.75 8.15Z"
        stroke="currentColor"
        strokeWidth="1.9"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="8.7" cy="11.75" r="1.05" fill="currentColor" />
      <circle cx="12" cy="11.75" r="1.05" fill="currentColor" />
      <circle cx="15.3" cy="11.75" r="1.05" fill="currentColor" />
    </svg>
  );
}

export function CommunitiesIcon({ size = 23, active = false, className }: NavIconProps) {
  if (active) {
    return (
      <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
        <circle cx="9.25" cy="8.25" r="3.6" fill="currentColor" />
        <path
          d="M2.75 19.2c0-2.95 2.91-5.2 6.5-5.2s6.5 2.25 6.5 5.2a.8.8 0 0 1-.8.8H3.55a.8.8 0 0 1-.8-.8Z"
          fill="currentColor"
        />
        <circle cx="16.8" cy="9.2" r="2.75" fill="currentColor" fillOpacity="0.82" />
        <path
          d="M16.95 14.35c2.45.22 4.3 1.9 4.3 4.35a.8.8 0 0 1-.8.8h-3.1a5.4 5.4 0 0 0-.4-5.15Z"
          fill="currentColor"
          fillOpacity="0.82"
        />
      </svg>
    );
  }
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <circle cx="9.25" cy="8.25" r="3.25" stroke="currentColor" strokeWidth="1.9" />
      <path
        d="M3.25 19.25c0-2.76 2.69-4.75 6-4.75s6 1.99 6 4.75"
        stroke="currentColor"
        strokeWidth="1.9"
        strokeLinecap="round"
      />
      <circle cx="16.85" cy="9.1" r="2.35" stroke="currentColor" strokeWidth="1.8" />
      <path
        d="M17.3 14.6c1.95.32 3.45 1.75 3.45 3.9"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function ProfileIcon({ size = 23, active = false, className }: NavIconProps) {
  if (active) {
    return (
      <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
        <circle cx="12" cy="7.75" r="4.25" fill="currentColor" />
        <path
          d="M4.25 19.65C4.25 16.05 7.72 13.75 12 13.75s7.75 2.3 7.75 5.9a.85.85 0 0 1-.85.85H5.1a.85.85 0 0 1-.85-.85Z"
          fill="currentColor"
        />
      </svg>
    );
  }
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <circle cx="12" cy="7.75" r="3.75" stroke="currentColor" strokeWidth="1.9" />
      <path
        d="M4.75 19.75c0-3.2 3.25-5.25 7.25-5.25s7.25 2.05 7.25 5.25"
        stroke="currentColor"
        strokeWidth="1.9"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function SettingsIcon({ size = 23, active = false, className }: NavIconProps) {
  if (active) {
    return (
      <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
        <path
          fillRule="evenodd"
          clipRule="evenodd"
          d="M9.8 2.6a1.5 1.5 0 0 1 1.46-1.1h1.48a1.5 1.5 0 0 1 1.46 1.1l.36 1.42a7.5 7.5 0 0 1 1.56.65l1.28-.76a1.5 1.5 0 0 1 1.83.22l1.04 1.04a1.5 1.5 0 0 1 .22 1.83l-.76 1.28c.26.5.48 1.02.65 1.56l1.42.36a1.5 1.5 0 0 1 1.1 1.46v1.48a1.5 1.5 0 0 1-1.1 1.46l-1.42.36a7.5 7.5 0 0 1-.65 1.56l.76 1.28a1.5 1.5 0 0 1-.22 1.83l-1.04 1.04a1.5 1.5 0 0 1-1.83.22l-1.28-.76a7.5 7.5 0 0 1-1.56.65l-.36 1.42a1.5 1.5 0 0 1-1.46 1.1h-1.48a1.5 1.5 0 0 1-1.46-1.1l-.36-1.42a7.5 7.5 0 0 1-1.56-.65l-1.28.76a1.5 1.5 0 0 1-1.83-.22l-1.04-1.04a1.5 1.5 0 0 1-.22-1.83l.76-1.28a7.5 7.5 0 0 1-.65-1.56l-1.42-.36A1.5 1.5 0 0 1 1.5 12.74v-1.48a1.5 1.5 0 0 1 1.1-1.46l1.42-.36c.17-.54.39-1.06.65-1.56l-.76-1.28a1.5 1.5 0 0 1 .22-1.83l1.04-1.04a1.5 1.5 0 0 1 1.83-.22l1.28.76c.5-.26 1.02-.48 1.56-.65L9.8 2.6ZM12 8.75a3.25 3.25 0 1 0 0 6.5 3.25 3.25 0 0 0 0-6.5Z"
          fill="currentColor"
        />
      </svg>
    );
  }
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <circle cx="12" cy="12" r="3.1" stroke="currentColor" strokeWidth="1.9" />
      <path
        d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9c.26.6.85 1 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1Z"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function ComposeIcon({ size = 19, className }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <path
        d="M12 4.5v15M4.5 12h15"
        stroke="currentColor"
        strokeWidth="2.4"
        strokeLinecap="round"
      />
    </svg>
  );
}
