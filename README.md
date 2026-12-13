# Signal — Secure Messaging Platform

A fullstack web implementation of **Signal Messenger Desktop** built with **Next.js (TypeScript)**, **FastAPI (Python)**, **SQLite (SQLAlchemy Async)**, and **native WebSockets**. Replicates Signal's 3-pane layout, typography, message bubbles, read receipts, group admin workflows, dark mode, and privacy-focused UX.

---

## Tech Stack

| Layer | Choice | Why |
| :--- | :--- | :--- |
| **Frontend** | Next.js 16 (App Router, TypeScript) + Tailwind CSS v4 | Modular React components, strict type safety, CSS custom properties for Light/Dark/System themes |
| **Backend** | Python 3.12 + FastAPI + Uvicorn | Native `async/await`, built-in WebSockets, Pydantic v2 validation, automatic Swagger/OpenAPI docs |
| **Database** | SQLite + SQLAlchemy 2.0 (`aiosqlite`) | Relational schema with `PRAGMA foreign_keys=ON` and non-blocking async I/O |
| **Real-Time** | Native FastAPI WebSockets (`ConnectionManager`) | Bidirectional low-latency messaging, typing indicators, delivery/read receipts, reactions, deletions, and presence |
| **Auth** | Database-backed opaque session tokens (`sessions` table) | Instant server-side revocation on logout and uniform authentication across REST and WebSocket handshakes |

---

## UI / UX & Visual Design

### 1. Three-Pane Desktop Layout
```text
┌──────┬──────────────────────┬──────────────────────────────────────────┬─────────────────────┐
│ Rail │ Chats Sidebar (310px)│ Chat Workspace (flex-1)                  │ Optional Drawer     │
│ 60px │                      │                                          │ (320px)             │
│      │ [Chats]     [✏️] [...]│ [Avatar] Name / Online Status  [⏱][🔍][…]│ Group Details       │
│  ≡   │ [🔍 Search (Ctrl+K) ]│──────────────────────────────────────────│ - Group Avatar      │
│ [💬] │                      │       ┌──────────────────────────┐       │ - Admin Rename      │
│  📞  │ • Maya Lin        1m │       │      [Avatar / Icon]     │       │ - + Add Members     │
│  ✦   │ • Core Eng.       4m │       │   Name ›                 │       │ - Promote / Remove  │
│      │ • Note to Self   15m │       │   Safety number badge    │       │ - Leave Group       │
│      │ • Design & Prod  22m │       └──────────────────────────┘       │                     │
│      │                      │ ────────── 2 Unread Messages ─────────── │                     │
│ [👤] │                      │ [Incoming #E9E9EB]   [Outgoing #2C6BED]  │                     │
│      │                      │──────────────────────────────────────────│                     │
│      │                      │ [😊]  Message                     [🎤][+]│                     │
└──────┴──────────────────────┴──────────────────────────────────────────┴─────────────────────┘
```
- **Mobile (`< 768px`)**: Automatically switches to a 1-pane flow (Chats list → tap a conversation → full-screen Chat Pane with a back arrow).

### 2. Color System (`frontend/src/app/globals.css`)
| Token | Light Mode | Dark Mode | Usage |
| :--- | :--- | :--- | :--- |
| `--signal-blue` | `#2C6BED` | `#3A76F0` | Outgoing bubbles, primary CTAs, unread count badges, verified ticks |
| `--bg-rail` | `#ECECEF` | `#161719` | Far-left vertical navigation rail |
| `--bg-sidebar` | `#F6F6F7` | `#1B1C1F` | Chats list, Settings sidebar, Group Details drawer |
| `--bg-chat` | `#FFFFFF` | `#121315` | Main chat canvas and modals |
| `--bubble-incoming` | `#E9E9EB` | `#2B2C30` | Incoming message bubbles and typing indicator pill |
| `--border-hairline` | `#E4E4E7` | `#2C2D32` | Subtle 1px pane dividers and card borders |

