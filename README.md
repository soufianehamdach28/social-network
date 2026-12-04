# Sayplaza

**Sayplaza** is a full-stack, real-time social networking platform built with **NestJS**, **Next.js (App Router)**, **PostgreSQL**, **Redis**, and **S3-compatible object storage**. Designed around an **Editorial Monochrome + Crimson Spark** aesthetic with full **Dark & Light themes**, responsive layouts across mobile/tablet/desktop, and live WebSocket messaging and notifications.

---

## Key Features

- **Home Feed & Discover**: Cursor-paginated chronological following feed (`/feed`) and public discovery feed (`/feed/discover`), backed by Redis caching and BullMQ background workers.
- **Posts & Engagement**: Create, edit, and delete posts with granular privacy (`public`, `friends`, `private`), likes, nested comments, and saved bookmarks.
- **Social Graph & Privacy**: Public/private accounts, follow/unfollow, follow request approval workflow, mutual-follow friend visibility, and bidirectional user blocking.
- **Real-Time Messaging**: Direct and group conversations over Socket.IO (`/chat`) with online/offline presence, typing indicators, read receipts, and REST-to-WebSocket fan-out.
- **Real-Time Notifications**: Live notification delivery over Socket.IO (`/notifications`) processed asynchronously via BullMQ with per-user mute and preference filtering.
- **Communities & Events**: Public and private groups with member management, group feeds, and community events with RSVP status (`going`, `interested`, `not_going`).
- **Unified Search**: Trigram-indexed (`pg_trgm`) search across users, posts, and groups with privacy and block-list enforcement.
- **Modern Responsive UI**:
  - **Editorial Monochrome + Crimson Spark** design system with persistent **Dark / Light** theme switching (`#0c0c0d` / `#ff3b5c` dark; `#ffffff` / `#e11d48` light).
  - Adaptive 3-column desktop shell, tablet rail, and mobile top bar + 5-tab bottom navigation.
  - Connection-aware **Splash Screen** that prevents layout flash and informs users on slow networks.
- **Security Hardened**:
  - Session-backed JWT authentication with server-side logout revocation and soft-delete validation.
  - Global tiered rate limiting (`@nestjs/throttler`) with strict overrides on `/auth/login` and `/auth/register`.
  - Strict DTO validation (`class-validator`), UUID parameter validation, centralized error sanitization, and object-level authorization checks across chats, posts, profiles, and groups.

---

## Architecture Overview

```text
┌─────────────────────────────────────────────────────────────────────────┐
│                          Sayplaza Stack                                 │
├─────────────────────────────┬───────────────────────────────────────────┤
│  Frontend (:3000)           │  Next.js 16 (App Router) · React 19       │
│  frontend/                  │  Tailwind CSS v4 · Zustand · Socket.IO    │
└──────────────┬──────────────┴─────────────────────┬─────────────────────┘
               │ REST (Axios) + WebSockets          │
               ▼                                    ▼
┌─────────────────────────────────────────────────────────────────────────┐
│  Backend API & Gateways (:8000)                                         │
│  NestJS 11 · Prisma 6 · Passport JWT · Socket.IO (/chat, /notifications)│
│  ThrottlerGuard · BullMQ Workers · Redis Cache                          │
└──────┬──────────────────────┬─────────────────────┬─────────────────────┘
       │                      │                     │
       ▼                      ▼                     ▼
┌──────────────┐      ┌──────────────┐      ┌──────────────────────────┐
│ PostgreSQL   │      │ Redis 7      │      │ S3 Storage (pgsty/silo)  │
│ 15 (:5432)   │      │ (:6379)      │      │ API :9000 · UI :9001     │
│ 28 Tables    │      │ Cache+Queues │      │ Provisioned Media Bucket │
└──────────────┘      └──────────────┘      └──────────────────────────┘
```

---

## Tech Stack

| Layer | Technologies |
| :--- | :--- |
| **Frontend** | Next.js `16.2.3`, React `19`, TypeScript `5`, Tailwind CSS `v4`, Zustand `5`, TanStack React Query, Axios, React Hook Form, Zod, `socket.io-client`, Lucide Icons |
| **Backend** | NestJS `11`, TypeScript `5.7`, Prisma `6.19`, Passport JWT, `bcrypt`, Socket.IO `4.8`, BullMQ `5`, `ioredis`, `@nestjs/throttler`, `class-validator`, `@aws-sdk/client-s3`, `sharp` |
| **Database** | PostgreSQL `15` (`postgres:15-alpine`) with `uuid-ossp` and `pg_trgm` extensions |
| **Infrastructure** | Docker & Docker Compose, Redis `7` (`redis:7-alpine`), S3-compatible storage (`pgsty/silo`) |

