# Syllabus Tracker

Study tracker for government exams (MPPSC, UPSC, SSC). Built only with free tools.

## Roadmap

| Phase | Feature | Status |
|---|---|---|
| 1 | (1) Index photo → editable checklist | MVP ✅ |
| 1 | (4) Status per topic + subject % | MVP ✅ |
| 1 | (5) Daily planner that adjusts itself | MVP ✅ |
| 1 | (6) Revision list for each day (1/7/30 days) | MVP ✅ |
| later | Notifications (Web Push or Android app) | removed for now |
| 1 | (8) Hindi / English, light on cheap phones | MVP ✅ (basic) |
| 2 | (2) Master list: merge the same topic across books | later |
| 3 | (3) Match with the official syllabus, show gaps | later |
| 4 | (7) Previous-year-paper priority | later |
| 5 | Login and sync between devices, Play Store release | later |

## Free tools used

| Job | Tool | Cost |
|---|---|---|
| Frontend | React 19 + Vite + TypeScript | Free |
| Data | On the device (`src/store.ts`): IndexedDB, a second copy in localStorage | Free, no server |
| Index photo reading (OCR) | Tesseract.js (`eng`, `hin`), runs **on the phone** | Free (Apache-2.0) |
| 3D student on the front page | One picture + a cut-out of the writing hand, moved by a small WebGL shader (`src/cover/scene.ts`), no 3D library | Picture supplied by the owner: **check its licence before publishing** |
| Android app | Capacitor + Android Studio | Free |
| Hosting | Vercel (static site) | Free tier |

## Copyright and privacy

- The index photo is read **on the phone** and never uploaded or stored.
- Only topic/chapter names plus the student's own notes and links are kept, and only on the student's device.

## Run locally

```powershell
cd frontend
npm install
npm run dev      # http://localhost:5173
```

To open it on your phone, connect it to the same Wi-Fi and go to `http://<PC-IP>:5173`.

## Put it on Vercel

No server, database or environment variable is needed; `frontend/vercel.json` holds the build settings.

- With GitHub: push the project, choose **Add New > Project** on vercel.com, pick the repository and set **Root Directory** to `frontend`.
- Without GitHub: run `npx vercel --prod` inside `frontend`.

Keep the same web address afterwards: a browser stores data per address, so on a new address students start empty.

## Where the data is

- Everything is saved on the device at once; nothing is sent anywhere. Typed notes save by themselves.
- Everything is saved by itself; the app shows no backup buttons (removed at the owner's request). The code to write and read a backup file is still in `src/backup.ts`, not connected to any screen.
- Data is lost only if the student clears the browser's site data or loses the phone; it cannot be brought back then. On iPhone, Safari may also clear a website that was not opened for 7 days, unless it was added to the Home Screen.
- `backend/` is the earlier .NET + SQLite version. The app no longer needs it. If it is running, a device that used it copies its old data over once.

## Install on a phone, and offline

- Android: open the site in Chrome, then the menu > **Install app** / **Add to Home screen**. iPhone: Safari > Share > **Add to Home Screen**.
- `src/sw.js` keeps the app's files on the device, so it opens without internet after the first visit. Reading an index photo still needs internet.
- A new version is loaded on the next opening with internet.

## Android APK (free)

1. Install Android Studio (free).
2. In `frontend`:
   ```powershell
   npm run build
   npm install @capacitor/android
   npx cap add android
   npx cap sync
   npx cap open android    # then Build > Build APK in Android Studio
   ```

## How the planner works

- Today's target = ceil((topics left + topics finished today) / study days left).
- Study days left = days until the exam − "revision-only days".
- The plan is recalculated every time it is opened, so missed topics are spread over the remaining days automatically.
- Topics from different books are mixed round-robin, so each day covers several subjects.
- Topics come up under "Revise today" 1, 7 and 30 days after a topic is first marked "Studied".

## The book interface

- The front page is the closed book with a 3D student on its cover; he looks slowly down and up and keeps writing, by himself. On an upright phone he also sits behind the open book, in the space above it.
- Left page = your lists, right page = details and forms. The head of each page and the button of a form stay put; only the content between them scrolls. A phone shows the same open book with both pages; a topic or a new book opens as a wider sheet on top, and a swipe turns to the next section.
- The light / dark choice is saved on the device; the first visit follows the system setting.
- The streak and study calendar combine a daily log with the dates on the topics.

## MVP limits (known)

- There is no login, so the data stays on one device/browser.
- The first OCR run downloads language data (~2–10 MB) once from a free CDN.
