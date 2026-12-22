# Exoplanet Hunter

Monorepo containing the FastAPI backend (`backend/`) and the Vite + React + TypeScript + Tailwind CSS frontend (`frontend/`).

## Repository Structure

```text
exoplanet-hunter/
├── backend/
│   ├── app/
│   │   ├── api/
│   │   │   └── routes/
│   │   │       └── health.py
│   │   ├── core/
│   │   │   └── config.py
│   │   ├── ml/
│   │   ├── models/
│   │   ├── schemas/
│   │   │   └── health.py
│   │   ├── services/
│   │   └── main.py
│   ├── .env.example
│   └── requirements.txt
├── frontend/
│   ├── src/
│   │   ├── components/
│   │   ├── hooks/
│   │   ├── pages/
│   │   ├── services/
│   │   │   └── api.ts
│   │   └── types/
│   ├── .env.example
│   ├── package.json
│   └── vite.config.ts
├── notebooks/
├── datasets/
├── documentation/
├── reports/
├── .gitignore
└── README.md
```

## Quick Start

### Backend (FastAPI)

```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000
```

- Health check: `GET http://localhost:8000/api/health`
- Swagger docs: `http://localhost:8000/api/docs`

### Frontend (Vite + React + TypeScript + Tailwind CSS)

```powershell
cd frontend
npm install
npm run dev
```

- App URL: `http://localhost:5173`
- Default Axios base URL: `http://localhost:8000/api` (configurable via `VITE_API_BASE_URL`)
