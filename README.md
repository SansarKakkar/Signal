# Signal — Secure Messaging Platform

A fullstack web implementation of **Signal Messenger** built with **Next.js (TypeScript)**, **FastAPI (Python)**, **SQLite (SQLAlchemy Async)**, and **native WebSockets**. Replicates Signal's clean interface, message bubbles, delivery/read receipts, group admin workflows, dark mode, and privacy-focused UX.

---

## Tech Stack

| Layer | Technology | Rationale |
| :--- | :--- | :--- |
| **Frontend** | Next.js 16 (App Router, TypeScript) + Tailwind CSS v4 | Component modularity, strict typing, CSS variables for Light/Dark/System themes |
| **Backend** | Python 3.12 + FastAPI + Uvicorn | Native `async/await`, built-in WebSockets, Pydantic v2 validation, OpenAPI docs |
| **Database** | SQLite + SQLAlchemy 2.0 (`aiosqlite`) | Relational modeling with `PRAGMA foreign_keys=ON` and non-blocking async queries |
| **Real-Time** | Native FastAPI WebSockets (`ConnectionManager`) | Bidirectional low-latency messaging, typing indicators, receipts, reactions, deletions, and presence |
| **Auth** | Database-backed opaque session tokens (`sessions` table) | Immediate server-side revocation on logout and unified REST + WebSocket auth |

---

## High-Level Design (HLD)

### 1. System Architecture
```mermaid
flowchart LR
    Client["Next.js Client (TypeScript + React Context)"]
    REST["FastAPI REST Routers (auth, contacts, conversations, messages, uploads)"]
    WS["FastAPI WebSocket Gateway (/ws)"]
    Manager["In-Memory ConnectionManager (user_id -> Set of WebSockets)"]
    DB[("SQLite (signal.db) + Local /uploads")]

    Client -- "HTTPS JSON + Bearer Session Token" --> REST
    Client <-- "WSS Bidirectional JSON Events" --> WS
    REST --> DB
    REST -- "Broadcast Events" --> Manager
    WS <--> Manager
    WS --> DB
```

### 2. Core Design Decisions
- **Unified Conversation Model**: Direct 1-on-1 chats, Group chats, and `Note to Self` share a single `conversations` + `conversation_members` + `messages` schema. This keeps unread counting, real-time WebSocket fan-out, disappearing timers, and message history consistent across all thread types.
- **Multi-Tab WebSocket Presence (`ws_manager.py`)**: `ConnectionManager` tracks `dict[user_id, set[WebSocket]]`. A user only transitions to offline (`is_online = False`) when their *last* active socket closes, preventing false offline flaps when closing one browser tab.
- **Optimistic UI + Idempotent Reconciliation**: Outgoing messages render immediately with a temporary `client_temp_id` (`status: "sending"`), then swap cleanly with the persisted SQLite record when `message.new` returns over WebSockets.
- **Per-User vs. Global Message Deletion**:
  - *Delete for me* (`scope=me`) writes a `message_deletions` tombstone row for `current_user`, hiding any message (including incoming messages) strictly for that user.
  - *Delete for everyone* (`scope=everyone`, sender-only) mutates the message to `type="deleted"` (`"This message was deleted"`), clears replies/reactions/attachments, and broadcasts the tombstone to all members.
- **Stateful DB Sessions vs. JWT**: Random 32-byte URL-safe tokens (`secrets.token_urlsafe(32)`) stored in SQLite allow instant revocation on logout and clean expiry checks across both REST and WebSockets.
- **Scalability Path**: For horizontal multi-instance scaling, the in-memory `ConnectionManager` can be backed by Redis Pub/Sub and SQLite swapped for PostgreSQL with minimal SQLAlchemy changes.

### 3. Real-Time Message & Receipt Lifecycle
```mermaid
sequenceDiagram
    participant A as Sender Client
    participant S as FastAPI + WebSocket
    participant DB as SQLite
    participant B as Recipient Client

    A->>A: Render optimistic bubble (status: sending)
    A->>S: WS message.send (client_temp_id)
    S->>DB: Insert Message (status: delivered if B connected else sent)
    S-->>A: WS message.new (reconciles client_temp_id)
    S-->>B: WS message.new
    B->>S: WS message.read (send_receipt: true/false)
    S->>DB: Update last_read_message_id (+ status=read if send_receipt)
    S-->>A: WS message.read (updates ticks to filled double-check)
```

---

## Visual Design & UX

