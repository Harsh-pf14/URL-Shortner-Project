# NexLink

A full-stack URL Management System focused on backend architecture, performance, analytics, and security.

Anyone can shorten a link — no account required. A single **admin** manages every link in the system through a protected dashboard, backed by a hand-built **O(1) LFU (Least Frequently Used) cache** that sits between every redirect and the database to keep hot links fast.

---

## ✨ Features

- 🔗 **Public URL shortening** — no sign-up required: custom aliases, automatic duplicate detection, optional expiry dates
- 📱 **QR codes** — generated automatically for every short link, shown instantly after shortening
- 🔐 **Single admin account** — no public registration; the one admin account is auto-provisioned from `.env` on first startup
- 📊 **Admin dashboard** — every URL in the system, with search, sort, status filters (active/expired/deleted), and soft-delete
- 📈 **Analytics** — site-wide click trend chart and live LFU cache performance (hits, misses, evictions, hit rate)
- ⚡ **Custom O(1) LFU cache** — hand-built doubly-linked-list cache in front of every redirect
- 🛡️ **Security** — JWT in HttpOnly cookies, bcrypt password hashing, account lockout after repeated failed logins, rate limiting, Helmet security headers, parameterized queries
- 📝 **Structured logging** — separate `app.log`, `request.log`, and `error.log` (Winston)
- 🏗️ **Architecture** — MVC + service layer, modular backend structure


## 📸 Screenshots

### 🏠 Landing Page

![Landing Page](screenshots/Landing_page.png)

### ✨ URL Shortening & Features

![Features](screenshots/Features.png)

### 🔐 Admin Login

![Admin Login](screenshots/LoginPage.png)

### 📊 Admin Dashboard

![Admin Dashboard](screenshots/AdmDashboard.png)

### 📈 Analytics Dashboard

![Analytics Dashboard](screenshots/AnalyticsDashboard.png)


## 🧰 Tech Stack

| Layer | Technology |
|---|---|
| Frontend | HTML5, CSS3, Bootstrap 5, vanilla JavaScript, Chart.js |
| Backend | Node.js, Express.js |
| Database | MySQL |
| Auth | JWT, bcrypt, HttpOnly cookies |
| Logging | Winston |

## 📁 Project Structure

```
URL-Shortner-Project/
├── public/
│   ├── css/          # style.css (public site), dashboard.css (admin panel)
│   ├── js/            # app.js, auth.js, dashboard.js, analytics.js
│   └── images/logo/   # logo.svg
├── views/              # index, login (admin), dashboard (admin), analytics (admin)
├── server/
│   ├── controllers/    # authController, urlController, analyticsController
│   ├── routes/         # authRoutes, urlRoutes, analyticsRoutes
│   ├── middleware/      # authMiddleware (+ optionalAuth), rateLimiter, errorHandler
│   ├── services/        # authService, urlService, analyticsService
│   ├── models/           # adminModel, urlModel, analyticsModel
│   ├── cache/            # LFUCache.js (custom O(1) implementation)
│   ├── utils/             # generateShortCode, qrGenerator, logger, seedAdmin
│   ├── config/            # db.js (MySQL pool)
│   └── logs/               # app.log, request.log, error.log (generated at runtime)
├── database/
│   └── schema.sql
├── server.js
├── package.json
├── .env.example
└── README.md
```

## 🚀 Getting Started

### 1. Prerequisites
- Node.js 18+
- MySQL 8.0+

### 2. Clone & install
```bash
git clone https://github.com/Harsh-pf14/URL-Shortner-Project.git
cd URL-Shortner-Project
npm install
```

### 3. Set up the database
```bash
mysql -u root -p < database/schema.sql
```
This creates the `nexlink` database and all required tables (`admins`, `urls`, `click_history`, `auth_audit_log`).

