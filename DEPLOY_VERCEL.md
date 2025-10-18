# Deploy QTrack Frontend + Backend on Vercel

This project is a monorepo with `client` (Vite React) and `server` (Express + Mongoose). The backend has been adapted to run on Vercel as a Node Serverless Function.

Important constraints:
- Use MongoDB Atlas (or another external MongoDB). In Vercel, `MONGO_URI` is required.
- Socket.IO/WebRTC signaling is not supported on Vercel Node serverless. Existing features that rely on `req.io` will no-op. The app already uses polling for many flows; real-time updates can be migrated later to Vercel Edge WebSockets.

## 1) Prepare Environment Files

- `server/.env.example` contains:
  - `PORT=4002` (ignored on Vercel; used locally)
  - `MONGO_URI=<your Atlas connection string>`
  - `ALLOWED_ORIGINS=<frontend URL>` (optional)
  - Optional Gemini keys if using `/api/ai`
- `client/.env.example` contains:
  - `VITE_API_URL=<your backend base URL>`

## 2) Create MongoDB Atlas

1. Create a free Atlas cluster.
2. Add a Database User with username/password.
3. Add Network Access: allow your Vercel IPs or "Allow access from anywhere" for testing.
4. Copy the connection string and set it as `MONGO_URI` on the backend Vercel project.

## 3) Create Two Vercel Projects

You will deploy `client` and `server` as separate projects.

- Frontend project
  - Root Directory: `client`
  - Framework Preset: Vite
  - Build Command: `npm run build`
  - Output Directory: `dist`
  - Environment Variables:
    - `VITE_API_URL=https://<your-backend-project>.vercel.app`

- Backend project
  - Root Directory: `server`
  - Build Output: Node Serverless Function (auto-detected)
  - Files:
    - `server/app.js` (Express app)
    - `server/api/index.js` (serverless entry)
    - `server/vercel.json` (rewrites `/api/*` -> `/api/index`)
  - Environment Variables:
    - `MONGO_URI=<Atlas connection string>`
    - Optional: `ALLOWED_ORIGINS=https://<your-frontend-project>.vercel.app`

## 4) How Routing Works on Vercel Backend

- All requests to `/api/*` are rewritten to the single function `/api/index`.
- The Express app handles paths like `/api/auth/login`, `/api/patient/doctors`, etc.
- Your frontend should call endpoints as `${VITE_API_URL}/api/...`.

## 5) Local Development (unchanged)

- Backend: `cd server && npm install && node index.js` (uses Socket.IO locally).
- Frontend: `cd client && npm install && npm run dev`.
- Set `VITE_API_URL=http://localhost:4002` during local dev.

## 6) Deployment Steps

1. Push your repo to GitHub/GitLab.
2. Import the frontend (`client`) into Vercel. Set `VITE_API_URL` env var.
3. Import the backend (`server`) into Vercel. Set `MONGO_URI` and any other env vars.
4. Trigger a production deploy for both.
5. Verify endpoints:
   - Backend health: `https://<backend>.vercel.app/api/health` should return `{ status: 'ok' }`.
   - Frontend should load and talk to the backend.

## 7) Real-time Upgrade (optional)

To reintroduce real-time signaling on Vercel:
- Migrate from Socket.IO to Vercel Edge WebSockets.
- Replace `socket.js` with an Edge WebSocket handler and update the client to use native WebSocket.

Until then, chat and queue updates rely on existing API polling paths (`/api/chat/messages`, `/api/queue/status/:id`).

## 8) Troubleshooting

- `500` errors on Vercel backend: ensure `MONGO_URI` is set and valid.
- CORS issues: set `ALLOWED_ORIGINS` on the backend and tighten CORS as needed.
- Build errors: make sure each project’s root is correctly set in Vercel.

---
With this setup, both frontend and backend run on Vercel, backed by MongoDB Atlas.