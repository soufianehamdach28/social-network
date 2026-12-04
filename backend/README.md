# Sayplaza Backend API

NestJS `11` REST API, Socket.IO real-time server, and BullMQ background worker service powering **Sayplaza**. Backed by **PostgreSQL 15** (via Prisma `6.19`) and **Redis 7**.

---

## Architecture & Modules

The backend is organized into **11 domain feature modules** plus **3 shared infrastructure modules**:

| Module | Path | Responsibility |
| :--- | :--- | :--- |
| **Auth** | `src/modules/auth` | Registration, login, logout, session-backed JWT strategy (`PassportJwt`) |
| **Users** | `src/modules/users` | Profiles (`me` vs public projections), profile updates, soft-delete, followers/following, saved posts |
| **Posts** | `src/modules/posts` | Post CRUD with privacy enforcement, likes, comments, bookmarks/saves |
| **Feed** | `src/modules/feed` | Cursor-paginated chronological following feed & public discovery feed |
| **Follows** | `src/modules/follows` | Follow/unfollow (auto-creates follow request for private accounts), relationship status |
| **Follow Requests** | `src/modules/follow-requests` | Incoming/outgoing pending requests, accept, decline, cancel |
| **Blocked Users** | `src/modules/blocked-users` | Bidirectional block/unblock management & block list |
| **Groups** | `src/modules/groups` | Communities CRUD, membership join/leave, group posts, community events & RSVPs |
| **Chat** | `src/modules/chat` | Direct & group conversations, messages, REST + Socket.IO `/chat` gateway |
| **Notifications** | `src/modules/notifications` | Notification list, unread count, mark read/read-all, Socket.IO `/notifications` gateway |
| **Search** | `src/modules/search` | Unified trigram search (`users`, `posts`, `groups`) respecting privacy & blocks |
| **Cache** | `src/modules/cache` | Redis cache wrapper (`ioredis`) for feeds, profiles, and lookups |
| **Jobs** | `src/modules/jobs` | BullMQ queues & workers (`notifications`, `feed-updates`, `story-cleanup`, `media-process`) |
| **Prisma** | `src/prisma.module.ts` | Global `PrismaService` database client |

---

## Request Pipeline & Security

Configured globally in `src/main.ts` and `src/app.module.ts`:

- **Session-Backed JWT Auth**: Every protected REST route (`JwtAuthGuard`) and WebSocket connection verifies both the JWT signature and an active, non-expired row in `sessions` as well as `users.deleted_at === null`. Logging out revokes the active session immediately.
- **Global Rate Limiting (`ThrottlerGuard` via `APP_GUARD`)**:
  - `short`: 10 requests / 1s
  - `medium`: 40 requests / 10s
  - `long`: 120 requests / 60s
  - Auth overrides on `long`: `POST /auth/register` (3 / 60s), `POST /auth/login` (5 / 60s).
- **Strict Validation**: Global `ValidationPipe` with `whitelist: true`, `forbidNonWhitelisted: true`, `transform: true`, plus `ParseUUIDPipe` on UUID route parameters.
- **Consistent Envelopes & Error Sanitization**:
  - `TransformInterceptor` wraps successful responses in `{ success: true, data, timestamp }`.
  - `PerformanceInterceptor` logs slow requests.
  - `GlobalExceptionFilter` maps Prisma (`PrismaClientKnownRequestError`, `PrismaClientInitializationError`) and HTTP exceptions without leaking internal stack traces or database details.
- **Object-Level Authorization**:
  - `ChatService` & `ChatGateway` enforce `assertParticipant` before reading, sending, joining, or marking messages read.
  - `PostsService` enforces `assertCanViewPost` (public, mutual-follow `friends`, owner-only `private`, block checks).
  - `UsersService` separates `selfSelect` (includes `email`) from `publicSelect` (never exposes `email`).
  - `GroupsService` enforces group membership on private groups and event RSVPs.

---

## REST API Reference

Base URL (local Docker): `http://localhost:8000`  
Protected routes require header: `Authorization: Bearer <token>`

### Health
| Method | Endpoint | Auth | Description |
| :--- | :--- | :---: | :--- |
| `GET` | `/` | Public | Service health check |

### Auth (`/auth`)
| Method | Endpoint | Auth | Description |
| :--- | :--- | :---: | :--- |
| `POST` | `/auth/register` | Public | Create user account + initial session & JWT (rate-limited: 3/min) |
| `POST` | `/auth/login` | Public | Authenticate credentials + create session & JWT (rate-limited: 5/min) |
| `POST` | `/auth/logout` | Bearer | Revoke current session token |

