# Sayplaza Frontend

Next.js `16` (App Router) web client for **Sayplaza**, built with **React 19**, **Tailwind CSS v4**, **TypeScript 5**, **Zustand 5**, **Axios**, and **Socket.IO**.

---

## Features & Design System

### Editorial Monochrome + Crimson Spark Palette
Defined via CSS custom properties in `app/globals.css` with first-class **Dark** and **Light** themes:

| Token Role | Dark Theme (`[data-theme="dark"]`) | Light Theme (`[data-theme="light"]`) |
| :--- | :--- | :--- |
| **Canvas (`--bg-primary`)** | `#0c0c0d` (Ink Black) | `#ffffff` (Crisp White) |
| **Elevated Surface (`--bg-secondary`)** | `#141416` | `#f7f7f8` |
| **Primary Text (`--text-primary`)** | `#fafafa` | `#111113` |
| **Secondary Text (`--text-secondary`)** | `#a1a1aa` | `#52525b` |
| **Brand Accent (`--accent-primary`)** | `#ff3b5c` (Crimson Spark) | `#e11d48` |
| **Primary CTA** | Monochrome Inverted (`#fafafa` bg / `#0c0c0d` text) | Monochrome Inverted (`#111113` bg / `#ffffff` text) |

- **Zero-Flicker Theme Persistence**: `useThemeStore` persists the user's choice under `localStorage["sayplaza_theme"]`, and an inline pre-hydration script in `app/layout.tsx` applies `data-theme` before first paint.
- **Custom Brand Identity**: Vector `BrandMark` (`components/ui/BrandMark.tsx`) and SVG browser/app icon (`app/icon.svg`).
- **Component Showcase**: Visit `/design-system` to preview buttons, badges, inputs, modals, tabs, and theme tokens.

### Responsive Shell (Mobile, Tablet & Desktop)
Managed by `components/layout/MainShell.tsx`:
- **Desktop (`xl+`)**: 3-column layout — sticky left `Sidebar` (brand mark, nav links, New Post CTA, `ThemeToggle`, user profile + logout), centered main feed column, and `RightSidebar` (search, communities, who to follow).
- **Tablet (`md–lg`)**: Compact icon-rail `Sidebar` (with icon-only compose, theme toggle, and logout) + full-width content column.
- **Mobile (`< md`)**: Sticky `MobileTopBar` (brand mark, theme toggle, quick profile/logout) + fixed 5-tab `BottomNav` (`Home`, `Explore`, `Messages`, `Notifications`, `Profile`) with safe-area padding and master-detail slide view in `/messages`.

### Connection-Aware Splash Screen
`components/ui/SplashScreen.tsx` renders before app hydration completes across all devices:
- Covers the viewport with inline positioning styles so it renders cleanly even before CSS/HMR finishes loading.
- Waits for document readiness (`document.readyState === "complete"`) and authentication bootstrap.
- Displays a subtle `"Still connecting — slow network detected..."` hint if loading exceeds ~2.2s, with a hard safety fallback so users are never stuck.

---

## App Router Pages

| Route | File | Description |
| :--- | :--- | :--- |
| `/` | `app/(main)/page.tsx` | Home Feed (`Following` / `Discover` tabs) & post composer |
| `/search` | `app/(main)/search/page.tsx` | Explore & unified search (`All`, `Users`, `Posts`, `Communities`) |
| `/notifications` | `app/(main)/notifications/page.tsx` | Live notifications (`All` / `Unread` tabs + mark all read) |
| `/messages` | `app/(main)/messages/page.tsx` | Real-time direct & group chat with typing indicators & presence |
| `/groups` | `app/(main)/groups/page.tsx` | Communities directory & group creation modal |
| `/groups/[id]` | `app/(main)/groups/[id]/page.tsx` | Community detail, feed, members, and events with RSVPs |
| `/profile/[id]` | `app/(main)/profile/[id]/page.tsx` | User profile, posts, saved posts, followers/following, edit profile, follow/block |
| `/login` | `app/(auth)/login/page.tsx` | Split-screen sign-in page (React Hook Form + Zod validation) |
| `/register` | `app/(auth)/register/page.tsx` | Split-screen registration page |
| `/design-system` | `app/design-system/page.tsx` | Sayplaza UI primitives & color token showcase |

---

## State Management & Networking

### Zustand Stores (`store/`)
| Store | Responsibility |
| :--- | :--- |
| `useAuthStore` | JWT session, current user, login/register/logout, full cross-store reset on logout |
| `useSocketStore` | Manages authenticated Socket.IO connections to `/chat` and `/notifications` |
| `usePostStore` | Feed pagination, post creation/update/delete, likes, comments, saves |
| `useChatStore` | Conversations list, active chat, message history, live typing & presence state |
| `useNotificationStore` | Notification list, unread badge counter, real-time incoming updates |
| `useGroupStore` | Communities list, group detail, membership, group posts & events |
| `useUserStore` | Profile lookups, follow/unfollow/request actions, follow status, suggested users |
| `useSearchStore` | Query state and categorized search results |
| `useThemeStore` | Persistent `dark` / `light` theme state synced to `document.documentElement.dataset.theme` |

### HTTP Client (`lib/axios.ts`)
- Base URL defaults to `process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000"`.
- Automatically attaches `Authorization: Bearer <token>` from `localStorage`.
- Safely unwraps the backend's `{ success, data, timestamp }` envelope (`'data' in response.data`).
- Clears stale auth state on `401 Unauthorized` responses.

---

## Environment Variables

| Variable | Default | Description |
| :--- | :--- | :--- |
| `NEXT_PUBLIC_API_URL` | `http://localhost:8000` | Sayplaza Backend REST API base URL |
| `NEXT_PUBLIC_WEBSOCKET_URL` | `http://localhost:8000` | Socket.IO server URL (`/chat` and `/notifications` namespaces) |

---

## Development & Build Commands

When running via Docker Compose (recommended):

```bash
# TypeScript type-check (no emit)
docker compose exec frontend npx tsc --noEmit

# ESLint check
docker compose exec frontend npm run lint

# Production build verification
docker compose exec frontend npm run build
```

To run locally outside Docker:

```bash
npm install
npm run dev
# Opens at http://localhost:3000
```
