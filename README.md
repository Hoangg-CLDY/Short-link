# SLinkTrack

A URL shortener with click analytics. Create short links (custom alias, expiry date,
password, extra query parameters), get a QR code for each, and see who clicked:
device, OS, browser and traffic source. Links can be shared in team workspaces with
owner, editor and viewer roles, and an admin panel manages users, links and workspaces.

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

No configuration is needed to run locally. The backend prints a `WARNING` line for
each setting still on its development value; those matter only when deploying.

**Password reset without email:** reset codes are sent by email. Without SMTP
settings, set `SEND_RESET_LINK_IN_RESPONSE=true` in `backend/.env` and the code is
returned by the API and filled in for you. Never turn this on in a deployment.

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
| `DATABASE_URL` | backend | `sqlite:///./shortlink.db` | Database location |
| `ACCESS_TOKEN_EXPIRE_MINUTES` | backend | `60` | How long a login lasts |
| `SMTP_*`, `EMAIL_FROM` | backend | Gmail, no login | Email for password reset codes |
| `SEND_RESET_LINK_IN_RESPONSE` | backend | `false` | Development only, see above |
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
- **Other databases:** only SQLite has been tested. The dashboard statistics query
  uses an SQLite date function, so moving to PostgreSQL or MySQL needs code changes
  as well as a driver.
- **Custom domains:** the link form accepts a custom domain, but nothing serves it
  yet. Such links only work if that domain points at this backend.
