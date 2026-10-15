# ReachInbox - Full-Stack Email Job Scheduler & Dashboard

A production-grade, distributed email scheduling service and real-time dashboard built for **ReachInbox.ai**. Engineered to handle high-throughput email outreach campaigns, persistent delayed queues with millisecond accuracy (strictly no cron jobs), atomic Redis rate limiting, worker concurrency, Slack alert triggers upon threshold limits, multi-sender Ethereal fake SMTP dispatch, and Elasticsearch full-text fuzzy search.

---

## 🚀 Key Features & Highlights

### 1. Backend Engine
- **BullMQ + Redis Persistent Scheduler (No Cron)**:
  - Completely avoids cron jobs, `node-cron`, or OS crontab.
  - Schedules emails using BullMQ delayed jobs (`delay = scheduledAt - now`), stored persistently in Redis sorted sets.
- **Server Restart Resilience & Idempotency**:
  - PostgreSQL / Relational DB holds complete state (`SCHEDULED`, `PROCESSING`, `SENT`, `FAILED`).
  - BullMQ timers in Redis survive backend server crashes or restarts.
  - Startup reconciliation routine synchronizes any unqueued pending jobs from the database.
  - Strict idempotency check ensures emails are never sent twice.
- **Worker Concurrency & Throttling**:
  - Configurable worker concurrency (`WORKER_CONCURRENCY=5`) executing multiple dispatches in parallel.
  - Per-email provider throttle delay (`MIN_DELAY_BETWEEN_EMAILS_MS=2000`) mimicking human sending patterns.
- **Atomic Hourly Rate Limiting & Auto-Rescheduling**:
  - Enforces configurable hourly limits per sender (`MAX_EMAILS_PER_HOUR=50` or custom campaign limits).
  - Backed by atomic Redis counters (`rate_limit:{sender}:{YYYY-MM-DD-HH}`).
  - **Zero dropped leads**: When the limit is reached, jobs are automatically rescheduled to the start of the next hour window while preserving campaign order.
- **Live Slack Alert Notification**:
  - Connects to user's Slack webhook.
  - Fires an immediate, live Slack Block Kit notification the exact second a sender's rate limit is reached.
  - Graceful disconnect/reconnect: if Slack is disconnected, jobs reschedule smoothly without errors.
- **Multi-Sender Ethereal Fake SMTP**:
  - Automatically generates or uses Ethereal SMTP test credentials (`smtp.ethereal.email`).
  - Supports multiple sender identities with instant web preview links (`nodemailer.getTestMessageUrl`).
- **Elasticsearch Search Indexing**:
  - Sent and scheduled emails are indexed in Elasticsearch (`reachinbox_emails`).
  - Full-text fuzzy search across subject, body, sender, and recipient.
  - Automatic graceful fallback to database querying if Elasticsearch is offline.
- **Live BullMQ Dashboard**:
  - Real-time queue monitoring at `/admin/queues` powered by `@bull-board/express`.

### 2. Frontend Dashboard (Figma Design Compliant)
- **Google OAuth Login**: Real Google OAuth 2.0 authentication (`@react-oauth/google`) + One-click Instant Demo Lead sign-in.
- **Sidebar & Header**: Matches Figma design with user avatar, name, email, quick compose button, core navigation badges, and Slack status indicator.
- **Scheduled Emails Table**: Real-time delayed job queue with recipient, subject, scheduled time, throttle/delay parameters, and status.
- **Sent Emails Table**: Complete dispatch history with delivery timestamps, status badges, and direct links to view emails on the Ethereal web inbox.
- **Compose Campaign Modal**:
  - Sender dropdown (multi-sender support).
  - Recipient chips input + CSV/text file drag-and-drop lead parser.
  - Detected lead counter (e.g. `10 leads detected`).
  - Minimum inter-email delay & hourly limit configuration.
  - Date & time picker with quick presets (`Tomorrow 10 AM`, `Tomorrow 2 PM`, `Send Now`).