### Users & Blocking (`/users`)
| Method | Endpoint | Auth | Description |
| :--- | :--- | :---: | :--- |
| `GET` | `/users` | Bearer | List discoverable users (excludes blocked & deleted users) |
| `GET` | `/users/me` | Bearer | Current authenticated user profile (includes `email`) |
| `PATCH` | `/users/me` | Bearer | Update profile (`first_last_name`, `bio`, `avatar_url`, `cover_url`, `is_private`, etc.) |
| `DELETE` | `/users/me` | Bearer | Soft-delete current account and revoke active sessions |
| `GET` | `/users/me/saved` | Bearer | Paginated posts saved by current user |
| `GET` | `/users/me/blocked` | Bearer | List users blocked by current user |
| `GET` | `/users/:id` | Bearer | Public profile by user UUID |
| `GET` | `/users/:id/posts` | Bearer | Posts by user UUID (privacy-filtered) |
| `GET` | `/users/:id/followers` | Bearer | User's followers |
| `GET` | `/users/:id/following` | Bearer | Accounts the user follows |
| `POST` | `/users/:id/block` | Bearer | Block user (also removes follows & pending requests) |
| `DELETE` | `/users/:id/block` | Bearer | Unblock user |

### Social Graph (`/follows`, `/follow-requests`)
| Method | Endpoint | Auth | Description |
| :--- | :--- | :---: | :--- |
| `POST` | `/follows/:id` | Bearer | Follow user (or create follow request if target account is private) |
| `DELETE` | `/follows/:id` | Bearer | Unfollow user |
| `GET` | `/follows/status/:id` | Bearer | Check follow/request relationship with user |
| `GET` | `/follow-requests/incoming` | Bearer | List incoming pending follow requests |
| `GET` | `/follow-requests/outgoing` | Bearer | List outgoing pending follow requests |
| `PATCH` | `/follow-requests/:id/accept` | Bearer | Accept incoming follow request |
| `PATCH` | `/follow-requests/:id/decline` | Bearer | Decline incoming follow request |
| `DELETE` | `/follow-requests/:id` | Bearer | Cancel outgoing follow request |

### Feed & Posts (`/feed`, `/posts`)
| Method | Endpoint | Auth | Description |
| :--- | :--- | :---: | :--- |
| `GET` | `/feed` | Bearer | Cursor-paginated chronological feed from followed accounts |
| `GET` | `/feed/discover` | Bearer | Cursor-paginated public discovery feed |
| `POST` | `/posts` | Bearer | Create a post (`content`, `privacy`: `public` \| `friends` \| `private`) |
| `GET` | `/posts` | Bearer | List visible posts |
| `GET` | `/posts/saved/me` | Bearer | Current user's saved posts |
| `GET` | `/posts/:id` | Bearer | Get single post (privacy-checked) |
| `PATCH` | `/posts/:id` | Bearer | Edit own post |
| `DELETE` | `/posts/:id` | Bearer | Soft-delete own post |
| `POST` | `/posts/:id/like` | Bearer | Like post |
| `DELETE` | `/posts/:id/like` | Bearer | Unlike post |
| `GET` | `/posts/:id/comments` | Bearer | List comments on a post |
| `POST` | `/posts/:id/comments` | Bearer | Add comment to a post |
| `DELETE` | `/posts/comments/:commentId` | Bearer | Delete own comment (or comment on own post) |
| `POST` | `/posts/:id/save` | Bearer | Save/bookmark post |
| `DELETE` | `/posts/:id/save` | Bearer | Remove saved post |

### Communities & Events (`/groups`, `/group-posts`, `/events`)
| Method | Endpoint | Auth | Description |
| :--- | :--- | :---: | :--- |
| `POST` | `/groups` | Bearer | Create a community (`title`, `description`, `privacy`) |
| `GET` | `/groups` | Bearer | List communities |
| `GET` | `/groups/:id` | Bearer | Community details |
| `PATCH` | `/groups/:id` | Bearer | Update community (admin/owner) |
| `DELETE` | `/groups/:id` | Bearer | Delete community (owner) |
| `POST` | `/groups/:id/join` | Bearer | Join community |
| `DELETE` | `/groups/:id/leave` | Bearer | Leave community |
| `GET` | `/groups/:id/members` | Bearer | List community members |
| `GET` | `/groups/:id/posts` | Bearer | List community posts |
| `POST` | `/groups/:id/posts` | Bearer | Publish post to community |
| `DELETE` | `/group-posts/:id` | Bearer | Delete group post |
| `POST` | `/groups/:id/events` | Bearer | Create community event |
| `GET` | `/groups/:id/events` | Bearer | List community events |
| `GET` | `/events/:id` | Bearer | Get event details |
| `POST` | `/events/:id/respond` | Bearer | RSVP to event (`going`, `interested`, `not_going`) |

