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
JWT_EXPIRES_IN=30d
PORT=5000
NODE_ENV=development
CORS_ORIGIN=*

CLOUDINARY_CLOUD_NAME=<cloud-name>
CLOUDINARY_API_KEY=<api-key>
CLOUDINARY_API_SECRET=<api-secret>
CLOUDINARY_FOLDER=smart-petcare

MAX_UPLOAD_BYTES=5242880
```

`MONGO_URI` and `JWT_SECRET` are mandatory — the API refuses to start without them.
The Cloudinary values come from your Cloudinary dashboard under **Product Environment
Credentials**; without them the server still runs but rejects every image upload.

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
(it reports `degraded` with HTTP 503 if MongoDB is not connected).

## API

All responses are `{ success, data }` on success and `{ success, message }` on failure.
Protected routes need an `Authorization: Bearer <token>` header.

### Interactive docs (Swagger)

With the API running, open **<http://localhost:5000/api/docs>** — or
<https://smart-petcare.onrender.com/api/docs> for the deployed one. The raw OpenAPI
document is at `/api/docs.json`.

To call a protected endpoint from the browser: run `POST /auth/login`, copy the `token`
out of the response, click **Authorize** at the top right, paste the token, then use
"Try it out" on any endpoint.

Owners only ever see their own records. Vets may read the pets and history of
patients they are consulting on; administrators see everything.

### Auth and profile

| Method | Endpoint | Auth | Purpose |
| --- | --- | --- | --- |
| GET | `/api/health` | — | Service, database and Cloudinary status |
| POST | `/api/auth/register` | — | Create an owner or vet account, returns a JWT |
| POST | `/api/auth/login` | — | Sign in, returns a JWT |
| GET/PATCH | `/api/auth/me` | yes | Read or update own profile |
| POST | `/api/auth/me/avatar` | yes | Upload avatar (multipart `image`) |
| POST | `/api/auth/forgot-password` | — | Issue a 6-digit reset code |
| POST | `/api/auth/verify-reset-code` | — | Check a code before showing the new-password form |
| POST | `/api/auth/reset-password` | — | Set a new password using the code |
| POST | `/api/auth/change-password` | yes | Change password while signed in |
| GET | `/api/vets` | yes | Approved-vet directory; `?specialty=`, `?q=` |
| GET | `/api/vets/specialties` | yes | Distinct specialties for filter chips |
| GET | `/api/vets/:id` | yes | Single vet profile |

New vet accounts start as `pending`: registration returns no token and login is refused
until an admin approves them.

No mail provider is wired up yet, so `forgot-password` returns the code in its response
**only when `NODE_ENV=development`**. In production the code is generated and stored but
never returned, which means the flow needs an email or SMS provider before it is usable
live. Codes are stored hashed, expire after 10 minutes, and are single-use.

### Pets and uploads

| Method | Endpoint | Purpose |
| --- | --- | --- |
| GET/POST | `/api/pets` | List or create pets (optional `image` file) |
| GET/PATCH/DELETE | `/api/pets/:id` | Single pet; delete also removes its image |
| POST | `/api/pets/:id/image` | Replace a pet photo |
| POST | `/api/uploads/:scope` | Standalone upload, returns the URL |
| DELETE | `/api/uploads` | Delete an asset by `publicId` |

### Health records

| Method | Endpoint | Purpose |
| --- | --- | --- |
| CRUD | `/api/reminders` | Reminders; `POST /:id/complete` rolls a repeating one forward |
| CRUD | `/api/vaccinations` | Vaccinations; `GET /due` lists due and overdue shots |
| CRUD | `/api/diet-plans` | Diet plans; `POST /:id/activate`, one active plan per pet |
| CRUD | `/api/tracking` | Weight/activity entries; `GET /summary?pet=` per-kind latest |
| GET/POST | `/api/symptom-checks` | Symptom triage; urgency is computed server-side |

### Consultations, chat and payments

| Method | Endpoint | Purpose |
| --- | --- | --- |
| GET/POST | `/api/consultations` | Owners book; vets and admins see their own queue |
| PATCH | `/api/consultations/:id/status` | Enforced lifecycle, see below |
| PATCH | `/api/consultations/:id/report` | Vet files a report and completes the visit |
| GET/POST | `/api/consultations/:id/messages` | Chat; accepts text or a multipart `image` |
| POST | `/api/consultations/:id/messages/read` | Mark the other party's messages read |
| GET/POST | `/api/payments` | Payments; `PATCH /:id/status`, `POST /:id/refund` |

Consultation lifecycle: `requested → scheduled → active → completed`, with
`cancelled` reachable until completion. Only the assigned vet or an admin can move a
consultation forward; the owner can only cancel. A consultation can carry at most one
`paid` payment, enforced by both the controller and a partial unique index.

### Alerts, notifications and guidance

| Method | Endpoint | Purpose |
| --- | --- | --- |
| GET/POST | `/api/alerts` | Health alerts; `PATCH /:id/read`, `POST /read-all` |
| GET/PATCH | `/api/notifications/preferences` | Per-user channel preferences |
| GET | `/api/notifications` | Events; `GET /unread-count`, `POST /read-all` |
| GET | `/api/guidance` | **Public** — first-aid articles, filter by `category`, `species`, `q` |
| POST/PATCH/DELETE | `/api/guidance/:id` | Admin only, optional `image` |

### Administration

| Method | Endpoint | Purpose |
| --- | --- | --- |
| GET | `/api/admin/stats` | Dashboard counts and paid revenue |
| GET | `/api/admin/users` | Search and filter accounts |
| PATCH | `/api/admin/users/:id/status` | Suspend or reactivate an account |
| GET | `/api/admin/vet-approvals` | Vets awaiting approval |
| PATCH | `/api/admin/vet-approvals/:id` | Approve or reject a vet |
| GET/PATCH | `/api/admin/settings` | Maintenance mode and related flags |

### Smoke test

`npm run smoke` drives every endpoint above against a running server and prints a
pass/fail line per check. It **drops the database it connects to** when it finishes, so
only ever point it at a throwaway database — set `MONGO_URI` to something like
`.../smartpetcare-dev` first.

### Image storage

Images are never written to disk. Multer keeps the file in memory, the server streams
it to Cloudinary, and only the resulting metadata is saved in MongoDB:

```json
{ "url": "https://res.cloudinary.com/.../pets/abc.jpg", "publicId": "smart-petcare/pets/abc",
  "width": 1200, "height": 900, "format": "jpg", "bytes": 184320 }
```

`publicId` is what lets the API delete the remote asset when a photo is replaced or the
document is removed. Uploads are limited to 5 MB and to JPEG/PNG/WebP/HEIC, and every
image is capped at 1200×1200 with automatic quality on the way in.
Valid `:scope` values are `pets`, `avatars`, `guidance`, `chat`, `misc`.

Example:
```bash
curl -X POST http://localhost:5000/api/uploads/pets \
  -H "Authorization: Bearer <token>" \
  -F "image=@milo.jpg"
```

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
5. Add env vars: `MONGO_URI`, `JWT_SECRET`, `PORT`, `NODE_ENV=production`,
   `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET`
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
