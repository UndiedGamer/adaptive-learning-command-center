# AI-Powered Personalized Learning Platform

This repository contains a demo-ready adaptive learning experience: a FastAPI backend with personalization logic plus a Next.js dashboard for instructors and student practice flow. Follow the steps below to install dependencies, run the services, and populate sample activity.

## Prerequisites
- Python 3.12 (pyenv recommended)
- Node.js 20 (managed via Volta or nvm)
- npm (ships with Node.js)
- SQLite (bundled with Python)

## Backend Setup
1. Create and activate a virtual environment:
   ```bash
   cd backend
   python -m venv .venv
   source .venv/bin/activate
   ```
2. Install Python dependencies:
   ```bash
   pip install -r requirements.txt
   ```
3. Configure environment variables (copy `.env.example` if provided, otherwise set defaults). At minimum define:
   ```bash
   export DATABASE_URL="sqlite:///./pulse.db"
   ```
4. Initialize the database and seed content/learners:
   ```bash
   python -m app.seed
   ```
5. Launch the API server:
   ```bash
   uvicorn app.main:app --reload
   ```
   The backend runs at `http://localhost:8000`.

## Frontend Setup
1. Install dependencies:
   ```bash
   cd frontend
   npm install
   ```
2. Create a `.env.local` file if you need to override defaults. By default the app reads the backend from `http://localhost:8000`.
3. Start the development server:
   ```bash
   npm run dev
   ```
   Visit the instructor dashboard at `http://localhost:3000`.

## Simulating Live Activity
While both servers are running, you can stream synthetic learner sessions:
```bash
python backend/scripts/run_pulse_simulator.py --reset --pace 2.5
```
- `--reset` clears previous simulated sessions and ensures the cohort personas are reseeded.
- Adjust `--pace` (seconds between events) or `--iterations` (0 = continuous) as desired.

The simulator posts through the REST API so the realtime websocket feed, clustering, and dashboards update automatically.

## Testing & Linting
- Backend tests: `pytest` (from the activated backend virtualenv)
- Frontend typecheck: `npm run lint`
- Frontend unit tests: `npm run test`

## Troubleshooting
- **Websocket connection shows "fallback"**: confirm the backend is running on port 8000 and accessible from the frontend; check `NEXT_PUBLIC_API_BASE_URL` / `NEXT_PUBLIC_WS_BASE_URL`.
- **Database locked errors**: stop background scripts and retry; SQLite allows one writer at a time.
- **Simulator personas not appearing**: rerun with `--reset` to remove stale synthetic rows.

For demo guidance, refer to `docs/demo-runbook.md` and `docs/demo-slide-outline.md`.
