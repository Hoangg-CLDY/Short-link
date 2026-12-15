# SLinkTrack

A URL shortener with click analytics. Create short links (custom alias, expiry date,
password, extra query parameters), get a QR code for each, and see who clicked:
device, OS, browser and traffic source. Links can be shared in team workspaces with
owner, editor and viewer roles, and an admin panel manages users, links and workspaces.

**Links that never die.** Pages behind short links disappear over time, and a printed
QR code then leads to an error. SLinkTrack checks every active link's destination
regularly and keeps the newest good copy of it from the Internet Archive (Wayback
Machine). When a destination fails twice in a row (404, 410, server error, no
connection), visitors get a page that offers the saved copy instead of an error. When
the page comes back, the link goes back to it. Owners see a notice on the overview, a
badge in the link list and a "Check now" button on the link's page.

- `backend/`: FastAPI, SQLAlchemy and SQLite
- `frontend/`: React, Vite and Tailwind CSS

## Run it locally

You need Python 3.10 or newer and Node.js 20.19 or newer (tested with Python 3.12
and Node.js 24). Use two terminals.

**Backend** (http://localhost:8000):

```bash
cd backend
python -m venv venv
venv\Scripts\activate          # macOS/Linux: source venv/bin/activate
pip install -r requirements.txt
uvicorn main:app --reload --port 8000
```

**Frontend** (http://localhost:5173):

```bash
cd frontend
npm install
npm run dev
```

Open http://localhost:5173 and register an account. The database file
`backend/shortlink.db` is created on first start, together with an admin account:
`adminslt@gmail.com` with password `123456` unless you set `ADMIN_PASSWORD`.

**Sample data:** set `SEED_DEMO=true` to create two demo accounts on start-up,
`demo@example.com` and `member@example.com` (password `demo12345`, or
`DEMO_PASSWORD`), with seven links, a shared workspace and about 300 clicks spread over
the last three weeks. The links point at real Wikipedia pages, except `/tin-cu`, which
points at Google Reader's closed page and shows the saved-copy fallback. It is skipped
if the demo account already exists.

No configuration is needed to run locally. The backend prints a `WARNING` line for
each setting still on its development value; those matter only when deploying.

**Password reset without email:** reset codes are sent by email. Without SMTP
settings, set `SEND_RESET_LINK_IN_RESPONSE=true` in `backend/.env` and the code is
returned by the API and filled in for you. Never turn this on in a deployment.

## Tests

**Backend** (74 tests: sign-in and reset codes, links and redirects, permissions,
workspaces, analytics by time zone, sample data, the dead-link checker with the network
replaced by fakes). They use a temporary database, so
your own data is untouched:

```bash
cd backend
pip install -r requirements-dev.txt
pytest
```

**Browser** (37 steps through the whole app with Playwright). Start the backend with
`SEED_DEMO=true` and `SEND_RESET_LINK_IN_RESPONSE=true`, start the frontend with
`npm run dev`, then:

```bash
cd frontend
npm run e2e
```

It uses Microsoft Edge on Windows. Elsewhere run `npx playwright install chromium`
once, or set `E2E_BROWSER=chrome`. Screenshots of failed steps go to
`frontend/e2e/output/`.

## Configuration

Settings come from environment variables or from a `.env` file in `backend/` and
`frontend/`. Copy the `.env.example` file next to it and fill it in. Real environment
variables win over the file. `.env` files are ignored by git, so secrets stay out of
the repo.

| Variable | Where | Default | Purpose |
|---|---|---|---|
| `SECRET_KEY` | backend | development key | Signs login tokens. **Set for deployment.** |
| `ADMIN_EMAIL` | backend | `adminslt@gmail.com` | Admin created on first start |
| `ADMIN_PASSWORD` | backend | `123456` | That admin's password. **Set for deployment.** |
| `PUBLIC_BASE_URL` | backend | `http://localhost:8000` | Address used in short links and QR codes |
| `CORS_ORIGINS` | backend | `*` | Frontend addresses allowed to call the API, comma-separated |
| `FRONTEND_URL` | backend | `http://localhost:5173` | Frontend address, linked from the pages visitors see for missing or dead links |
| `DATABASE_URL` | backend | `sqlite:///./shortlink.db` | Database location |
| `ACCESS_TOKEN_EXPIRE_MINUTES` | backend | `60` | How long a login lasts |
| `SMTP_*`, `EMAIL_FROM` | backend | Gmail, no login | Email for password reset codes |
| `SEND_RESET_LINK_IN_RESPONSE` | backend | `false` | Development only, see above |
| `SEED_DEMO` | backend | `false` | Create the sample accounts and data, see above |
| `DEMO_PASSWORD` | backend | `demo12345` | Password of the sample accounts |
| `LINK_GUARD` | backend | `true` | Check destinations and keep saved copies; `false` turns it off |
| `LINK_CHECK_HOURS` | backend | `12` | How often each link's destination is checked |
| `LINK_BROKEN_AFTER` | backend | `2` | Failed checks in a row before a link counts as broken |
| `ARCHIVE_SAVE` | backend | `true` | Ask the Internet Archive to save fresh copies of live pages |
| `ARCHIVE_ORG_KEY`, `ARCHIVE_ORG_SECRET` | backend | empty | Free keys from archive.org/account/s3.php; without them fresh saves are often refused |
| `VITE_API_URL` | frontend | `http://localhost:8000` | Backend address; read when building |

## Deploy

The app runs as one backend process and a folder of static files, on any server or
VPS with Python and Node.js.

1. **Backend settings:** create `backend/.env` with at least `SECRET_KEY` (a long
   random string), `ADMIN_PASSWORD`, `PUBLIC_BASE_URL` (the backend's public
   https address) and `CORS_ORIGINS` (the frontend's public address).
2. **Start the backend:**
   `uvicorn main:app --host 0.0.0.0 --port 8000 --workers 1`, kept running by a
   service manager such as systemd. Use one worker: SQLite is a single file.
3. **Build the frontend:** create `frontend/.env` with `VITE_API_URL` set to the
   backend's public address, then run `npm ci` and `npm run build`.
4. **Serve the frontend:** publish `frontend/dist/` with any static host (Nginx,
   Netlify, Vercel, GitHub Pages).
5. **HTTPS:** put both behind HTTPS, for example with an Nginx or Caddy reverse
   proxy in front of the backend.

Notes:

- **Admin password:** the admin account is created only once. If the database
  already has it, changing `ADMIN_PASSWORD` has no effect; change the password in the
  admin panel instead.
- **Backups:** back up `backend/shortlink.db`; it holds all the data.
- **Attempt limits:** wrong logins (5 per 15 minutes per IP and email), reset codes
  (a code is cancelled after 5 wrong tries; 3 codes per 10 minutes) and link passwords
  (10 per 15 minutes) are counted in memory. That needs a single worker process, and the
  counters reset when the server restarts.
- **Links that never die:** the checker runs inside the backend process, so it only
  works while the server is awake (Render's free tier sleeps when idle). It only
  contacts public addresses, including after redirects, so it can't be used to probe
  the server's own network. Pages behind a login, and sites that block the Internet
  Archive, have no saved copy.
- **Other databases:** only SQLite has been tested. The code uses no SQLite-only
  functions, so PostgreSQL or MySQL should need only a driver and `DATABASE_URL`,
  but that has not been tried.
- **Custom domains:** the link form accepts a custom domain, but nothing serves it
  yet. Such links only work if that domain points at this backend.