---

## Quick Start (Docker Compose)

### Prerequisites
- [Docker](https://docs.docker.com/get-docker/) and Docker Compose v2

### 1. Start All Services
```bash
git clone https://github.com/soufianehamdach28/social-network
cd social-network
docker compose up -d --build
```

### 2. Apply Migrations & Seed Demo Data
The seed script populates all **28 tables** with realistic users, posts, comments, likes, follows, groups, events, conversations, messages, and notifications:

```bash
docker compose exec backend npx prisma migrate deploy
docker compose exec backend npx prisma db seed
```

### 3. Access the Application

| Service | URL |
| :--- | :--- |
| **Sayplaza Web App** | http://localhost:3000 |
| **Backend REST API** | http://localhost:8000 |
| **S3 Storage Console (Silo)** | http://localhost:9001 (`minioadmin` / `minioadmin`) |
| **PostgreSQL** | `localhost:5432` (`postgres` / `password` / DB `social_network`) |
| **Redis** | `localhost:6379` |

### Demo Accounts (Seeded)

All seeded accounts share the password **`password123`**:

| Role | Email | Handle |
| :--- | :--- | :--- |
| Standard User | `demo@social.dev` | `@demouser` |
| Admin | `admin@social.dev` | `@adminuser` |
| Moderator | `mod@social.dev` | `@moduser` |

---

## Project Structure

```text
social-network/
├── backend/                 # NestJS API, WebSockets, BullMQ workers, Prisma schema & seed
│   ├── prisma/              # schema.prisma, migrations/, seed.ts
│   ├── src/
│   │   ├── common/          # JWT guard, CurrentUser decorator, exception filter, interceptors
│   │   └── modules/         # auth, users, posts, feed, follows, follow-requests,
│   │                        # blocked-users, groups, chat, notifications, search, cache, jobs
│   ├── test/                # Jest E2E specs
│   └── README.md            # Detailed Backend & API documentation
├── frontend/                # Next.js App Router client (Sayplaza UI)
│   ├── app/                 # (auth) & (main) route groups, globals.css, icon.svg
│   ├── components/          # layout/, posts/, chat/, groups/, notifications/, profile/, ui/
│   ├── lib/                 # axios client, query-client, zod validations, utils
│   ├── store/               # 9 Zustand stores (auth, posts, chat, groups, notifications, theme...)
│   └── README.md            # Detailed Frontend & Design System documentation
├── database/                # PostgreSQL 15 Docker image & database documentation
│   ├── Dockerfile
│   └── README.md            # Schema map, indexes, migrations, backup & reset guide
└── docker-compose.yml       # Full 5-service local stack
```

---

## Documentation by Workspace

- **[Backend Documentation](./backend/README.md)** — Modules, REST API endpoints, Socket.IO namespaces/events, BullMQ queues, rate limits, env vars, and test commands.
- **[Frontend Documentation](./frontend/README.md)** — App Router pages, Zustand stores, Editorial Monochrome + Crimson Spark design tokens, dark/light themes, responsive shell, and splash screen.
- **[Database Documentation](./database/README.md)** — PostgreSQL 15 container, extensions (`uuid-ossp`, `pg_trgm`), full 28-table domain catalog, indexes, migrations, seeding, and maintenance commands.

---

## Testing & Verification

Run inside the Docker containers (dependencies are installed in container volumes):

```bash
# Backend build, unit tests, and E2E tests
docker compose exec backend npm run build
docker compose exec backend npm test
docker compose exec backend npm run test:e2e

# Frontend TypeScript check and production build
docker compose exec frontend npx tsc --noEmit
docker compose exec frontend npm run build
```

---

## Provisioned Schema & Roadmap

The PostgreSQL schema, seed script, and S3 storage service (`pgsty/silo`) already provision tables and infrastructure for upcoming feature modules:
- **Media Uploads**: S3 bucket provisioning and `media` table ready for presigned upload endpoints (`@aws-sdk/client-s3` + `sharp`).
- **Stories**: `stories` and `story_views` tables with scheduled BullMQ cleanup (`story.processor.ts`), ready for Story API routes & UI.
- **Reactions, Hashtags & Moderation**: `reactions`, `hashtags`, `post_hashtags`, `reports`, `muted_users`, and `notification_preferences` tables modeled and seeded (with mute & preference filtering already active in `notification.processor.ts`).

---

## License

This project is intended for educational and portfolio demonstration purposes.