### Conversations & Messages (`/conversations`)
| Method | Endpoint | Auth | Description |
| :--- | :--- | :---: | :--- |
| `GET` | `/conversations` | Bearer | List user's conversations with participants & last message |
| `POST` | `/conversations` | Bearer | Create group conversation or return existing 1-on-1 DM |
| `GET` | `/conversations/:id/messages` | Bearer | Paginated messages in conversation |
| `POST` | `/conversations/:id/messages` | Bearer | Send message (persists to DB and broadcasts over `/chat` WebSocket) |

### Notifications & Search (`/notifications`, `/search`)
| Method | Endpoint | Auth | Description |
| :--- | :--- | :---: | :--- |
| `GET` | `/notifications` | Bearer | Paginated user notifications |
| `GET` | `/notifications/unread-count` | Bearer | Unread notification counter |
| `PATCH` | `/notifications/read-all` | Bearer | Mark all notifications as read |
| `PATCH` | `/notifications/:id/read` | Bearer | Mark single notification as read |
| `DELETE` | `/notifications/:id` | Bearer | Delete notification |
| `GET` | `/search` | Bearer | Unified search (`?q=...&type=all\|users\|posts\|groups`) |

---

## Real-Time WebSocket Gateways

Both Socket.IO namespaces authenticate clients using a Bearer JWT passed in `auth.token` (or `Authorization` header) and verify the active session in PostgreSQL on connect.

### `/chat` (`src/modules/chat/chat.gateway.ts`)
- **Client → Server**: `joinConversation`, `leaveConversation`, `sendMessage`, `typingStart`, `typingStop`, `messageSeen`
- **Server → Client**: `newMessage`, `userTyping`, `userStoppedTyping`, `messageRead`, `userOnline`, `userOffline`

### `/notifications` (`src/modules/notifications/notifications.gateway.ts`)
- Automatically joins each authenticated socket to room `user:<userId>`.
- **Server → Client**: `notification` (pushed from `NotificationProcessor` after checking `muted_users` and `notification_preferences`).

---

## BullMQ Queues (`src/modules/jobs`)

| Queue | Processor | Purpose |
| :--- | :--- | :--- |
| `notifications` | `NotificationProcessor` | Persists notifications, honors mutes & preferences, pushes via `/notifications` WS |
| `feed-updates` | `FeedProcessor` | Fan-out and cache invalidation when posts are created |
| `story-cleanup` | `StoryProcessor` | Cleans up expired stories past `expires_at` |
| `media-process` | *(registered)* | Provisioned queue for upcoming async media/thumbnail processing |

---

## Environment Variables

| Variable | Default (Docker) | Description |
| :--- | :--- | :--- |
| `NODE_ENV` | `development` | Runtime environment |
| `PORT` | `8000` | HTTP & Socket.IO listening port |
| `DB_URL` | `postgresql://postgres:password@database:5432/social_network` | PostgreSQL connection URL (Prisma `datasource`) |
| `REDIS_HOST` | `redis` | Redis hostname for cache & BullMQ |
| `REDIS_PORT` | `6379` | Redis port |
| `JWT_SECRET` | *(required — no hardcoded fallback)* | Secret key for signing/verifying JWTs |
| `JWT_EXPIRES_IN` | `7d` | Optional JWT lifetime |
| `CORS_ORIGIN` | `http://localhost:3000` | Allowed origin for HTTP CORS and WebSockets |
| `MINIO_ENDPOINT` | `minio` | S3-compatible storage host (`pgsty/silo`) |
| `MINIO_PORT` | `9000` | S3 API port |
| `MINIO_ACCESS_KEY` | `minioadmin` | S3 access key |
| `MINIO_SECRET_KEY` | `minioadmin` | S3 secret key |
| `MINIO_BUCKET` | `social-network` | Media bucket name |
| `MINIO_USE_SSL` | `false` | Use HTTPS for S3 requests |

---

## Development & Testing Commands

When running via Docker Compose (recommended, since `node_modules` live inside the container volume):

```bash
# Compile TypeScript / NestJS build
docker compose exec backend npm run build

# Run unit tests (Jest)
docker compose exec backend npm test

# Run E2E tests (Supertest against live app/DB)
docker compose exec backend npm run test:e2e

# Prisma client generation, migrations & seeding
docker compose exec backend npx prisma generate
docker compose exec backend npx prisma migrate deploy
docker compose exec backend npx prisma db seed

# Lint & format
docker compose exec backend npm run lint
docker compose exec backend npm run format
```

To run locally outside Docker (ensure PostgreSQL and Redis are reachable and `.env` is configured):

```bash
npm install
npx prisma generate
npm run start:dev
```
