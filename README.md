# SkillSwap — Peer-to-Peer Skill Exchange Platform

> **Tagline:** Teach What You Know. Learn What You Don't.

## 1. Project Name
**SkillSwap** — Campus Peer-to-Peer Skill Exchange Platform

## 2. Project Overview
SkillSwap is a frontend-only web application designed for college students who want to trade knowledge directly with peers. Instead of watching passive recorded courses, every student acts as both a **teacher** (offering skills they know) and a **learner** (requesting skills they want to acquire).

This application is built strictly with **semantic HTML5, CSS3, and Vanilla JavaScript (ES Modules)**, persists all changes using browser **LocalStorage**, and runs cleanly without any backend server, database, paid API, or frontend framework.

## 3. Problem Statement
College students often have complementary strengths — for example, one student is strong in C++ and Data Structures while another excels in UI/UX Design or Video Editing — yet there is no structured, transparent campus tool to discover mutual matches, coordinate exchange sessions, or encourage balanced participation.

## 4. Objectives
- Provide a clean, responsive peer-to-peer marketplace tailored to students.
- Match compatible students using a **transparent, explainable rule-based algorithm** (no black-box AI).
- Enable full client-side workflows: editing profiles, managing skills, searching/filtering, sending/responding to exchange requests, scheduling sessions, earning virtual credits, tracking badges, and viewing a community leaderboard.
- Keep JavaScript modular, commented, and easy to explain during a college technical viva.

## 5. Features
- **Landing / Home Page:** Hero showcase, live platform statistics, popular skill categories, featured student profiles, 3-step explanation, and credit overview.
- **Personalized Dashboard:** Welcome summary for demo student **Atharva**, profile completion progress bar, credit balance, pending requests, recommended matches, upcoming sessions, skill snapshot, and recent activity.
- **Explore Students:** Live search by name or skill, filters for skills offered, skills wanted, and category, plus sorting by compatibility score, rating, completed exchanges, or name.
- **Find Matches (Smart Matching):** Transparent 100-point compatibility breakdown showing mutual vs. one-way fits, shared availability, and a plain-English match explanation modal.
- **Student Profiles & Editing:** Detailed views with ratings/reviews, earned badges, and an interactive **Edit Profile** modal featuring selectable skill chips, custom skill additions, availability toggles, and form validation.
- **Exchange Requests:** Incoming and Outgoing tabs with statuses (`Pending`, `Accepted`, `Rejected`, `Cancelled`, `Completed`), credit reservation (−5 credits), automatic refund on cancellation, and custom confirmation modals.
- **My Sessions:** Schedule accepted requests with date/time validation, switch between Upcoming and Completed views, mark sessions complete (+10 teaching credit reward), and submit peer reviews that recalculate average ratings.
- **SkillSwap Credits:** Virtual reward system (starting balance of 50 credits, +10 per teaching session completed, −5 per learning request sent, overdraft protection, full transaction ledger).
- **Skill Passport:** Real activity-based achievement badges (`First Exchange`, `Knowledge Sharer`, `Quick Learner`, `Community Contributor`, `Skill Master`, `Trusted Peer`).
- **Leaderboard:** Top 10 community contributors ranked dynamically by sessions taught, lifetime credits earned, and completed exchanges.
- **In-App Notifications & Settings:** Unread alert badge, notification feed modal, LocalStorage size inspection, and a **Reset Demo Data** action.

## 6. Technology Stack
- **HTML5:** Semantic structure (`header`, `nav`, `main`, `aside`, `section`, `article`, `footer`) and accessible dialogs.
- **CSS3:** Custom properties, Flexbox, CSS Grid, responsive breakpoints, subtle compositor transitions, and `prefers-reduced-motion` support.
- **Vanilla JavaScript (ES6 Modules):** Modular files using `const`/`let`, `filter()`, `map()`, `find()`, `sort()`, DOM manipulation, centralized event delegation, and client-side form validation.
- **Browser LocalStorage:** Client-side persistence across page refreshes.

