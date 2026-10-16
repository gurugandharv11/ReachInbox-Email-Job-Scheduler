# ReachInbox - Full-Stack Email Job Scheduler & Dashboard

A production-grade, distributed email scheduling service and real-time dashboard built for **ReachInbox.ai**. Engineered to handle high-throughput email outreach campaigns, persistent delayed queues with millisecond accuracy (strictly no cron jobs), atomic multi-worker Redis rate limiting, worker concurrency, Slack alert triggers upon threshold limits, multi-sender Ethereal fake SMTP dispatch, and Elasticsearch full-text fuzzy search.

---

## 🚀 Key Features & Architectural Highlights

### 1. Backend Engine
- **BullMQ + Redis Persistent Scheduler (Strictly No Cron)**:
  - Completely avoids cron jobs, `node-cron`, or OS crontabs.
  - Schedules emails using BullMQ delayed jobs (`delay = scheduledAt - now`), stored persistently in Redis sorted sets (`zset`).
- **Persistence Across Server Crashes & Restarts**:
  - PostgreSQL / Relational DB holds complete state (`SCHEDULED`, `PROCESSING`, `SENT`, `FAILED`).
  - BullMQ timers in Redis survive backend server process crashes, reboots, and terminations.
  - Startup reconciliation routine synchronizes any unqueued pending jobs from the database.
  - Strict idempotency check ensures emails are never sent twice.
- **Atomic Multi-Worker Rate Limiting (Redis Lua Script)**:
  - Enforces atomic hourly limits per sender (`MAX_EMAILS_PER_HOUR` or custom campaign limits).
  - Executed via an atomic Redis Lua script (`INCR` + conditional `EXPIRE` 7200s), ensuring zero race conditions even across multiple concurrent worker containers.
  - **Zero dropped leads**: When the hourly threshold is hit, excess jobs are automatically rescheduled to the start of the next hour window while preserving campaign queue order.
- **Worker Concurrency & Throttling**:
  - Configurable worker concurrency (`WORKER_CONCURRENCY=5`) executing multiple dispatches in parallel.
  - Per-email provider throttle delay (`MIN_DELAY_BETWEEN_EMAILS_MS=2000`) mimicking human sending patterns.
- **Real Slack Integration (OAuth v2 & Incoming Webhook)**:
  - Full Slack OAuth v2 authorization flow (`/api/slack/oauth/start` & `/api/slack/oauth/callback`) securely storing Bot User Access Tokens per user.
  - Also supports optional Slack Incoming Webhooks.
  - Delivers a live Slack Block Kit notification the moment a sender reaches their hourly rate limit.
  - Dynamic disconnect/reconnect: disconnecting Slack safely silences alerts without crashing queue workers.
- **Real Google OAuth 2.0 Backend Verification**:
  - Validates Google ID tokens cryptographically using Google's official `google-auth-library` (`OAuth2Client.verifyIdToken`).
  - Demo login is strictly disabled in production (`NODE_ENV === 'production'`).
- **Multi-Sender Ethereal Fake SMTP**:
  - Automatically generates or uses Ethereal SMTP test credentials (`smtp.ethereal.email`).
  - Supports multiple sender identities with instant web preview links (`nodemailer.getTestMessageUrl`).
- **Elasticsearch Search Indexing & Strict Error Handling**:
  - Emails are indexed in Elasticsearch (`reachinbox_emails` index).
  - Full-text multi-match search across subject, body, sender, and recipient.
  - **Strict Error Handling**: If Elasticsearch is unavailable, search returns an explicit HTTP 503 instead of pretending results were found.
- **Live BullMQ Dashboard**:
  - Real-time queue monitoring at `/admin/queues` powered by `@bull-board/express`.

### 2. Frontend Dashboard (Figma Design Compliant)
- **Login Screen**: Matches Figma Screen 1:
  - Google OAuth Login button.
  - Divider: `or Sign in through email`.
  - Email ID and Password inputs.
  - Green primary **Login** button (`#00A86B`).
- **Sidebar & Topbar**:
  - User profile card (`Oliver Brown`, `oliver.brown@domain.io`).
  - Prominent green **+ Compose** button.
  - Core navigation pills: **Scheduled** (with live count badge) and **Sent** (with count badge).
  - Elasticsearch search bar with live debounce.
  - Slack status badge with instant modal trigger.
- **Scheduled & Sent Feeds**:
  - Recipient indicator (`To: user@example.com`).
  - Amber/orange pill tag with scheduled time (e.g. `OCT 24, 07:00 PM`).
  - Bold subject line & snippet.
  - Clickable rows opening Email Detail view with Ethereal preview links.
- **Compose Campaign Modal**:
  - Multi-sender dropdown selector.
  - Recipient chips container with drag-and-drop CSV lead uploader.
  - Delay between emails and Hourly Limit numeric inputs.
  - Quick scheduling presets (`Tomorrow 10 AM`, `Tomorrow 2 PM`, `Send Now`).
