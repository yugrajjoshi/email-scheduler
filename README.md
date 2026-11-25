# ReachInbox Full-Stack Email Job Scheduler

A production-grade, distributed email scheduling service and dashboard built for high-throughput, persistent cold outreach with provider throttling, per-sender rate limiting, and live Slack alerting.

---

## Tech Stack

| Layer | Technology | Details |
| :--- | :--- | :--- |
| **Backend** | Node.js, Express.js, TypeScript | Clean modular architecture (config, routes, controllers, services, workers, utils) |
| **Task Queue** | **BullMQ** backed by **Redis** | **Strictly no cron jobs**; delayed queue with Redis persistence and retry backoff |
| **Database** | **PostgreSQL** with **Prisma ORM** | Schema models: `User`, `EmailJob`, `SlackConnection` |
| **Search Engine** | **Elasticsearch** (v8.13) | Multi-field fuzzy search across subject, recipient, body, and sender |
| **SMTP Delivery** | **Ethereal Email** + **Production SMTP** | Sandbox web preview links by default; optional real SMTP via `SMTP_HOST` |
| **Queue Monitoring**| **@bull-board/express** | Real-time queue metrics mounted at `/admin/queues` |
| **Integrations** | **Google OAuth** & **Slack OAuth** | Google authentication and live rate-limit breach alerts to Slack |
| **Frontend** | React (Vite), TypeScript, Tailwind CSS | ReachInbox cosmic dark UI, CSV lead parsing, subject filtering, live polling |

---

## Architecture Overview

```mermaid
flowchart TD
    User([User / Browser]) <-->|Google OAuth & REST APIs| Frontend[React + Tailwind Dashboard]
    Frontend <-->|Schedule / Status / Search| API[Express.js REST API :5000]
    
    API -->|1. Store Job| DB[(PostgreSQL :5433)]
    API -->|2. Enqueue Delayed Job| Redis[(Redis :6379)]
    API -->|3. Index Job| ES[(Elasticsearch :9200)]
    
    subgraph BullMQ Workers
        Worker[BullMQ Worker Instance\nConcurrency = 5]
    end
    
    Redis <-->|Pulls delayed jobs at scheduled time| Worker
    Worker -->|Check atomic hourly counter| Redis
    Worker -.->|If limit hit: Reschedule next hour| Redis
    Worker -.->|If limit hit: Send webhook alert| Slack([Slack Channel])
    Worker -->|If allowed: Send with delay| Mailer[Mailer: Ethereal / SMTP]
    Worker -->|Update status SENT / FAILED| DB
    Worker -->|Update index| ES
```

### 1. How Scheduling Works (Strictly No Cron)
* When a user schedules an email, the backend calculates the delay in milliseconds:  
  `delay = Math.max(0, scheduledTime - Date.now())`
* If multiple leads are uploaded, each job is staggered with provider throttling delay:  
  `jobDelay = baseDelay + (index * delayMs)`
* BullMQ places the job in a persistent Redis sorted set. At the exact millisecond, Redis fires the job directly to the active worker.

### 2. How Persistence on Restart is Handled (Idempotency)
* **Job State Persistence**: Both Redis and PostgreSQL store the job metadata.
* **Server Crash Recovery**: If the Node.js server or worker crashes, BullMQ leaves scheduled delayed jobs untouched in Redis. When the server restarts, workers seamlessly resume processing pending jobs without restarting from scratch.
* **Idempotency Guard**: Before sending any email, the worker queries PostgreSQL by unique job ID. If the job status is already `SENT`, it is immediately skipped, preventing duplicate sends.

### 3. Rate Limiting & Concurrency Architecture
* **Worker Concurrency**: Multi-worker concurrency is configurable via `WORKER_CONCURRENCY` in `.env` (default `5`).
* **Inter-Email Delay (Throttling)**: Configurable minimum delay (e.g., 2000ms) enforced between individual sends to mimic real-world provider throttling.
* **Per-Sender Hourly Limit**:
  * Tracked atomically using Redis keys structured by UTC hour window:  
    `ratelimit:{senderEmail}:{YYYYMMDDHH}`
  * When an email is ready to send, the worker executes an atomic `INCR` on the sender's window key with a 3600-second TTL.
* **Smart Rescheduling (No Dropped Jobs)**:
  * When a sender hits their hourly limit (e.g., 200 emails/hr), the job is **not dropped or marked as failed**.
  * The worker computes milliseconds remaining until the start of the next UTC hour:  
    `rescheduleDelay = nextHourTimestamp - Date.now()`
  * The job is re-added to BullMQ with `delay: rescheduleDelay`, its database status is updated to `DELAYED`, and a live alert is dispatched to Slack.

---

## Quickstart & Setup Guide

### 1. Clone & Environment Configuration

Copy environment templates in root, backend, and frontend:
```powershell
cp .env.example backend\.env
cp frontend\.env.example frontend\.env
```

Key environment variables in `backend/.env`:
```env
DATABASE_URL=postgresql://postgres:password@127.0.0.1:5433/reachinbox_scheduler?schema=public
DB_PORT=5433
REDIS_HOST=127.0.0.1
REDIS_PORT=6379
ELASTICSEARCH_NODE=http://127.0.0.1:9200
PORT=5000
WORKER_CONCURRENCY=5
MIN_EMAIL_DELAY_MS=2000
MAX_EMAILS_PER_HOUR=200
```

