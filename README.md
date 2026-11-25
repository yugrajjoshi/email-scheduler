# ReachInbox Full-Stack Email Job Scheduler

A production-grade, distributed email scheduling service and dashboard built for high-throughput, persistent cold outreach with provider throttling, per-sender rate limiting, server restart resilience, and live Slack alerting.

---

## Table of Contents

1. [Architecture Overview](#architecture-overview)
   - [How Scheduling Works](#1-how-scheduling-works-strictly-no-cron)
   - [How Persistence on Restart is Handled](#2-how-persistence-on-restart-is-handled-idempotency)
   - [How Rate Limiting and Concurrency are Implemented](#3-how-rate-limiting-and-concurrency-are-implemented)
2. [Features Implemented (Requirement Mapping)](#features-implemented-requirement-mapping)
   - [Backend Features](#backend-features)
   - [Frontend Features](#frontend-features)
3. [Environment Variables and Ethereal Email Setup](#environment-variables-and-ethereal-email-setup)
   - [Ethereal Email Setup](#ethereal-email-setup)
   - [Backend Environment Variables](#backend-environment-variables-backendenv)
   - [Frontend Environment Variables](#frontend-environment-variables-frontendenv)
4. [How to Run Backend](#how-to-run-backend)
5. [How to Run Frontend](#how-to-run-frontend)
6. [Demo Video Recording Guide (< 5 Minutes)](#demo-video-recording-guide--5-minutes)
7. [Assumptions and Trade-Offs](#assumptions-and-trade-offs)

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

* **Delayed Queue via Redis Sorted Sets**: BullMQ stores delayed jobs in a Redis sorted set (`zset`) where the score corresponds to the execution timestamp (`Date.now() + delayMs`). BullMQ continuously listens for timer expirations internally via Redis pub/sub and atomic Lua scripts. No cron jobs or polling intervals are used.
* **Exact Timestamp Execution**: When a user selects a target dispatch time, the backend computes the delay:
  ```typescript
  const delay = Math.max(0, new Date(scheduledTime).getTime() - Date.now());
  ```
* **Staggered Multi-Lead Batches**: When a campaign contains multiple recipients (e.g., from a CSV upload), the system staggers dispatch times to respect provider throttling:
  ```typescript
  const jobDelay = baseDelay + (recipientIndex * delayBetweenEmailsMs);
  ```
  Each recipient receives their own distinct BullMQ job with an incremental delay, ensuring smooth delivery queues without bursting.

### 2. How Persistence on Restart is Handled (Idempotency)

* **Dual-Layer Persistence (Redis + PostgreSQL)**:
  * Job payloads and scheduled timers persist in Redis disk snapshots (`RDB`/`AOF`).
  * Relational metadata, recipient details, and execution logs persist in PostgreSQL via Prisma ORM under the `EmailJob` model.
* **Crash Recovery**: If the Node.js process crashes or the server is rebooted while jobs are queued, BullMQ leaves scheduled delayed jobs untouched in Redis. Upon server restart, the worker re-attaches to the existing `email-jobs` queue and resumes job processing without loss.
* **Idempotency Guard**: Before dispatching an email, the worker performs a transactional check against PostgreSQL:
  ```typescript
  const jobRecord = await prisma.emailJob.findUnique({ where: { id: emailJobId } });
  if (!jobRecord || jobRecord.status === 'SENT') {
    return; // Prevents duplicate sends
  }
  ```
  This ensures that even during unexpected worker restarts, duplicate emails are never sent.

### 3. How Rate Limiting and Concurrency are Implemented

* **Worker Concurrency**:
  * Configured via `WORKER_CONCURRENCY` (default: `5`).
  * BullMQ processes up to $N$ jobs in parallel across available CPU cores:
    ```typescript
    new Worker('email-jobs', processEmailJob, {
      connection: redisConnection,
      concurrency: Number(process.env.WORKER_CONCURRENCY) || 5,
    });
    ```
* **Inter-Email Provider Throttling**:
  * Enforces a mandatory minimum delay between consecutive email transmissions (default: `2000ms`, configurable via `MIN_EMAIL_DELAY_MS`).
* **Atomic Per-Sender Hourly Limiting**:
  * Rate limits are tracked on a per-sender basis using atomic Redis counters keyed by the current UTC hour:
    `ratelimit:{senderEmail}:{YYYYMMDDHH}`
  * When a job fires, the worker executes an atomic `INCR` operation:
    ```typescript
    const currentCount = await redis.incr(rateLimitKey);
    if (currentCount === 1) {
      await redis.expire(rateLimitKey, 3600);
    }
    ```
* **Smart Rescheduling (Zero Dropped Emails)**:
  * If `currentCount > hourlyLimit`, the job is **not dropped or failed**.
  * The worker calculates the exact milliseconds remaining until the top of the next UTC hour:
    ```typescript
    const now = new Date();
    const nextHour = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate(), now.getUTCHours() + 1, 0, 0, 0));
    const delayUntilNextHour = nextHour.getTime() - Date.now();
    ```
  * The job is re-enqueued into BullMQ with `delay: delayUntilNextHour`, its status in PostgreSQL is updated to `DELAYED`, and a Slack notification is dispatched.

---

## Features Implemented (Requirement Mapping)

### Backend Features

| Category | Requirement | Implementation Details |
| :--- | :--- | :--- |
| **Scheduler** | Delayed job execution | BullMQ queue with Redis sorted sets. Strictly zero cron jobs. |
| **Scheduler** | Staggered multi-recipient sending | Staggers leads with configurable inter-email delay (`delayMs`). |
| **Scheduler** | Arbitrary senders | Supports arbitrary sender email addresses dynamically per campaign. |
| **Persistence** | Relational state | PostgreSQL database managed via Prisma ORM (`User`, `EmailJob`, `SlackConnection`). |
| **Persistence** | Restart resilience | Survives server kills; resumes pending jobs from Redis upon restart. |
| **Persistence** | Idempotency guard | Database status check before send guarantees zero duplicate dispatches. |
| **Rate Limiting** | Per-sender hourly limit | Atomic Redis window keys (`ratelimit:{sender}:{YYYYMMDDHH}`). |
| **Rate Limiting** | Non-destructive rescheduling | Auto-reschedules excess emails to the top of the next hour window. |
| **Rate Limiting** | Slack notifications | Dispatches live alerts to Slack via webhook/OAuth when limit is exceeded. |
| **Concurrency** | Worker pool | Configurable worker concurrency (`WORKER_CONCURRENCY=5`). |
| **Concurrency** | Provider throttling | Enforces inter-email delay (`MIN_EMAIL_DELAY_MS=2000`). |
| **Search** | Full-text search engine | Elasticsearch v8.13 multi-field fuzzy search across subject, body, recipient, and sender. |
| **Monitoring** | Queue visibility | Live `@bull-board/express` dashboard mounted at `/admin/queues`. |
| **Authentication**| Secure API access | Google OAuth verification (`google-auth-library`), Email/Password with bcrypt, JWT tokens. |
| **SMTP Delivery** | Dual-mode mailer | Ethereal test sandbox with live web preview links, plus production SMTP fallback. |

### Frontend Features

| Component | Feature | Implementation Details |
| :--- | :--- | :--- |
| **Auth Page** | Google Sign-In | Real Google OAuth 2.0 integration via Google Identity Services. |
| **Auth Page** | Email/Password & Demo | Manual sign up/login + 1-click Demo mode with unified account linking. |
| **Header** | User Profile & Session | Displays avatar, user email, profile menu with logout, and connection status. |
| **Header** | Slack & Queue Badges | Live Slack integration badge and direct link to the BullMQ monitor. |
| **Dashboard** | Metric Overview Cards | Summary stats for Scheduled, Dispatched, and Rate-Limited emails. |
| **Dashboard** | Auto-Refresh Polling | Real-time 4-second polling intervals keep tables updated as jobs complete. |
| **Campaign Filter**| Subject Grouping & Filter | Dynamic selector grouping leads by subject with real-time lead counts and clear button. |
| **Compose Modal** | Lead CSV / TXT Upload | Drag-and-drop file upload with client-side regex email parser and lead counter. |
| **Compose Modal** | Campaign Parameters | Start time picker, inter-email delay slider, hourly rate limit input (up to 100,000). |
| **Scheduled Table**| Real-Time Queue View | Desktop table and mobile card views showing recipient, scheduled time, and status pills. |
| **Sent Table** | Live Delivery Verification | Shows dispatch timestamp, status, and one-click **"View Email"** Ethereal preview URLs. |
| **Search Bar** | Instant Search | Debounced live search querying Elasticsearch backend index. |
| **Design System** | Dark Cosmic Theme | ReachInbox AI dark aesthetic (`#070913` canvas, `#0f121d` glassmorphism, pure ASCII). |

---

## Environment Variables and Ethereal Email Setup

### Ethereal Email Setup

[Ethereal Email](https://ethereal.email) is a safe fake SMTP service created by Nodemailer that catches emails in a sandbox and generates publicly accessible web preview URLs, allowing evaluators to verify delivery without needing access to private inboxes.

This project supports two setup methods:

1. **Automatic Provisioning (Default - No Setup Required)**:
   * When `ETHEREAL_USER` and `ETHEREAL_PASS` are left empty, the backend automatically calls `nodemailer.createTestAccount()` on boot.
   * It creates a fresh disposable Ethereal account, logs the credentials to the console, and generates live web preview URLs for every sent email.
2. **Static Ethereal Account (Optional)**:
   * Visit [https://ethereal.email/create](https://ethereal.email/create) to generate permanent credentials.
   * Add the credentials to `backend/.env`:
     ```env
     ETHEREAL_USER=your-user@ethereal.email
     ETHEREAL_PASS=your-ethereal-password
     ```
3. **Production SMTP Mode (Optional)**:
   * To send to real inboxes instead of Ethereal, supply standard SMTP credentials in `backend/.env`:
     ```env
     SMTP_HOST=smtp.gmail.com
     SMTP_PORT=587
     SMTP_USER=your-email@gmail.com
     SMTP_PASS=your-gmail-app-password
     ```

---

### Backend Environment Variables (`backend/.env`)

| Variable | Default Value | Description |
| :--- | :--- | :--- |
| `PORT` | `5000` | Express HTTP server port |
| `DATABASE_URL` | `postgresql://postgres:password@127.0.0.1:5433/reachinbox_scheduler?schema=public` | Prisma PostgreSQL connection string |
| `DB_PORT` | `5433` | PostgreSQL host port (configured to 5433 to avoid 5432 conflicts) |
| `REDIS_HOST` | `127.0.0.1` | Redis host for BullMQ and rate limiting |
| `REDIS_PORT` | `6379` | Redis port |
| `ELASTICSEARCH_NODE` | `http://127.0.0.1:9200` | Elasticsearch node URL |
| `WORKER_CONCURRENCY` | `5` | Number of simultaneous BullMQ jobs processed |
| `MIN_EMAIL_DELAY_MS` | `2000` | Minimum delay in milliseconds between sends |
| `MAX_EMAILS_PER_HOUR` | `200` | Default per-sender hourly sending cap |
| `JWT_SECRET` | `reachinbox-dev-jwt-secret-change-in-prod` | Secret key for signing session tokens |
| `GOOGLE_CLIENT_ID` | *(Optional)* | Google Cloud OAuth 2.0 Client ID |
| `SLACK_CLIENT_ID` | *(Optional)* | Slack App OAuth Client ID |
| `SLACK_CLIENT_SECRET` | *(Optional)* | Slack App OAuth Client Secret |
| `SLACK_WEBHOOK_URL` | *(Optional)* | Incoming Slack Webhook URL for rate limit alerts |
| `FRONTEND_URL` | `http://localhost:5173` | Frontend origin for CORS and OAuth redirects |

### Frontend Environment Variables (`frontend/.env`)

| Variable | Default Value | Description |
| :--- | :--- | :--- |
| `VITE_API_URL` | `http://localhost:5000/api` | Base URL of the backend REST API |
| `VITE_GOOGLE_CLIENT_ID` | *(Optional)* | Google OAuth Client ID for Google Sign-In button |

---

## How to Run Backend

### Prerequisites
- Node.js (v18 or higher)
- Docker Desktop (for PostgreSQL, Redis, Elasticsearch)

### Step 1: Start Infrastructure Containers
In the project root directory:
```powershell
docker-compose up -d
```
Verifies running containers:
* PostgreSQL on port `5433`
* Redis on port `6379`
* Elasticsearch on port `9200`

### Step 2: Configure Environment
```powershell
cp .env.example backend\.env
```

### Step 3: Install Dependencies and Initialize Database
```powershell
cd backend
npm install
npx prisma db push
```

### Step 4: Start the Backend Server and BullMQ Worker
```powershell
npm run dev
```

Both the Express server and the BullMQ worker start together in a single unified process:
* **REST API**: `http://localhost:5000/api`
* **BullMQ Dashboard**: `http://localhost:5000/admin/queues`

---

## How to Run Frontend

### Step 1: Configure Environment
```powershell
cd frontend
cp .env.example .env
```

### Step 2: Install Dependencies
```powershell
npm install
```

### Step 3: Start the Vite Development Server
```powershell
npm run dev
```

* **Dashboard Web UI**: `http://localhost:5173`

---

## Demo Video Recording Guide (< 5 Minutes)

When recording your demonstration walkthrough for submission, use the following sequence:

1. **Architecture Tour (0:00 - 0:45)**:
   * Show terminal running Docker (`docker ps` showing Postgres, Redis, Elasticsearch).
   * Open `http://localhost:5000/admin/queues` showing the live `@bull-board/ui` dashboard.
2. **Scheduling a Campaign (0:45 - 2:00)**:
   * Open `http://localhost:5173` and log in.
   * Click **"Compose New Email"**.
   * Upload a `.csv` lead list or paste multiple recipient addresses.
   * Set a 2000ms delay, pick a start time, and submit.
   * Show the emails populated in the **Scheduled Emails** queue table.
   * Demonstrate the **Campaign / Subject Filter** isolating leads by subject.
3. **Execution and Ethereal Verification (2:00 - 3:00)**:
   * Watch the jobs transition from Scheduled to Sent in real time.
   * Switch to the **Sent Emails** tab.
   * Click **"View Email"** to open the real rendered email in the Ethereal web sandbox.
4. **Server Crash Resilience (3:00 - 4:00)**:
   * Schedule an email 25 seconds in the future.
   * Stop the backend server with `Ctrl + C` in your terminal.
   * Show that the server is stopped.
   * Restart the backend with `npm run dev`.
   * Show the BullMQ worker reconnecting, picking up the delayed job from Redis, and dispatching it on time with zero duplicates.
5. **Rate Limiting & Slack Alert (4:00 - 5:00)**:
   * Set `Hourly Limit = 2` and schedule 3 emails.
   * Show the 3rd email being marked as `Rate-Limit Delayed` (rescheduled to the next hour window).
   * Show the live Slack notification received on the configured channel.

---

## Assumptions and Trade-Offs

1. **PostgreSQL Port 5433**: Host port 5433 was selected in `docker-compose.yml` to prevent port collisions with any pre-existing local PostgreSQL instances running on default port 5432.
2. **Elasticsearch Non-Blocking Fallback**: If Elasticsearch is offline or restarting, email scheduling and dispatch continue uninterrupted; search operations gracefully return database fallback results.
3. **Ethereal Mailer Default**: Ethereal Email is used as the default provider to satisfy ReachInbox's evaluation requirements for safe email inspection, while `backend/src/config/mailer.ts` provides a complete drop-in switch to production SMTP via `SMTP_HOST`.
4. **Pure ASCII Policy**: All code, comments, user interface badges, and documentation strictly use standard ASCII and SVG icons to maintain a clean codebase.
