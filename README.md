# Signal — Secure Messaging Platform

A fullstack web implementation of **Signal Messenger Desktop** built with **Next.js (TypeScript)**, **FastAPI (Python)**, **SQLite (SQLAlchemy Async)**, and **native WebSockets**. Designed to replicate Signal's 3-pane layout, typography, message bubbles, read receipts, group admin workflows, dark mode, and privacy-focused UX.

---

## Tech Stack

| Layer | Choice | Why |
| :--- | :--- | :--- |
| **Frontend** | Next.js 16 (App Router, TypeScript) + Tailwind CSS v4 | Component modularity, strict typing, fast styling with CSS custom properties for Light/Dark themes |
| **Backend** | Python 3.12 + FastAPI + Uvicorn | Native `async/await`, built-in WebSocket support, Pydantic v2 validation, automatic OpenAPI docs |
| **Database** | SQLite + SQLAlchemy 2.0 (`aiosqlite`) | Relational modeling with `PRAGMA foreign_keys=ON` and non-blocking async queries |
| **Real-Time** | Native FastAPI WebSockets (`ConnectionManager`) | Bidirectional low-latency messaging, typing indicators, delivery/read receipts, reactions, and presence |
| **Auth** | Database-backed opaque session tokens (`sessions` table) | Immediate server-side revocation on logout, works uniformly across REST and WebSocket handshakes |

---

## Implemented Features

### Core Features
- **Authentication & Onboarding**: Register/sign in via phone number or `@username` with mocked OTP (`123456`), set display name/about/avatar, 1-click **Quick Demo Accounts**, session persistence (`localStorage` + SQLite `sessions`), and logout revocation.
- **Contacts & Conversation List**: Conversations sorted by latest activity, live search (`Ctrl+K` / `Cmd+K`), unread-only filter, unread count badges, `"Note to Self"` verified badge, online/last-seen presence, and full contact management (add by phone/`@username`, optional nicknames, user directory search, remove contact).
- **Real-Time 1-on-1 Messaging**: Instant WebSocket delivery, optimistic sending state (`sending` → `sent` → `delivered` → `read` ticks), `"X Unread Messages"` divider, date dividers, standalone large emoji-only messages, typing indicators, and in-chat message search.
- **Group Messaging & Admin Controls**: Create groups with selected members, real-time group fan-out with sender attribution, Group Details drawer, admin-only controls (rename group, add/remove members, promote/demote admins), leave group (auto-promoting next member if last admin leaves), and persisted system notices.
- **Signal Desktop Experience**: 3-pane rail + sidebar + workspace layout, Settings screen (Profile editor, Light/Dark/System theme switcher, Notification toasts & preview modes, Privacy toggles for read receipts/typing indicators), and `"Coming Soon"` placeholders for Calls, Stories, Linked Devices, and Backups.

### Bonus Features Implemented
- **Emoji Reactions**: Hover reaction picker + clickable reaction pills persisted in `message_reactions` and broadcast over WebSockets.
- **Reply-To / Quoted Messages**: Quote any message with inline reply preview inside bubbles.
- **Image & File Attachments**: Upload files up to 10 MB (`POST /api/uploads`), inline image thumbnails, and downloadable file cards.
- **Disappearing Messages**: Per-conversation timer (`Off`, `10s`, `30s`, `5m`, `1h`, `24h`) with server-side `expires_at` enforcement and live client expiration.
- **Simulated E2EE Safety Numbers**: Deterministic 60-digit safety number modal (`Mark as verified`) per 1:1 chat.
- **Responsive Design & Shortcuts**: Mobile 1-pane back navigation, `Ctrl/Cmd+K` search shortcut, `Esc` modal/reply dismissal.

---

## Architecture Overview

```text
┌──────────────────────────────┐        HTTP REST (/api/*)        ┌──────────────────────────────┐
│   Next.js (TypeScript)       │ ───────────────────────────────▶ │   FastAPI + Uvicorn          │
│   - AuthContext & Settings   │                                  │   - auth, contacts, uploads  │
│   - SignalShell & ChatPane   │ ◀─────── WebSocket (/ws) ─────── │   - conversations, messages  │
│   - Optimistic UI & Toasts   │     (messages, typing, read,     │   - ConnectionManager (WS)   │
└──────────────────────────────┘      reactions, presence, groups) └──────────────┬───────────────┘
                                                                                 │ SQLAlchemy Async
                                                                                 ▼
                                                                  ┌──────────────────────────────┐
                                                                  │   SQLite (signal.db)         │
                                                                  │   + local /uploads storage   │
                                                                  └──────────────────────────────┘
```

