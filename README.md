# Personalized Financial Wellness & Tax AI Agent

A web UI prototype with Node.js/Express backend and React frontend. The solution uses mocked payroll and OCR values, plus `llm-wrapper` as the AI backend.

## Features
- Employee payroll summary display
- Payslip upload with mocked OCR extraction
- AI query endpoint using `llm-wrapper`
- Simulated access control via Authorization token
- Grounding prompt that restricts answers to provided data

## Setup

1. Install dependencies:
   - `cd server && npm install`
   - `cd ../client && npm install`

2. Copy the example env file and configure the LLM wrapper API key:
   - `cd server && cp .env.example .env`
   - edit `.env` and set `LLM_API_KEY`

3. Start the backend:
   - `cd server && npm start`

4. Start the frontend:
   - `cd client && npm start`

5. Open the browser at `http://localhost:3000`

## Authentication / Access Control
- Uses a simulated token: `user-token-123`
- Backend maps token to employee ID
- User can only access `emp-001` payroll data and upload their own payslip

## Notes
- Real OCR is mocked in `server/index.js`
- The AI prompt is intentionally grounded and refuses unsupported claims
- Tax-saving guidance is based on simplified payroll fields only
- Payroll proof checklist and tax simulation features are implemented
- User-level access control is simulated via `Authorization: user-token-123`

## Test script
- Run `cd server && chmod +x test.sh && ./test.sh` after starting the backend

## Limitations
- No real user management / sessions
- No persistent storage for uploaded files
- No production-grade payroll compliance or encryption
- Tax simulation is simplified and illustrative only
- Demo includes a local mock fallback when `LLM_API_KEY` is absent
