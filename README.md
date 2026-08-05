# Smart PetCare

AI-powered pet health management mobile app (FYP — Group **S26SE018**).

**Stack:** React Native (Expo) · Node.js/Express · MongoDB · Render

```
smart-petcare/
├── frontend/     # Expo mobile app
├── backend/      # Express REST API
├── .gitignore
└── README.md
```

## Prerequisites

- Node.js 18+
- Expo Go app on your phone (for day-to-day testing)
- MongoDB Atlas account (or local MongoDB)
- GitHub account

## Setup

### 1. Clone & install

```bash
git clone <your-repo-url>
cd smart-petcare
cd backend && npm install && cd ..
cd frontend && npm install && cd ..
```

### 2. Environment files

Copy examples and fill in real values (never commit `.env`):

```bash
cp backend/.env.example backend/.env
cp frontend/.env.example frontend/.env
```

**backend/.env**
```
MONGO_URI=mongodb+srv://<user>:<password>@cluster0.xxxxx.mongodb.net/smartpetcare
JWT_SECRET=some-long-random-string
PORT=5000
```

**frontend/.env**
```
EXPO_PUBLIC_API_URL=http://localhost:5000
```

After Render deploy, point the frontend at your live API:
```
EXPO_PUBLIC_API_URL=https://smart-petcare-api.onrender.com
```

### 3. Run locally

Terminal 1 — API:
```bash
cd backend
npm run dev
```

Terminal 2 — App:
```bash
cd frontend
npx expo start
```

Scan the QR code with Expo Go. Health check: `GET http://localhost:5000/api/health`

## Branch strategy

- `main` — stable / deployable
- `dev` — integration
- `feature/<name>` — one task per branch

Open PRs into `dev`; merge `dev` → `main` at the end of a sprint.

## Deployment

### MongoDB Atlas

1. Create a free M0 cluster at [mongodb.com/atlas](https://www.mongodb.com/atlas)
2. Database Access → create a user
3. Network Access → allow `0.0.0.0/0` (FYP/dev)
4. Copy the connection string into `MONGO_URI`

### Backend on Render

1. [render.com](https://render.com) → New → Web Service → connect this repo
2. **Root Directory:** `backend`
3. **Build Command:** `npm install`
4. **Start Command:** `node index.js`
5. Add env vars: `MONGO_URI`, `JWT_SECRET`, `PORT`
6. Deploy — note the URL (e.g. `https://smart-petcare-api.onrender.com`)

Free-tier services sleep after inactivity (~30–60s cold start).

### Frontend (Expo / EAS)

Everyday: Expo Go (`npx expo start`).

Installable APK for demos:
```bash
npm install -g eas-cli
eas login
cd frontend
eas build:configure
eas build --platform android --profile preview
```

## Team

| Role | Name |
|------|------|
| Product Owner | Mr. Taimoor Hassan |
| Scrum Master | Jasim Mustafa |
| Developers | Jasim Mustafa, Ijaz Anayat, Maryam Afzal |

## License

Academic / FYP use — Group S26SE018, University of Central Punjab.