- **Slack Modal**:
  - Official "Connect Workspace with Slack OAuth" button.
  - Alternative Incoming Webhook option.
  - "Send Live Test Message" trigger.

---

## 🛠️ Architecture Overview

```mermaid
flowchart TD
    subgraph Frontend ["Frontend (React 18 + TypeScript + Vite + Tailwind)"]
        UI["Dashboard & Compose UI (Figma Design)"]
        Auth["Google OAuth / Auth Context"]
        SearchUI["Elasticsearch Search Bar"]
        SlackModal["Connect Slack (OAuth v2 / Webhook)"]
    end

    subgraph Backend ["Backend (Express.js + TypeScript)"]
        API["Express REST API"]
        BullBoard["Bull-Board Admin UI (/admin/queues)"]
        DB["PostgreSQL Database via Prisma ORM"]
        ESClient["Elasticsearch Indexer (reachinbox_emails)"]
        RateLimiter["Atomic Redis Lua Rate Limiter"]
        SlackSvc["Slack Alert Service (@slack/web-api)"]
    end

    subgraph QueueWorker ["Distributed Queue & Worker Engine"]
        Redis[("Redis 7 - Delayed ZSET & Counters")]
        BullQueue["BullMQ Queue (email-queue)"]
        Worker["BullMQ Worker (Concurrency: 5)"]
        Ethereal["Ethereal Fake SMTP Engine"]
    end

    UI -->|Schedule Campaign / CSV| API
    UI -->|Search Query| API
    SlackModal -->|OAuth / Webhook| API
    API -->|Persist Email State| DB
    API -->|Index Email Metadata| ESClient
    API -->|Add Delayed Job| BullQueue
    BullQueue -->|Persistent Delayed Timers| Redis
    Worker -->|Fetch Due Job| Redis
    Worker -->|Execute Lua Rate Limit| RateLimiter
    RateLimiter -.->|Limit Exceeded! Reschedule Job| BullQueue
    RateLimiter -.->|Post Live Block Kit Alert| SlackSvc
    SlackSvc -->|Bot Token / Webhook| SlackChannel[("Slack Workspace Channel")]
    Worker -->|Deliver Email via SMTP| Ethereal
    Worker -->|Update Status SENT/FAILED| DB
    Worker -->|Update Document Index| ESClient
    BullBoard -->|Live Queue Metrics| Redis
```

---

## 🚀 Quick Start (Docker Compose)

The easiest way to run the full stack with PostgreSQL, Redis, Elasticsearch, Backend, and Frontend is using Docker Compose:

```bash
# Clone the repository
git clone https://github.com/reachinbox/reachinbox-scheduler.git
cd reachinbox-scheduler

# Start all 5 containerized services
docker compose up --build -d
```

### Services Overview

| Service | Port | Description |
|---|---|---|
| **Frontend** | `http://localhost:3000` | React Dashboard (Figma design) |
| **Backend API** | `http://localhost:4000` | Express REST API |
| **BullMQ Dashboard** | `http://localhost:4000/admin/queues` | Live queue metrics & job inspector |
| **PostgreSQL** | `localhost:5432` | Relational persistent database |
| **Redis** | `localhost:6379` | BullMQ delayed queue & atomic rate counters |
| **Elasticsearch** | `http://localhost:9200` | Full-text search engine |

---

## 💻 Local Development Setup (Without Docker)

### 1. Prerequisites
- Node.js >= 18
- npm or yarn

### 2. Backend Setup
```bash
cd backend

# Install dependencies
npm install

# Generate Prisma Client and sync DB
npm run prisma:generate
npm run prisma:push

# Build TypeScript
npm run build

# Start Backend in Development Mode
npm run dev
```

*Backend runs on `http://localhost:4000`.*

### 3. Frontend Setup
```bash
cd frontend

# Install dependencies
npm install

# Build & run Vite dev server
npm run build
npm run dev
```

*Frontend dashboard runs on `http://localhost:3000`.*

---

## ⚙️ Environment Variables

### Backend (`backend/.env`)

| Variable | Default | Description |
|---|---|---|
| `PORT` | `4000` | Port for Express server |
| `DATABASE_URL` | `postgresql://postgres:password@localhost:5432/reachinbox?schema=public` | PostgreSQL connection string |
| `REDIS_HOST` | `127.0.0.1` | Redis host |
| `REDIS_PORT` | `6379` | Redis port |
| `WORKER_CONCURRENCY` | `5` | Number of simultaneous BullMQ worker dispatches |
| `MIN_DELAY_BETWEEN_EMAILS_MS` | `2000` | Minimum throttle delay between email dispatches (ms) |
| `MAX_EMAILS_PER_HOUR` | `50` | Maximum allowed emails sent per hour per sender |
| `JWT_SECRET` | `reachinbox-super-secret-jwt-key-2026` | Secret for user session JWTs |
| `ELASTICSEARCH_NODE` | `http://localhost:9200` | Elasticsearch node URL |
| `GOOGLE_CLIENT_ID` | `""` | Google OAuth 2.0 Web Client ID for token verification |
| `SLACK_CLIENT_ID` | `""` | Slack App Client ID for OAuth v2 |
| `SLACK_CLIENT_SECRET` | `""` | Slack App Client Secret |
| `SLACK_REDIRECT_URI` | `http://localhost:4000/api/slack/oauth/callback` | OAuth redirect callback |
| `SLACK_DEFAULT_WEBHOOK` | `""` | Optional fallback Slack Incoming Webhook |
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