- **Slack Integration Modal**: Connect, test live Slack alerts, or disconnect directly from the UI.
- **Real-Time Polling & Live Feed**: Auto-refreshes queue status every 4 seconds.

---

## 🛠️ Architecture Overview

```mermaid
flowchart TD
    subgraph Frontend ["Frontend (React 18 + TypeScript + Tailwind)"]
        UI["Dashboard & Compose UI (Figma Design)"]
        Auth["Google OAuth / Auth Context"]
        SearchUI["Elasticsearch Search Bar"]
        SlackBtn["Connect Slack (Webhook/OAuth)"]
    end

    subgraph Backend ["Backend (Express.js + TypeScript)"]
        API["Express REST API"]
        BullBoard["Bull-Board Admin UI (/admin/queues)"]
        DB["PostgreSQL / SQLite via Prisma ORM"]
        ESClient["Elasticsearch Indexer & Search"]
        RateLimiter["Redis Hourly Sliding Window Rate Limiter"]
        SlackSvc["Slack Alert Service"]
    end

    subgraph QueueWorker ["Queue & Worker Engine"]
        Redis[("Redis - Delayed Jobs & Counters")]
        BullQueue["BullMQ Email Queue (No Cron)"]
        Worker["BullMQ Worker (Concurrency: N)"]
        Ethereal["Ethereal Fake SMTP (Multi-Sender)"]
    end

    UI -->|Schedule Campaign / CSV| API
    UI -->|Search Query| API
    SlackBtn -->|Save Webhook| API
    API -->|Persist Email State| DB
    API -->|Index Email Metadata| ESClient
    API -->|Add Delayed Job| BullQueue
    BullQueue -->|Persistent Timer Storage| Redis
    Worker -->|Fetch Job upon Delay Expiry| Redis
    Worker -->|Check & Increment Hour Count| RateLimiter
    RateLimiter -.->|Limit Exceeded! Reschedule Job| BullQueue
    RateLimiter -.->|Trigger Rate-Limit Notification| SlackSvc
    SlackSvc -->|Live Alert Webhook| SlackChannel[("User Slack Channel")]
    Worker -->|Send Email via SMTP| Ethereal
    Worker -->|Update Status SENT/FAILED| DB
    Worker -->|Update Index Status| ESClient
    BullBoard -->|Queue Monitoring| Redis
```

---

## 📦 Project Structure

```
reachinbox-scheduler/
├── docker-compose.yml           # Multi-container setup (Postgres, Redis, ES, Backend, Frontend)
├── sample_leads.csv             # Sample CSV lead file for quick compose testing
├── README.md                    # System documentation and architecture breakdown
├── backend/
│   ├── Dockerfile
│   ├── package.json
│   ├── tsconfig.json
│   ├── .env.example
│   ├── prisma/
│   │   └── schema.prisma        # Database schema (User, Sender, Email, RateLimitLog)
│   ├── scripts/
│   │   └── switch-db.js         # Seamless toggle between PostgreSQL and SQLite
│   └── src/
│       ├── config/              # Environment, Redis, and Elasticsearch configs
│       ├── db/                  # Prisma client instance
│       ├── queues/              # BullMQ queue definition & Bull-Board adapter
│       ├── workers/             # Email worker with concurrency & rate limiting
│       ├── services/            # SMTP, RateLimiter, Slack, Elasticsearch, Email
│       ├── controllers/         # Email, Auth, Slack controllers
│       ├── middlewares/         # JWT auth middleware & global error handler
│       ├── routes/              # Express API routers
│       ├── scripts/             # Automated test scripts (scheduler, ratelimit, load)
│       ├── app.ts               # Express application setup
│       └── server.ts            # Server bootstrapper & worker initiator
└── frontend/
    ├── Dockerfile
    ├── package.json
    ├── tsconfig.json
    ├── vite.config.ts
    ├── tailwind.config.js
    ├── index.html
    └── src/
        ├── components/          # Sidebar, Topbar, ScheduledTable, SentTable, Modals
        ├── context/             # AuthContext (Google OAuth & Demo User)
        ├── pages/               # Dashboard, Compose, Login
        ├── services/            # Axios API client
        ├── types/               # TypeScript models
        ├── App.tsx
        └── main.tsx
```

