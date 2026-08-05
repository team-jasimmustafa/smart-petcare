# Smart PetCare — Manual Deployment Checklist

Code scaffold is ready under `d:\smart-petcare`. Complete these account steps (need your logins):

## A. GitHub

1. Create a new private repo named `smart-petcare` on github.com (empty, no README).
2. In PowerShell:

```powershell
cd d:\smart-petcare
git remote add origin https://github.com/<your-username>/smart-petcare.git
git branch -M main
git push -u origin main
git checkout -b dev
git push -u origin dev
```

3. **Settings → Collaborators** → add teammates (Jasim, Maryam).
4. Optional: branch protection on `main` (require 1 review).

## B. MongoDB Atlas

1. https://www.mongodb.com/atlas → free M0 cluster
2. Database user + Network Access `0.0.0.0/0`
3. Copy URI → put in `backend/.env` as `MONGO_URI` and later in Render env vars

## C. Render

1. https://render.com → sign in with GitHub → New Web Service
2. Root Directory: `backend`
3. Build: `npm install` · Start: `node index.js`
4. Env: `MONGO_URI`, `JWT_SECRET`, `PORT=5000`
5. After deploy, set frontend:

```
EXPO_PUBLIC_API_URL=https://<your-service>.onrender.com
```

## D. EAS (when you need an APK)

```powershell
npm install -g eas-cli
eas login
cd d:\smart-petcare\frontend
eas build:configure
eas build --platform android --profile preview
```