## 7. Folder Structure
```text
SkillSwap/
├── index.html          # Semantic HTML5 shell (Landing page + Workspace)
├── css/
│   ├── style.css       # Design tokens, typography, landing page, forms, modals, toasts
│   ├── dashboard.css   # Sidebar, topbar, dashboard, cards, tables, passport, leaderboard
│   └── responsive.css  # Laptop, tablet, and mobile breakpoints
├── js/
│   ├── data.js         # Seed data (12 student profiles, skill categories, badge rules)
│   ├── storage.js      # LocalStorage load, save, reset, and size helper
│   ├── matching.js     # Rule-based 80/20 compatibility scoring algorithm
│   ├── credits.js      # Credit ledger rules, overdraft checks, and badge evaluator
│   ├── profiles.js     # Explore filtering, Smart Matches, Profiles, Passport, Leaderboard
│   ├── requests.js     # Exchange request creation, validation, refunds, and tabs
│   ├── sessions.js     # Session scheduling, completion rewards, and review submission
│   ├── ui.js           # Safe HTML escaping, avatars, modals, toasts, date formatters
│   └── app.js          # Main controller, routing, landing renderer, event delegation
├── src/
│   └── assets/images/  # Generated hero illustration and student portrait avatars
└── README.md
```

## 8. Instructions to Run Locally
Because SkillSwap uses native ES modules (`<script type="module">`), serve the folder over a local HTTP server (opening `file://` directly blocks ES module imports in modern browsers).

### Option A — Using Node / Vite
```bash
npm install
npm run dev
```
Then open `http://localhost:3000`.

### Option B — Using VS Code Live Server or Python
- Open the folder in VS Code and click **Go Live** on `index.html`, **or**
- Run `python3 -m http.server 8000` in the project directory and visit `http://localhost:8000`.

## 9. How LocalStorage Is Used
All application state is serialized as JSON under a single key:
```text
skillswap_app_state_v1
```
Stored records include:
- Student profiles (including edits made to Atharva's profile and skills)
- Exchange requests and their current statuses
- Scheduled and completed sessions
- Credit balances and transaction history
- Reviews and recalculated average ratings
- In-app notifications

When the page reloads, `loadState()` in `js/storage.js` restores the exact saved snapshot. Clicking **Reset Demo Data** in Settings overwrites the key with fresh defaults from `createInitialState()`.

## 10. Skill Matching Algorithm Explained
The matching engine lives in `js/matching.js` and produces a deterministic **0–100 score** comparing the active user (`A`) with each peer (`B`):

1. **Mutual Skill Compatibility (up to 80 points)**
   - **Direction 1 (`A` teaches what `B` wants):** 0 points if no overlap; otherwise `30` base points + `5` points per additional overlapping skill, capped at `40`.
   - **Direction 2 (`B` teaches what `A` wants):** 0 points if no overlap; otherwise `30` base points + `5` points per additional overlapping skill, capped at `40`.
2. **Availability Compatibility (up to 20 points)**
   - Counts shared time slots (e.g., `Weekday Evenings`, `Weekend Mornings`).
   - Awards `Math.round((sharedSlots / Math.min(A.slots, B.slots)) * 20)`.
3. **Total Score & Explanation**
   - `totalScore = Math.min(100, skillScore + availabilityScore)`
   - Classifies the pairing as **Mutual Exchange**, **One-Way Match**, or **Exploratory Match** and generates a readable explanation listing the exact matched skills and shared times.

## 11. Known Limitations
- **Frontend-Only Demo:** There is no real backend server, cloud database, or WebSocket messaging.
- **No Real Authentication:** The workspace signs in automatically as the demo student **Atharva**.
- **Single-Browser Storage:** Changes saved in `LocalStorage` stay on the current browser and device only.
- **Virtual Credits Only:** SkillSwap credits are symbolic community points and involve no real currency or payments.

## 12. Future Scope
- Add real user authentication and campus email verification with a backend API.
- Persist profiles, requests, and reviews in a shared database across devices.
- Add direct real-time chat inside accepted exchange threads.
- Integrate Google Calendar export (`.ics`) for scheduled sessions.
- Support switching between multiple campus departments or college chapters.
