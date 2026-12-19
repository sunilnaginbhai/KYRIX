# KYRIX

KYRIX helps students decide what to study next. Add notes, choose the days you have available and review a one- or two-week plan. Use the tutor to turn selected materials into notes, flashcards and practice quizzes.

![KYRIX study dashboard](./screenshots/desktop-overview.png)

## Try a study session

1. Create a notebook called **Data Structures** and add a text file with three topics on separate lines — BFS, DFS and shortest paths.
2. Select three study days and a 30-minute session length. Choose **Auto schedule** to try the planner without an AI key.
3. Review the proposed sessions, move one to a different time and mark a task complete.

[See the tutor](./screenshots/desktop-tutor.png) · [View the study flow test](./tests/study-flow.cjs)

## How streamed plans work

The [stream reader](./backend/src/records.js) buffers partial objects across chunks and tracks escaped quotes. If a response ends halfway through an object, it reports an error so an incomplete record can be rejected.

Run `node --test tests/records.test.mjs` to check every split point in a sample response, including escaped quotes and nested objects. This check requires only Node.js.

## Requirements

Use Node.js 22.12+ or 24, npm and local MongoDB. No Docker required.

## Local setup

Run `npm ci` from the project root. If missing, copy `backend/.env.example` to `backend/.env`. Run `npm run dev` and visit http://localhost:5173. Vite proxies /api to Express on port 4000.

For a compiled app run `npm run build` followed by `npm start` and open http://localhost:4000. Only run one API server per port.

## Separate Render services

The frontend can be deployed as a Render Static Site and the backend as a Render Web Service. Leave **Root Directory** blank for both so npm uses the workspace lockfile.

- Backend Web Service: build with `npm ci && npm run build -w backend`; start with `npm start -w backend`. Set `FRONTEND_ORIGIN` to the exact public frontend origin, such as `https://kyrix-frontend.onrender.com`, plus the backend environment variables below.
- Frontend Static Site: build with `npm ci && npm run build -w frontend`; publish `frontend/dist`. Set `VITE_API_URL` to the backend origin, such as `https://kyrix-api.onrender.com`, without a trailing slash. This variable is used at build time, so redeploy after changing it.

Use the actual Render service URLs in both settings. The frontend sends authenticated API requests to the backend, which allows only the configured frontend origin.

## Connect Groq

Create a key at https://console.groq.com/keys and paste it after `GROQ_API_KEY=` in `backend/.env`. Development mode watches backend/.env. Restart the API after changes when using npm start. Keep the key out of browser code and version control. The default model is `openai/gpt-oss-20b`. Change GROQ_MODEL if needed. If GROQ_API_KEY is blank, the server can use AI_ENDPOINT, AI_MODEL and AI_KEY for another compatible endpoint.

The AI provider receives the prompt, notebook name, preferred language and up to 3,000 characters each from four selected materials. Plan generation includes available time slots. Tutor requests include up to five recent exchanges. The server forwards generated text or validated plan and flashcard items as they arrive. Incomplete output stays out of the saved workspace.

## First visit

1. Describe a goal, optionally name a notebook and attach study materials. Text PDFs, TXT and Markdown are supported. The browser extracts up to 20,000 characters per file and reads at most the first 30 pages of a PDF. Scanned pages need OCR before upload.
2. Pick one or two weeks, study days, minutes per session and a preferred time. The planner finds one available slot per selected day around existing events. Check the proposed dates and tasks before saving.
3. Choose **Create with AI**, **Auto schedule** or **Manual**. Without a provider, Auto schedule builds a local plan from the goal and short lines in the materials. It does not contact an AI service. Manual mode lets you write individual tasks.
4. Follow the optional workspace tour. You can replay it using **Take a tour** in the sidebar.

## Workspace

- Edit the goal, add tasks, open any milestone to reschedule it or mark it done. Plan edits are saved to the signed-in workspace.
- Use the tutor sidebar to switch notebooks, manage materials, start a plan, draft notes or generate flashcards. A quiz needs at least two distinct answers in a notebook.
- In-app reminders come from the schedule. Dates follow the browser locale. The interface is in English. The original HTML at the project root is a standalone reference.

## Routes

- `/` Overview
- `/books` My Notebooks
- `/plan` Study Planner
- `/calendar` Calendar
- `/sources` My Sources
- `/study` AI Tutor
- `/flashcards` Flashcards
- `/quizzes` Practice Quizzes
- `/revision` Revision Center
- `/progress` Progress Analytics
- `/wellbeing` Wellbeing
- `/notifications` Notifications
- `/settings` Settings

Routes can be opened directly and survive reloads. Unknown paths return to `/`.

Edit frontend/src and rebuild. Generated dist files are overwritten during builds.

Workspace updates are versioned and limited to 4 MB JSON. Each upload is limited to 10 MB. Set a long random SESSION_SECRET to preserve sessions between restarts. Production mode requires this secret and expects HTTPS behind one trusted proxy. Use a private MongoDB database.

## Browser check

After building, run `node tests/study-flow.cjs` with Chrome and local MongoDB running. This check uses ports 4458 and 4459, a temporary database and a local tutor endpoint. It covers registration, tour navigation, manual and local scheduling, PDF and TXT extraction, streamed plans, notes and cards, tutor context, quiz results, reload and mobile layouts. The local provider makes no external AI calls. Set CAPTURE=1 to save screenshots during the test.

## Mobile interface

At widths up to 850 px, the workspace uses a bottom tab bar, compact agenda and week/month calendar. Use the palette button in Books to choose a color for each notebook. Tap the notebook title in Tutor to open its drawer.

Run `node tests/mobile.cjs` after building to check touch layouts at 320, 390 and 430 px. This test serves the built frontend with an isolated example workspace and does not use your account or API key. Set `CAPTURE=mobile-` to refresh mobile screenshots.
## screenshots
   ## Home:
   
<img width="1832" height="955" alt="image" src="https://github.com/user-attachments/assets/f72f3c07-7e55-45fd-95d7-b1dcfd6915fb" />

   ## AI:
   
<img width="1840" height="954" alt="image" src="https://github.com/user-attachments/assets/957a2353-9090-450e-915f-d9a78a6416a5" />

   ## Progress Analytics:
   
<img width="1827" height="947" alt="image" src="https://github.com/user-attachments/assets/e348525d-98a7-4a37-83f5-1edc4d4e7838" />
  
   ## Wellbeing:
   
<img width="1847" height="957" alt="image" src="https://github.com/user-attachments/assets/d63db84e-d5b6-43f8-8be5-a5c37cbcaa46" />
  
  ## Mobile:
  
<img width="390" height="844" alt="mobile-Djp8n94n" src="https://github.com/user-attachments/assets/900597ba-d44e-4a10-af06-f9a5ecb6d8cf" />