### 4. Configure environment variables
Copy the example file and fill in your own values:
```bash
cp .env.example .env
```
Edit `.env` — in particular, set the admin credentials that will be used to log in:
```
PORT=5000
DB_HOST=localhost
DB_USER=root
DB_PASSWORD=your_mysql_password
DB_NAME=nexlink

ADMIN_NAME=Administrator
ADMIN_EMAIL=admin@yourdomain.com
ADMIN_PASSWORD=a_strong_password

JWT_SECRET=replace_with_a_long_random_string
```

### 5. Run the app
```bash
npm start          # production
npm run dev        # development, with nodemon auto-reload
```

On first startup, the server automatically creates the admin account from `ADMIN_EMAIL` / `ADMIN_PASSWORD` — there is no registration form. Visit **http://localhost:5000**, or go straight to **http://localhost:5000/admin/login** to sign in.

> There is no way to create additional admin accounts through the UI. To rotate the admin password, update `ADMIN_PASSWORD` in `.env` and manually update the `admins` table (or clear the row and restart the server to have it reseed).

## 🔌 API Endpoints

**Authentication** (admin only — no public registration)
| Method | Endpoint | Description |
|---|---|---|
| POST | `/api/auth/login` | Admin login, sets HttpOnly JWT cookie |
| POST | `/api/auth/logout` | Clear the session cookie |
| GET | `/api/auth/me` | Get the current authenticated admin |

**URL Management**
| Method | Endpoint | Auth | Description |
|---|---|---|---|
| POST | `/api/url/shorten` | Public | Create a short URL — no account required |
| GET | `/api/url/list` | Admin | List every URL, with `search`, `sortBy`, `sortDir`, `includeDeleted` query params |
| GET | `/api/url/:shortCode` | Public | Get details for a short code (JSON) |
| DELETE | `/api/url/:id` | Admin | Soft-delete a URL |
| GET | `/api/url/cache-stats` | Admin | LFU cache hit/miss/eviction statistics |

**Analytics** (admin only)
| Method | Endpoint | Description |
|---|---|---|
| GET | `/api/analytics/overview` | System-wide stats: total/active/expired/deleted URLs, total clicks, cache stats |
| GET | `/api/analytics/trend` | Site-wide daily click trend (`?days=14`) |
| GET | `/api/analytics/:id` | Click history & trend for one URL |

**System**
| Method | Endpoint | Description |
|---|---|---|
| GET | `/health` | Server & database health check |
| GET | `/:shortCode` | Public redirect to the original URL |

## ⚡ How the LFU cache works

`server/cache/LFUCache.js` implements a **true O(1)** LFU cache using:
- A `Map` from key → node for instant lookup
- A `Map` from frequency → doubly linked list of nodes sharing that frequency
- A `minFreq` pointer so eviction always removes the tail of the lowest-frequency list in O(1)

Every redirect first checks this cache. On a hit, no database query happens at all. On a miss, the row is fetched once and cached for next time. Cache hit/miss/eviction stats are exposed via `/api/url/cache-stats` and shown live on the Admin Analytics page.

## 🔒 Security Notes

- No public registration — the single admin account is seeded from `.env` on startup
- Passwords are hashed with bcrypt (configurable salt rounds via `.env`)
- JWTs are stored in HttpOnly, `SameSite=Lax` cookies — never exposed to client-side JS
- The admin account locks for a configurable period after repeated failed logins, with every attempt recorded in `auth_audit_log`
- All SQL queries use parameterized statements via `mysql2`
- API routes are rate-limited (general + a stricter limiter on the login endpoint)
- Helmet sets standard security headers and a Content-Security-Policy

## 📝 Logs

Three independent log files are written to `server/logs/` at runtime:
- `app.log` — application lifecycle events (server start, admin seeding, short URL creation, etc.)
- `request.log` — every HTTP request with method, path, status, and duration
- `error.log` — errors and stack traces

## 👨‍💻 Author

**Harsh**
GitHub: https://github.com/Harsh-pf14
