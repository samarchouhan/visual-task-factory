# Visual Task Factory — Full-Stack Local Setup (Track 2)

Complete React 19 + Vite frontend, Express multi-provider backend (`server.ts`), Docker support, and Track 2 technical documentation.

## 1. Prerequisites
- Node.js 20+ and `npm` (or Docker)
- An API key for at least one supported provider:
  - Google Gemini (`GEMINI_API_KEY`)
  - OpenAI (`OPENAI_API_KEY`)
  - Anthropic Claude (`ANTHROPIC_API_KEY`)
  - OpenRouter (`OPENROUTER_API_KEY`)
  - Custom OpenAI-compatible (`CUSTOM_OPENAI_API_KEY` + `CUSTOM_OPENAI_BASE_URL`)

## 2. Install & Configure Environment
1. Install packages:
   ```bash
   npm install
   ```
2. Create your local `.env` file from `.env.example`:
   ```bash
   cp .env.example .env
   ```
3. Open `.env` and paste your provider API key(s):
   ```env
   GEMINI_API_KEY="your-gemini-key"
   OPENAI_API_KEY="your-openai-key"
   ```

## 3. Run Frontend + Backend Together
```bash
npm run dev
```
Open http://localhost:3000 in your browser.

## 4. Standardized Docker Execution
```bash
docker build -t visual-task-factory .
docker run --rm -p 3000:3000 -e GEMINI_API_KEY="your-gemini-key" visual-task-factory
```

## 5. Companion Python SDK & Mutation Tests
Download the Python SDK bundle from the **App & Python Export** tab inside the app, then run:
```bash
pip install -r requirements.txt
pytest -v
python visual_task_factory.py
```