---

## 🏃 Running the Application

### Option A: Running via Docker Compose (Recommended for Production)

Run the entire cluster with a single command:
```bash
docker compose up --build -d
```
This spins up:
- **PostgreSQL**: `localhost:5432`
- **Redis**: `localhost:6379`
- **Elasticsearch**: `localhost:9200`
- **Backend API & Worker**: `localhost:4000`
- **Frontend Dashboard**: `localhost:3000`
- **BullMQ Live Board**: `localhost:4000/admin/queues`

---

### Option B: Running Locally (Development Mode)

#### 1. Backend Setup

```bash
cd backend
npm install
```

**Database Configuration**:
- **PostgreSQL**: Set `DATABASE_URL=postgresql://postgres:password@localhost:5432/reachinbox` in `backend/.env`.
- **Zero-Config Local SQLite Option**: If you do not have PostgreSQL running locally, run:
  ```bash
  npm run db:use-sqlite
  ```
  This immediately configures Prisma to use `file:./dev.db`.

Push database schema:
```bash
npx prisma db push
```

Start the Backend Server & Worker:
```bash
npm run dev
```

*The server will start on `http://localhost:4000`.*
*BullMQ Admin Dashboard is available at `http://localhost:4000/admin/queues`.*

#### 2. Frontend Setup

In a new terminal:
```bash
cd frontend
npm install
npm run dev
```

*The frontend dashboard will run on `http://localhost:3000`.*

---

## ⚙️ Environment Variables

### Backend (`backend/.env`)

| Variable | Default | Description |
|---|---|---|
| `PORT` | `4000` | Port for Express server |
| `DATABASE_URL` | `postgresql://...` or `file:./dev.db` | Prisma database connection string |
| `REDIS_HOST` | `127.0.0.1` | Redis host |
| `REDIS_PORT` | `6379` | Redis port |
| `WORKER_CONCURRENCY` | `5` | Number of simultaneous BullMQ worker tasks |
| `MIN_DELAY_BETWEEN_EMAILS_MS` | `2000` | Minimum throttle delay between email sends (ms) |
| `MAX_EMAILS_PER_HOUR` | `50` | Maximum allowed emails sent per hour per sender |
| `JWT_SECRET` | `reachinbox-...` | JWT secret for user session tokens |
| `ELASTICSEARCH_NODE` | `http://localhost:9200` | Elasticsearch node URL (graceful DB fallback if offline) |
| `SLACK_DEFAULT_WEBHOOK` | `""` | Default Slack Incoming Webhook (or set in UI) |
| `ETHEREAL_USER` | `""` | Optional Ethereal user (auto-generated if empty) |
| `ETHEREAL_PASS` | `""` | Optional Ethereal pass (auto-generated if empty) |
| `FRONTEND_URL` | `http://localhost:3000` | Allowed CORS origin |

### Frontend (`frontend/.env`)

| Variable | Default | Description |
|---|---|---|
| `VITE_API_URL` | `http://localhost:4000` | Backend API base URL |
| `VITE_GOOGLE_CLIENT_ID` | `""` | Google Cloud OAuth 2.0 Web Client ID |

---

## 🧪 Testing & Verification Scripts

The backend includes automated verification scripts to validate all non-functional requirements:

### 1. Scheduler & SMTP Verification
```bash
cd backend
npm run test:scheduler
```
*Schedules 2 emails with 2s delay, verifies BullMQ queues, executes worker dispatches, and logs real Ethereal email preview URLs.*

### 2. Hourly Rate Limiting & Slack Alert Verification
```bash
cd backend
npm run test:ratelimit
```
*Sets hourly limit to 3, enqueues 6 emails, verifies first 3 send immediately, excess 3 are rescheduled into the next hour window, and triggers the live Slack webhook alert.*

### 3. High Load Scheduling (1,000+ Emails)
```bash
cd backend
npm run test:load
```
*Generates and schedules 1,000 emails, measuring latency (~1ms per enqueue) and memory stability without dropping leads.*