---

## Database Schema (`backend/app/models.py`)

- **`users`**: `id`, `phone_number` (unique), `username` (unique, nullable), `display_name`, `about`, `avatar_url`, `avatar_color`, `is_online`, `last_seen_at`, `created_at`
- **`sessions`**: `id`, `token` (unique, indexed), `user_id` (FK → `users.id`), `expires_at`, `created_at`
- **`contacts`**: `id`, `owner_id` (FK → `users.id`), `contact_user_id` (FK → `users.id`), `nickname`, `created_at` (`UNIQUE(owner_id, contact_user_id)`)
- **`conversations`**: `id`, `type` (`direct` | `group` | `note_to_self`), `name`, `avatar_url`, `disappearing_ttl`, `created_by`, `created_at`, `updated_at`
- **`conversation_members`**: `id`, `conversation_id` (FK), `user_id` (FK), `role` (`admin` | `member`), `last_read_message_id`, `joined_at` (`UNIQUE(conversation_id, user_id)`)
- **`messages`**: `id`, `conversation_id` (FK), `sender_id` (FK), `type` (`text` | `system` | `attachment`), `body`, `reply_to_id` (self-FK), `attachment_url`, `status` (`sent` | `delivered` | `read`), `expires_at`, `created_at`
- **`message_reactions`**: `id`, `message_id` (FK), `user_id` (FK), `emoji`, `created_at` (`UNIQUE(message_id, user_id)`)

On startup, `seed_database()` seeds 8 fictional users, 11 contacts, 9 conversations (1:1s, groups, and `Note to Self`), 24 messages, and sample reactions if `users` is empty.

---

## API & WebSocket Overview

### REST Endpoints
- **Auth**: `POST /api/auth/request-otp`, `POST /api/auth/verify-otp`, `GET /api/auth/demo-users`, `POST /api/auth/demo-login`, `GET /api/auth/me`, `PUT /api/auth/profile`, `POST /api/auth/logout`
- **Contacts & Users**: `GET /api/contacts`, `POST /api/contacts`, `DELETE /api/contacts/{id}`, `GET /api/users/search?q=`
- **Conversations & Groups**: `GET /api/conversations`, `POST /api/conversations/direct`, `POST /api/conversations/group`, `GET /api/conversations/{id}/details`, `PATCH /api/conversations/{id}`, `POST /api/conversations/{id}/members`, `PATCH /api/conversations/{id}/members/{user_id}`, `DELETE /api/conversations/{id}/members/{user_id}`, `PATCH /api/conversations/{id}/disappearing`
- **Messages, Reactions & Uploads**: `GET /api/conversations/{id}/messages`, `POST /api/conversations/{id}/messages`, `POST /api/conversations/{id}/read`, `POST /api/messages/{id}/reactions`, `POST /api/uploads`

### WebSocket Events (`/ws?token=<session_token>`)
- **Client → Server**: `message.send`, `typing.start`, `typing.stop`, `message.read`
- **Server → Client**: `message.new`, `message.delivered`, `message.read`, `message.reaction`, `typing.start`, `typing.stop`, `presence.update`, `group.updated`, `conversation.disappearing`

---

## Local Setup

### 1. Backend (`backend/`)
```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\pip.exe install -r requirements.txt
.\.venv\Scripts\python.exe -m uvicorn app.main:app --reload --host 127.0.0.1 --port 8001
```
API docs will be available at `http://127.0.0.1:8001/docs`.

### 2. Frontend (`frontend/`)
```powershell
cd frontend
npm install
# Configure NEXT_PUBLIC_API_URL=http://127.0.0.1:8001 in frontend/.env.local
npm run dev -- --port 3001
```
Open `http://localhost:3001` in two browser windows (normal + incognito) to test real-time messaging across accounts.

---

## Assumptions & Deployment Notes
- **Mocked OTP & E2EE**: Verification uses fixed OTP `123456`; Signal cryptographic handshakes are simulated via the Safety Number verification modal.
- **Deployment**:
  - Deploy `backend/` on **Render / Railway** (`uvicorn app.main:app --host 0.0.0.0 --port $PORT`) with `CORS_ORIGINS` set to your Vercel frontend URL.
  - Deploy `frontend/` on **Vercel** (root directory `frontend/`) with `NEXT_PUBLIC_API_URL` pointing to your deployed FastAPI URL (`https://...` automatically maps to `wss://...`).