- **Color Palette (`frontend/src/app/globals.css`)**:
  - Signal Blue (`#2C6BED` light / `#3A76F0` dark) for outgoing bubbles, primary actions, unread badges, and verified checkmarks.
  - Neutral surfaces (`#ECECEF` / `#161719` rail, `#F6F6F7` / `#1B1C1F` sidebar, `#FFFFFF` / `#121315` chat canvas, `#E9E9EB` / `#2B2C30` incoming bubbles).
- **Interactive Workspace**:
  - **Resizable Chat Sidebar**: Drag the vertical splitter between the chat list and conversation area (`240px`–`480px`, double-click to reset to `310px`, persisted in `localStorage`).
  - **Responsive Mobile View**: Single-pane list-to-chat navigation with a back button on screens `< 768px`.
  - **Signal Message Polish**: Large bubble-less emojis (`😄🔥`), inline timestamps, `sending` → `sent` → `delivered` → `read` status ticks, `"X Unread Messages"` horizontal divider, deleted message tombstones, and a deterministic 60-digit Safety Number modal.

---

## Database Schema (`backend/app/models.py`)

Foreign keys and `ON DELETE CASCADE` are enforced on every SQLite connection via `PRAGMA foreign_keys=ON` in `database.py`.

```mermaid
erDiagram
    users ||--o{ sessions : owns
    users ||--o{ contacts : saves
    users ||--o{ conversation_members : joins
    conversations ||--o{ conversation_members : has
    conversations ||--o{ messages : contains
    users ||--o{ messages : sends
    messages ||--o{ message_reactions : has
    messages ||--o{ message_deletions : hidden_for
```

### Seeded Data (`backend/app/seed.py`)
On initial startup (`users` empty), SQLite seeds:
- **8 user profiles** with Signal monogram avatars (`Alex Mercer`, `Maya Lin`, `Liam O'Connor`, `Priya Nair`, `Elena Rostova`, `Noah Kim`, `Sofia Alvarez`, `Marcus Vance`).
- **14 contacts** and **10 conversations** (direct 1-on-1 chats, `Note to Self`, and **3 groups**: `Core Engineering`, `Design & Product`, `Weekend Hike`).
- **33 messages** (spanning Today, Yesterday, and earlier days, including quoted replies and unread threads) + **4 emoji reactions**.

---

## Core & Bonus Features

- **Authentication & Onboarding**: Phone number or `@username` onboarding with mock OTP (`123456`), profile/avatar setup, 1-click Quick Demo Accounts, persistent DB sessions, and logout revocation.
- **Contacts & Conversation List**: Sorted by latest activity, live search (`Ctrl+K` / `Cmd+K`), unread filter, unread badges, online/last-seen presence, add/remove contacts, and user search.
- **1-on-1 & Group Messaging**: Real-time WebSocket messaging, typing indicators, delivery/read receipts, group creation, Group Details drawer, admin-only controls (rename, add/remove members, promote/demote admins), and leave group.
- **Bonus Features**: Emoji reactions, quoted reply-to messages, image & file attachments (`≤ 10 MB`), functional disappearing message timers (`10s`–`24h`), Delete for me / Delete for everyone, Light/Dark/System themes, in-app toast notifications, resizable sidebar, mobile responsive layout, and `"Coming Soon"` placeholders (Calls, Stories, Linked Devices, Backups).

---

## API & WebSocket Reference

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
Swagger docs: `http://127.0.0.1:8001/docs`

### 2. Frontend (`frontend/`)
```powershell
cd frontend
npm install
# Set NEXT_PUBLIC_API_URL=http://127.0.0.1:8001 in frontend/.env.local
npm run dev -- --port 3001
```
Open `http://localhost:3001` in two browser windows (normal + incognito) to test real-time messaging across accounts.

---

## Deployment (Render + Vercel)

- **Backend (Render)**: Root Directory `backend`, Build Command `pip install -r requirements.txt`, Start Command `uvicorn app.main:app --host 0.0.0.0 --port $PORT`, `PYTHON_VERSION=3.12.5` (pinned via `backend/.python-version`).
- **Frontend (Vercel)**: Root Directory `frontend`, Environment Variable `NEXT_PUBLIC_API_URL=https://<your-render-service>.onrender.com`.
- **Assumptions**: Mock OTP is fixed at `123456`; Signal cryptographic handshakes are simulated via the Safety Number modal; Render Free tier sleeps after ~15 minutes of inactivity and re-seeds SQLite cleanly on boot.
