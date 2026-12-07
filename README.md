# InterviewPro AI — Intelligent Interview Preparation Agent

InterviewPro AI is a full-stack AI-powered interview preparation platform built with **React + TypeScript + Tailwind CSS** on the frontend and **Python FastAPI + SQLAlchemy + SQLite + PyMuPDF + IBM watsonx.ai** on the backend.

## Architecture & Project Structure

- `src/` — React + TypeScript frontend (Dashboard, Training, Topic Learning + AI Tutor, Practice Interview, Live Interview & Final Report, Resume Analyzer, Question Bank, Performance Analytics, Interview History, Settings).
- `backend/app/` — Python FastAPI backend:
  - `main.py` — FastAPI app, lifespan DB seeding, CORS, and error handlers (`/docs` Swagger UI).
  - `database.py` & `models/models.py` — SQLite + SQLAlchemy schema (`Student`, `TrainingModule`, `TrainingTopic`, `TopicProgress`, `QuestionBank`, `FavoriteQuestion`, `InterviewSession`, `InterviewQuestion`, `CandidateAnswer`, `AnswerEvaluation`, `InterviewReport`, `ResumeAnalysis`).
  - `services/ibm_watsonx.py` — IBM Cloud IAM token caching + asynchronous `httpx` watsonx.ai Chat API client.
  - `services/resume_service.py` — PDF validation and text extraction via PyMuPDF (`pymupdf`), grounded analysis via IBM watsonx.ai.
  - `services/training_service.py`, `interview_service.py`, `question_bank_service.py`, `analytics_service.py`.

---

## Setup & Running Locally

### 1. Install Python Dependencies
```bash
cd backend
python3 -m venv .venv
source .venv/bin/activate  # On Windows: .venv\Scripts\activate
pip install -r requirements.txt
```

### 2. Install Frontend Dependencies
From the project root:
```bash
npm install
```

### 3. Configure IBM API Key, Project ID, Endpoint, and Model ID
Copy `backend/.env.example` to `backend/.env`:
```bash
cp backend/.env.example backend/.env
```
Edit `backend/.env` and provide your IBM Cloud credentials:
```env
IBM_API_KEY=your_ibm_cloud_api_key
IBM_PROJECT_ID=your_watsonx_project_id
IBM_BASE_URL=https://us-south.ml.cloud.ibm.com
IBM_MODEL_ID=ibm/granite-3-8b-instruct
```
- **IBM API Key**: Create an API key in IBM Cloud IAM (`Manage -> Access (IAM) -> API keys`).
- **IBM Project ID**: Found in your watsonx.ai project under `Manage -> General -> Project ID`.
- **IBM Endpoint**: Match your watsonx.ai region (e.g. `https://us-south.ml.cloud.ibm.com`, `https://eu-de.ml.cloud.ibm.com`, `https://jp-tok.ml.cloud.ibm.com`).
- **IBM Model ID**: Choose a chat-capable foundation model available in your region (default `ibm/granite-3-8b-instruct`).

### 4. Run the FastAPI Backend
Inside `backend/`:
```bash
uvicorn app.main:app --reload
```
- Backend runs at `http://127.0.0.1:8000` (or `--port 8001` when using the integrated Vite dev proxy).
- Interactive API documentation is available at `/docs`.

### 5. Run the React Frontend
From the project root:
```bash
npm run dev
```
*(In this integrated workspace, `npm run dev` launches both FastAPI on port `8001` and Vite on port `3000` automatically with `/api` and `/docs` proxied to FastAPI.)*

### 6. Test the IBM watsonx.ai Connection
1. Open the app and navigate to **Settings** (`/settings`).
2. Inspect the **IBM watsonx.ai Connection** card to verify server environment variables are detected.
3. Click **Test Connection** (which sends `POST /api/ibm/test` to obtain an IAM bearer token and probe the configured model).
4. Or verify via API: `curl -X POST http://localhost:3000/api/ibm/test`.

### 7. Demonstrating the Project
1. **Dashboard**: Show real readiness metrics, training completion %, and interview trajectory.
2. **Training Roadmap**: Pick `AI/ML Engineer`, open a topic (e.g. *Neural Networks*), click **Generate Topic Lesson** for a 10-part IBM watsonx.ai study guide, use **Ask AI Tutor**, and **Mark as Completed**.
3. **Resume Analyzer**: Upload a PDF resume, inspect PyMuPDF-extracted text, run grounded skill/project analysis, and review role-specific interview questions.
4. **Practice Interview**: Configure a 5-question interview (optionally attaching the uploaded resume), complete the full-screen live interview with per-answer evaluations, and open the **Final Interview Report**.
5. **Question Bank, Performance & History**: Filter/generate questions, inspect Recharts analytics and weak areas, and compare past interview sessions.