### 3. Signal UX Patterns Implemented
- **Message Bubbles & Media**: Outgoing blue pills (`#2C6BED`), incoming gray pills (`#E9E9EB`), large bubble-less rendering for pure emoji messages (`😄🔥`, `🙌`), inline timestamps, and quoted reply blocks.
- **Delivery & Read Ticks**: Optimistic clock (`sending`) → single check (`sent`) → double check (`delivered`) → filled circle check (`read`).
- **Unread Divider**: Centered `"X Unread Messages"` horizontal hairline positioned above the first unread message when opening an unread thread.
- **Message Deletion Tombstones**:
  - **Delete for everyone** (sender only) replaces content with `"You deleted this message"` / `"This message was deleted"` across all participants in real time.
  - **Delete for me** (works on *any* message, including others' messages) hides the message strictly for your account via `message_deletions`.
- **Privacy & Verification**: Deterministic 60-digit Safety Number verification modal (`Mark as verified`) and functional toggles for Read Receipts, Typing Indicators, and Notification Previews.

---

## System Architecture

```text
┌──────────────────────────────┐        HTTP REST (/api/*)        ┌──────────────────────────────┐
│   Next.js (TypeScript)       │ ───────────────────────────────▶ │   FastAPI + Uvicorn          │
│   - AuthContext & Settings   │                                  │   - auth, contacts, uploads  │
│   - SignalShell & ChatPane   │ ◀─────── WebSocket (/ws) ─────── │   - conversations, messages  │
│   - Optimistic UI & Toasts   │     (messages, typing, read,     │   - ConnectionManager (WS)   │
└──────────────────────────────┘    reactions, deletes, presence) └──────────────┬───────────────┘
                                                                                 │ SQLAlchemy Async
                                                                                 ▼
                                                                  ┌──────────────────────────────┐
                                                                  │   SQLite (signal.db)         │
                                                                  │   + local /uploads storage   │
                                                                  └──────────────────────────────┘
```

### Real-Time & Optimistic Flow
1. **Multi-tab WebSocket Registry (`ws_manager.py`)**: Maps `user_id → set[WebSocket]` so users receive live updates across multiple tabs and only transition to offline (`is_online = False`) when their last socket closes.
2. **Optimistic Send + Reconciliation**: Outgoing messages render immediately with a temporary `client_temp_id` (`status: "sending"`) and reconcile seamlessly with the persisted SQLite record when `message.new` arrives over WebSockets.

---

## Database Schema (`backend/app/models.py`)

Foreign keys and cascading deletes are enforced on every SQLite connection (`PRAGMA foreign_keys=ON` in `database.py`).

```text
users ──< sessions
  │
  ├──< contacts (owner_id, contact_user_id, nickname)
  │
  ├──< conversation_members (role: admin|member, last_read_message_id) >── conversations
  │                                                                          │
  └──< messages (type: text|system|attachment|deleted, reply_to_id,          │
         │       status: sent|delivered|read, expires_at) >──────────────────┘
         │
         ├──< message_reactions (emoji, UNIQUE(message_id, user_id))
         └──< message_deletions (per-user 'Delete for me', UNIQUE(message_id, user_id))
```

### Seeded Demo Data (`backend/app/seed.py`)
On startup (when `users` is empty), the backend seeds:
- **8 user profiles** with custom illustrated SVG avatars (`Alex Mercer`, `Maya Lin`, `Liam O'Connor`, `Priya Nair`, `Elena Rostova`, `Noah Kim`, `Sofia Alvarez`, `Marcus Vance`).
- **14 contacts** and **10 conversations** (1:1 chats, `Note to Self`, and **3 groups with custom SVG profile pictures**: `Core Engineering`, `Design & Product`, `Weekend Hike`).
- **33 messages** (spanning Today, Yesterday, and earlier days, including quoted replies, emoji-only messages, and unread states) + **4 emoji reactions**.

---

## Core & Bonus Features

- **Authentication & Onboarding**: Phone number or `@username` sign-in with mock OTP (`123456`), profile/avatar setup, 1-click Quick Demo Accounts, `localStorage` + SQLite `sessions` persistence, and server-side logout revocation.
- **Contacts & Conversation List**: Sorted by recent activity, instant search (`Ctrl+K` / `Cmd+K`), unread filter, unread badges, online/last-seen presence, add/remove contacts, and user directory search.
- **1-on-1 & Group Messaging**: Real-time WebSocket delivery, typing indicators, read receipts, group creation, Group Details drawer, admin-only controls (rename, add/remove members, promote/demote admins), and leave group (auto-promotes next member if last admin leaves).
- **Bonus Features**: Emoji reactions, quoted reply-to messages, image & file attachments (`≤ 10 MB`), functional disappearing message timers (`10s`–`24h`), Delete for me / Delete for everyone, Light/Dark/System themes, in-app toast notifications, mobile responsive view, and `"Coming Soon"` placeholders (Calls, Stories, Linked Devices, Backups).

---

## API & WebSocket Overview

### REST Endpoints
- **Auth**: `POST /api/auth/request-otp`, `POST /api/auth/verify-otp`, `GET /api/auth/demo-users`, `POST /api/auth/demo-login`, `GET /api/auth/me`, `PUT /api/auth/profile`, `POST /api/auth/logout`
- **Contacts & Search**: `GET /api/contacts`, `POST /api/contacts`, `DELETE /api/contacts/{id}`, `GET /api/users/search?q=`
- **Conversations & Groups**: `GET /api/conversations`, `POST /api/conversations/direct`, `POST /api/conversations/group`, `GET /api/conversations/{id}/details`, `PATCH /api/conversations/{id}`, `POST /api/conversations/{id}/members`, `PATCH /api/conversations/{id}/members/{user_id}`, `DELETE /api/conversations/{id}/members/{user_id}`, `DELETE /api/conversations/{id}`, `PATCH /api/conversations/{id}/disappearing`
- **Messages, Reactions & Uploads**: `GET /api/conversations/{id}/messages`, `POST /api/conversations/{id}/messages`, `POST /api/conversations/{id}/read`, `POST /api/messages/{id}/reactions`, `DELETE /api/messages/{id}?scope=me|everyone`, `POST /api/uploads`

### WebSocket Events (`/ws?token=<session_token>`)
- **Client → Server**: `message.send`, `typing.start`, `typing.stop`, `message.read`
- **Server → Client**: `message.new`, `message.delivered`, `message.read`, `message.reaction`, `message.deleted`, `typing.start`, `typing.stop`, `presence.update`, `group.updated`, `conversation.deleted`, `conversation.disappearing`

---

## Local Setup

### 1. Backend (`backend/`)
```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\pip.exe install -r requirements.txt
.\.venv\Scripts\python.exe -m uvicorn app.main:app --reload --host 127.0.0.1 --port 8001
```
Swagger API docs: `http://127.0.0.1:8001/docs`

### 2. Frontend (`frontend/`)
```powershell
cd frontend
npm install
# Set NEXT_PUBLIC_API_URL=http://127.0.0.1:8001 in frontend/.env.local
npm run dev -- --port 3001
```
Open `http://localhost:3001` in two browser windows (normal + incognito) to test live messaging across accounts.

---

## Deployment (Render + Vercel)

- **Backend (Render)**: Root Directory `backend`, Build Command `pip install -r requirements.txt`, Start Command `uvicorn app.main:app --host 0.0.0.0 --port $PORT`, `PYTHON_VERSION=3.12.5` (pinned via `backend/.python-version`).
- **Frontend (Vercel)**: Root Directory `frontend`, Environment Variable `NEXT_PUBLIC_API_URL=https://<your-render-service>.onrender.com`.
- **Assumptions**: Mock OTP is fixed at `123456`; Signal cryptographic key exchange is simulated via the Safety Number verification modal; Render Free tier spins down after inactivity and re-seeds SQLite cleanly on boot.