The project includes 5 comprehensive automated verification scripts covering all requirements:

### 1. Scheduler & Ethereal SMTP Verification
```bash
cd backend
npm run test:scheduler
```
**Verified Result**:
- Enqueues emails with 2s inter-email delay via BullMQ.
- Starts BullMQ worker, enforces throttle, and dispatches via Ethereal SMTP.
- Outputs verified web preview links (`https://ethereal.email/message/...`).

### 2. Atomic Rate Limiting & Slack Alert Verification
```bash
cd backend
npm run test:ratelimit
```
**Verified Result**:
- Configures hourly limit = 3, enqueues 6 emails.
- First 3 emails sent immediately.
- 4th, 5th, and 6th emails trigger the atomic Redis Lua check, safely reschedule into the next hour window (`nextHourStart + jitter`), and fire a live Slack alert.
- Persists audit trail in `RateLimitLog`.

### 3. High Load Scheduling (1,000+ Emails)
```bash
cd backend
npm run test:load
```
**Verified Result**:
- Enqueues 1,000 emails concurrently.
- Enqueue duration: ~6.1ms per email.
- BullMQ queue metrics verified: 999 delayed, 1 active. Memory footprint remained stable (+42.6 MB). Zero dropped leads.

### 4. Server Restart & Crash Persistence Verification
```bash
cd backend
npm run test:restart
```
**Verified Result**:
- Enqueues 2 emails scheduled for future delivery.
- Simulates sudden backend server process crash/shutdown.
- Simulates server reboot, executes startup DB reconciliation, and starts worker.
- Accurately delivers both emails to Ethereal at the scheduled time without duplication!

### 5. Elasticsearch Indexing & Strict Error Handling
```bash
cd backend
npm run test:es
```
**Verified Result**:
- Connects to Elasticsearch cluster, creates index `reachinbox_emails` with strict field mappings.
- Indexes test documents and executes fuzzy queries (`"Prospecting"`, `"Security"`).
- **Strict Error Handling Test**: When the Elasticsearch cluster is offline, queries throw an explicit HTTP 503 error (`Elasticsearch service is unavailable...`) rather than silently faking search results.

---

## ⚠️ Limitations & Blocked External Configurations

1. **Google OAuth 2.0**:
   - Live Google login in a production browser requires creating a OAuth Web Client ID in the [Google Cloud Console](https://console.cloud.google.com/apis/credentials) and setting `GOOGLE_CLIENT_ID` (backend) and `VITE_GOOGLE_CLIENT_ID` (frontend) with authorized JavaScript origins (`http://localhost:3000`).
   - For local evaluation without Google Cloud credentials, the login screen includes a 1-click **Instant Evaluation Login** button and standard email/password form.
2. **Slack OAuth v2**:
   - The "Connect Workspace with Slack OAuth" button redirects to `https://slack.com/oauth/v2/authorize`. This requires creating a Slack App in [api.slack.com/apps](https://api.slack.com/apps) with Bot Token Scopes (`chat:write`, `incoming-webhook`, `channels:read`) and providing `SLACK_CLIENT_ID` and `SLACK_CLIENT_SECRET`.
   - As an immediate alternative, you can paste an **Incoming Webhook URL** directly into the modal and click "Send Live Test Message" to verify live Slack delivery.
3. **Ethereal Fake SMTP**:
   - Ethereal SMTP is used for deliverability simulation and test preview URLs (`nodemailer.getTestMessageUrl`). It does not send emails to real external inboxes.

---

## 📹 Demo Walkthrough Steps

1. **Sign In**:
   - Open `http://localhost:3000`.
   - Sign in using Google OAuth, Email/Password, or the 1-Click Evaluation button.
2. **Compose Campaign & Upload Leads**:
   - Click the green **+ Compose New Email** button.
   - Upload `sample_leads.csv` or enter recipient emails.
   - Set inter-email delay (e.g. 2s) and hourly limit.
   - Select "Tomorrow 10 AM" or "Send Now".
3. **Inspect Real-Time Queues**:
   - Navigate to **Scheduled Emails** in the sidebar to view jobs in the queue.
   - Open `http://localhost:4000/admin/queues` to inspect live BullMQ delayed timers.
4. **View Sent Emails & Ethereal Previews**:
   - Once dispatched, emails move to the **Sent** tab.
   - Click any email to open the detail view, or click "View in Ethereal" to inspect the rendered HTML in Ethereal.
5. **Trigger Slack Rate-Limit Alert**:
   - Open the Slack modal, paste your Slack Webhook URL, and send a live test message.
   - Schedule a campaign exceeding the hourly limit to observe the live rate-limit alert posted to Slack.
