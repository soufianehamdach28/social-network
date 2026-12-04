# Sayplaza Database (PostgreSQL 15)

PostgreSQL `15` (`postgres:15-alpine`) container and schema guide for **Sayplaza**.

The schema is versioned and managed via **Prisma** in [`../backend/prisma/schema.prisma`](../backend/prisma/schema.prisma) and SQL migrations in [`../backend/prisma/migrations/`](../backend/prisma/migrations/) so there is a single source of truth for schema evolution.

---

## Container Configuration

Defined in `database/Dockerfile` and `docker-compose.yml`:

| Setting | Default Value |
| :--- | :--- |
| **Image** | `postgres:15-alpine` |
| **Container Name** | `social_network_db` |
| **Port** | `5432` |
| **Database** | `social_network` |
| **User** | `postgres` |
| **Password** | `password` |
| **Volume** | `postgres_data:/var/lib/postgresql/data` |
| **Connection URL (Docker)** | `postgresql://postgres:password@database:5432/social_network` |
| **Connection URL (Host)** | `postgresql://postgres:password@localhost:5432/social_network` |

---

## Enabled Extensions

Installed automatically by the initial migration (`backend/prisma/migrations/0_init/migration.sql`):

- **`uuid-ossp`** — UUID v4 generation (`uuid_generate_v4()`) for primary keys across all tables.
- **`pg_trgm`** — Trigram GIN indexes powering fast fuzzy/substring search on user names, post content, and community titles.

---

## Schema Overview (28 Tables)

### 1. Identity & Social Graph (6 tables)
| Table | Purpose |
| :--- | :--- |
| `users` | Accounts, profile fields (`first_last_name`, `bio`, `avatar_url`, `cover_url`), privacy flag, role, counters, soft-delete (`deleted_at`) |
| `sessions` | Active JWT session records used for server-side token validation and logout revocation |
| `follows` | Directed follower → following edges |
| `follow_requests` | Pending/accepted/declined follow requests for private accounts |
| `blocked_users` | Bidirectional user block list |
| `muted_users` | Per-user notification mute list *(enforced by BullMQ `NotificationProcessor`)* |

### 2. Posts & Engagement (5 tables)
| Table | Purpose |
| :--- | :--- |
| `posts` | User posts with `privacy` (`public`, `friends`, `private`), denormalized counters, and soft-delete |
| `comments` | Post comments (supports nested replies via `parent_id`) |
| `likes` | Post likes (`(user_id, post_id)` unique) |
| `reactions` | Typed emoji reactions *(provisioned & seeded)* |
| `saved_posts` | User post bookmarks |

### 3. Stories, Media & Hashtags (5 tables)
| Table | Purpose |
| :--- | :--- |
| `stories` | Ephemeral 24h stories with `expires_at` *(provisioned, seeded & cleaned up by `StoryProcessor`)* |
| `story_views` | Story view receipts *(provisioned & seeded)* |
| `media` | Uploaded media metadata linked to posts/stories/messages *(provisioned for S3/Silo)* |
| `hashtags` | Normalized tags with `usage_count` *(provisioned & seeded)* |
| `post_hashtags` | Many-to-many join between `posts` and `hashtags` *(provisioned & seeded)* |

### 4. Communities & Events (5 tables)
| Table | Purpose |
| :--- | :--- |
| `groups` | Communities with `privacy`, creator FK (`onDelete: SetNull`), and member counters |
| `group_members` | Community membership & roles (`owner`, `admin`, `member`) |
| `group_posts` | Posts scoped to a community |
| `events` | Community events with start/end timestamps & location |
| `event_responses` | Member RSVPs (`going`, `interested`, `not_going`) |

### 5. Messaging (3 tables)
| Table | Purpose |
| :--- | :--- |
| `conversations` | Direct (1-on-1) and group chat threads |
| `conversation_participants` | Conversation membership & read/joined metadata |
| `messages` | Chat messages with `is_read` status and timestamps |

### 6. Notifications, Moderation & Audit (4 tables)
| Table | Purpose |
| :--- | :--- |
| `notifications` | User notifications (`like`, `comment`, `follow`, `message`, etc.) with `is_read` flag |
| `notification_preferences` | Per-user toggles (`likes`, `comments`, `follows`, `messages`, `mentions`, etc.) *(enforced by `NotificationProcessor`)* |
| `reports` | Content/user moderation reports *(provisioned & seeded)* |
| `activities` | User activity log *(provisioned & seeded)* |

---

## Key Indexes

Defined in `0_init/migration.sql` for feed, chat, notification, and search performance:

- **Trigram Search (GIN)**: `idx_users_name_trgm`, `idx_posts_content_trgm`, `idx_groups_title_trgm`
- **Feeds & Social Graph**: `idx_posts_user_created`, `idx_posts_privacy_created`, `idx_follows_follower`, `idx_follows_following`
- **Chat & Notifications**: `idx_messages_conversation`, `idx_conv_participants`, `idx_notifications_user_read`
- **Auth & Background Jobs**: `idx_sessions_token`, `idx_sessions_user`, `idx_stories_expires`, `idx_stories_user`, `idx_hashtags_usage`, `idx_reactions_post`

---

## Migrations & Seeding

Run all Prisma commands through the `backend` container:

```bash
# Apply pending migrations
docker compose exec backend npx prisma migrate deploy

# Seed all 28 tables with demo accounts and realistic sample data
docker compose exec backend npx prisma db seed

# Inspect migration status
docker compose exec backend npx prisma migrate status

# Launch Prisma Studio (optional GUI on localhost:5555)
docker compose exec backend npx prisma studio
```

### Seeded Demo Accounts
Password for all seeded users: **`password123`** (hashed with `bcrypt`)
- `demo@social.dev` (`@demouser`) — Standard user
- `admin@social.dev` (`@adminuser`) — Admin
- `mod@social.dev` (`@moduser`) — Moderator

---

## Useful Operations

```bash
# Open an interactive psql shell
docker compose exec database psql -U postgres -d social_network

# Check row counts across all public tables
docker compose exec database psql -U postgres -d social_network -c \
  "SELECT schemaname, relname AS table, n_live_tup AS approx_rows FROM pg_stat_user_tables ORDER BY relname;"

# Backup database to a local SQL file
docker compose exec database pg_dump -U postgres social_network > backup.sql

# Restore from a SQL backup
cat backup.sql | docker compose exec -T database psql -U postgres -d social_network

# Full reset (wipes volume, re-applies migrations, re-seeds)
docker compose exec backend npx prisma migrate reset --force
```