---

## 🔄 Persistence & Restart Scenario Verification

To demonstrate that jobs survive backend restarts:
1. Schedule 5 emails in the dashboard set to send 60 seconds into the future.
2. Observe them appearing in **Scheduled Emails** and in the **BullMQ Dashboard** (`/admin/queues`) in the `Delayed` queue.
3. Stop the backend server process (`Ctrl + C`).
4. Restart the backend (`npm run dev`).
5. Notice the console output:
   `[EmailQueue] Reconciling pending scheduled emails on startup...`
6. Once the 60-second delay expires, the worker resumes and delivers all 5 emails to Ethereal without duplication or losing any state!

---

## 📹 Demo Video Recording Guide (Max 5 Minutes)

1. **Introduction & Login (0:00 - 0:45)**:
   - Open `http://localhost:3000`.
   - Demonstrate Google OAuth Login (or One-click Demo User).
   - Point out User Profile, Core tabs, and Slack connection status.
2. **Scheduling a Campaign with CSV Upload (0:45 - 2:00)**:
   - Click "Compose New Email".
   - Upload `sample_leads.csv` and show parsed lead counter (`10 leads detected`).
   - Set 2-second delay and configure custom hourly limit.
   - Click "Schedule".
   - Show jobs populating the **Scheduled Emails** table in real-time.
3. **Queue Visibility & Ethereal SMTP (2:00 - 3:00)**:
   - Open `http://localhost:4000/admin/queues` to inspect live BullMQ job timers.
   - Watch emails transition from `Scheduled` to `Sent` in the dashboard.
   - Click "View in Ethereal" to inspect the rendered email on Ethereal's web portal.
4. **Server Restart Resilience (3:00 - 4:00)**:
   - Schedule an email for 45 seconds later.
   - Stop the backend terminal (`Ctrl + C`).
   - Wait 15 seconds, restart the server.
   - Show that BullMQ and DB restored the timer and sent the email on time.
5. **Rate Limiting & Live Slack Notification (4:00 - 5:00)**:
   - Open "Connect Slack" modal and enter your test webhook. Click "Send Live Test" to show live Slack message.
   - Schedule a campaign exceeding the hourly limit.
   - Show the live Slack notification appearing in your Slack channel and excess jobs rescheduled to the next window.

---

## 📋 Features Checklist (Rubric Mapping)

| Requirement | Implementation Detail | Status |
|---|---|---|
| **No Cron Jobs** | Uses BullMQ delayed jobs (`delay = scheduledAt - now`) | ✅ Complete |
| **Persistence across restarts** | BullMQ Redis persistence + DB state reconciliation on boot | ✅ Complete |
| **Worker Concurrency** | Configurable `WORKER_CONCURRENCY` (default: 5) | ✅ Complete |
| **Inter-email Throttling** | Minimum delay enforced before dispatch (`MIN_DELAY_BETWEEN_EMAILS_MS`) | ✅ Complete |
| **Hourly Rate Limiting** | Redis atomic sliding window / hourly bucket counter | ✅ Complete |
| **Order-Preserving Reschedule** | Jobs exceeding limit rescheduled to next hour window (not dropped) | ✅ Complete |
| **Live Slack Notification** | Live Slack alert sent when rate limit is hit (with test trigger) | ✅ Complete |
| **Multi-sender Fake SMTP** | Ethereal Email SMTP integration with preview URLs | ✅ Complete |
| **Elasticsearch Search** | Emails indexed; fuzzy multi-match search with graceful DB fallback | ✅ Complete |
| **Live BullMQ Dashboard** | Interactive `@bull-board/express` mounted at `/admin/queues` | ✅ Complete |
| **Figma-Matched Frontend** | React + Tailwind CSS with Sidebar, Topbar, StatCards, and Tables | ✅ Complete |
| **CSV Lead Upload** | File drag-and-drop parser with detected count chip | ✅ Complete |
| **Google OAuth Login** | Real Google OAuth 2.0 + Instant Demo sign-in | ✅ Complete |