*(Optional) Production SMTP configuration in `backend/.env`:*
```env
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_USER=your-account@gmail.com
SMTP_PASS=your-16-char-app-password
```

### 2. Start Infrastructure (Docker)
Ensure Docker Desktop is running, then run:
```powershell
docker-compose up -d
```
Services started:
* **PostgreSQL**: `localhost:5433`
* **Redis**: `localhost:6379`
* **Elasticsearch**: `localhost:9200`

### 3. Start Backend
```powershell
cd backend
npm install
npx prisma db push
npm run dev
```
* **API Server**: `http://localhost:5000/api`
* **BullMQ Live Queue Monitor**: `http://localhost:5000/admin/queues`

### 4. Start Frontend
In a second terminal:
```powershell
cd frontend
npm install
npm run dev
```
* **Dashboard**: `http://localhost:5173`

---

## Feature Checklist

### Backend Requirements
* [x] **API Endpoints**: `/api/emails/schedule`, `/api/emails/scheduled`, `/api/emails/sent`, `/api/emails/search`
* [x] **BullMQ Delayed Scheduling**: Persistent job scheduling without cron.
* [x] **Relational Persistence**: PostgreSQL with Prisma ORM.
* [x] **Multiple Senders**: Supports arbitrary sender addresses.
* [x] **Elasticsearch Indexing**: Auto-indexes scheduled/sent emails with fuzzy search.
* [x] **Live BullMQ Board**: `@bull-board/express` dashboard for queue inspection.
* [x] **Worker Concurrency**: Configurable via `WORKER_CONCURRENCY`.
* [x] **Inter-Email Delay**: Provider throttling via `MIN_EMAIL_DELAY_MS`.
* [x] **Hourly Rate Limiting**: Per-sender Redis counters.
* [x] **Auto-Rescheduling**: Pushes rate-limited jobs to next hour window without dropping.
* [x] **Slack Notifications**: Live alert on hourly limit breach via OAuth or webhook.
* [x] **Restart Resilience**: Tested server crash & recovery with zero lost or duplicated jobs.
* [x] **Production SMTP Fallback**: Dual-mode mailer supporting Ethereal web sandbox and live SMTP.

### Frontend Requirements
* [x] **Authentication**: Google OAuth + Email/Password + Demo mode with unified user profiles.
* [x] **Header**: User avatar, email, logout, Slack connection badge, BullMQ link.
* [x] **Compose Campaign Modal**:
  * Sender, Subject, HTML Body.
  * Drag & drop CSV / TXT lead upload with auto-email count detection.
  * Start time selector, inter-email delay slider/input, hourly limit.
* [x] **Campaign / Subject Filter**: Dynamic dropdown isolating campaigns with lead counts.
* [x] **Scheduled Emails Table**: Real-time queue view with statuses (`SCHEDULED`, `PROCESSING`, `DELAYED`).
* [x] **Sent Emails Table**: Sent/Failed statuses with clickable Ethereal preview URLs.
* [x] **Full-Text Search Bar**: Debounced live search querying Elasticsearch.
* [x] **Real-Time Polling**: Auto-updates view as jobs complete in the background.

---

## Demo Video Recording Guide (< 5 Minutes)

When recording your demo walkthrough for submission, follow this sequence:

1. **Architecture Tour (0:00 - 0:45)**:
   * Briefly show `docker ps` (Postgres, Redis, Elasticsearch).
   * Show `http://localhost:5000/admin/queues` (Bull-Board live monitor).
2. **Scheduling New Campaign (0:45 - 2:00)**:
   * Open `http://localhost:5173`.
   * Click "Compose New Email".
   * Upload a `.csv` or paste 2-3 email addresses. Show detected lead count.
   * Set start time to a few seconds in future, delay to 2s, limit to 200/hr.
   * Click Schedule. Show jobs appearing in the **Scheduled Emails** table.
   * Demonstrate the **Campaign Filter Dropdown** grouping by subject.
3. **Execution & Ethereal SMTP (2:00 - 3:00)**:
   * Watch jobs transition from Scheduled to Sent.
   * Switch to the **Sent Emails** tab.
   * Click **"View Email"** to open the live Ethereal rendered email in your browser.
4. **Server Restart Demonstration (3:00 - 4:00)**:
   * Schedule an email 20 seconds into the future.
   * Stop the backend server in terminal (`Ctrl+C`).
   * Show that the server is stopped (endpoint unreachable).
   * Start the server again (`npm run dev`).
   * Show that the worker boots up, picks up the delayed job from Redis, and dispatches the email on time.
5. **Rate Limiting & Slack Alert (4:00 - 5:00)**:
   * Set a low hourly limit (e.g., 2) and schedule 3 emails.
   * Show the 3rd email getting marked as `Rate-Limit Delayed` in the UI and the Slack notification firing.

---

## Assumptions & Trade-Offs

1. **Port 5433 for PostgreSQL**: Host port 5433 was chosen to avoid collisions with any pre-existing local PostgreSQL services on standard port 5432.
2. **Elasticsearch Graceful Fallback**: If Elasticsearch is unavailable or starting up, the system logs a warning and continues core scheduling without halting email dispatch.
3. **Ethereal Mailer**: Automatic test account provisioning allows immediate evaluation without manual SMTP setup, with seamless switch to production SMTP via `.env`.
