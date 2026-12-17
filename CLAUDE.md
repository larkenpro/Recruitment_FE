# Claude Code — Project Preferences & Coding Standards

This file stores coding practice preferences for this project. Claude must read and apply everything here before generating any code.

---

## Purpose

Use this file as a persistent reference for all coding decisions in this project. Update it whenever new preferences are established or existing ones change.

---

## General Coding Principles

- Write clean, readable, maintainable code — clarity over cleverness
- Follow existing patterns and conventions already in the codebase before introducing new ones
- Keep components and functions small and focused on a single responsibility
- Avoid over-engineering; solve the problem at hand, not hypothetical future ones
- No unnecessary abstractions, helpers, or wrappers unless reuse is certain

## Comments & Documentation

- Default to no comments — well-named identifiers should speak for themselves
- Only add a comment when the **why** is non-obvious (a workaround, a subtle invariant, a hidden constraint)
- No multi-line comment blocks or explanatory docstrings
- No comments referencing the task, ticket, or caller ("added for X flow", "used by Y")

## TypeScript / JavaScript

- Use TypeScript strictly — avoid `any`; prefer explicit types
- Use functional components and hooks in React; avoid class components
- Prefer `const` over `let`; never use `var`
- Destructure props and objects where it improves clarity
- Keep imports organized: third-party libs first, then internal modules

## React & Frontend

- Use existing UI component library/design system components before building new ones
- Keep state local unless it genuinely needs to be shared
- Avoid prop-drilling more than two levels deep — lift state or use context appropriately
- Do not add loading/error states for scenarios that cannot realistically happen

## Styling

- Follow the existing styling approach used in the project (check surrounding files first)
- Do not mix styling strategies (e.g., don't introduce inline styles if CSS modules or Tailwind is in use)

## Error Handling

- Only validate and handle errors at system boundaries (user input, API calls)
- Do not add defensive error handling for internal code paths that can't fail
- Trust framework and library guarantees

## Testing

- **Always write or update tests when implementing or modifying a feature** — this is non-negotiable
- Place tests under `src/tests/` mirroring the source structure (e.g. `src/tests/api/candidates.test.js` for `src/api/candidates.js`)
- For API modules: test the happy path and the key error cases (4xx, network failure)
- For utility functions: test all branches (e.g. each `errorCode` path in `getErrorMessage`)
- For React components/pages: test user-visible behaviour, not implementation details
- Follow the existing test patterns in `src/tests/` before introducing new ones
- Run the test suite after every change to confirm nothing regressed

## Git & Changes

- Make targeted changes — do not refactor or clean up code outside the scope of the task
- Do not introduce new dependencies unless necessary and discussed
- Never commit secrets, `.env` files, or credentials

## Backend Design / API Shape Changes

When a requested feature changes the backend design and the shape of the API output, work through every step below. This spans both repos: `recruitment/` (backend) and `Recruitment_FE/` (frontend).

0. **Make the change.** e.g. `{ name, roll }` becomes `{ first_name, last_name, roll_no }`.
1. **Backend dependents.** Check every other table, entity, DTO and service that depends on the changed table, and update them too. e.g. reports that showed `name` now show `first_name + last_name`.
2. **Tests.** Write or update tests for steps 0 and 1. Remove any stale tests that relied on the old data shape.
3. **Frontend dependents.** Track down every component that uses data from steps 0 and 1, and update it to read and display the new shape. e.g. tables that showed `name` now show `first_name + last_name`, and anything reading `roll` now expects `roll_no`.

---

*Update this file whenever new preferences are confirmed in conversation.*

---

## Application Overview

Campus recruitment management system for J&J Sourcing. Admins manage colleges, events, positions, and candidates through a protected dashboard. Candidates apply via a public token-based form.

**Tech stack:** React (Vite) + JSX · Ant Design (antd) · @tanstack/react-query · React Router v6 · Axios

**Two API base URLs (set via env vars):**
- `VITE_API_BASE_URL` — authenticated endpoints, used by the axios instance in `src/api/axios.js`
- `VITE_PUBLIC_API_URL` — public endpoints (apply form, resume download), called with plain `axios` (no auth header)

---

## App Entry & Routing (`src/App.jsx`)

Providers wrap in this order: `ConfigProvider` (Ant Design theme; `modal={MODAL_DEFAULTS}` centres every Modal and scrolls a tall one's body inside the window — `Modal.confirm` calls pass `centered: true` themselves, as static calls don't read it) → `QueryClientProvider` → `AuthProvider` → `BrowserRouter`.

Routes:
- `/login` — public, no layout
- `/apply/:token` — public, no layout, candidate application form
- `/candidate` — public, no layout, the candidate's own page (sign in by emailed link)
- `/` — redirects to `/colleges`
- `/colleges`, `/colleges/:id`, `/events`, `/positions`, `/offers`, `/candidates/:id`, `/analytics` — all protected; wrapped in `ProtectedRoute` + `AppLayout`

The `P` shorthand component (`<ProtectedRoute><AppLayout>{children}</AppLayout></ProtectedRoute>`) is used inline on every protected route.

---

## When something goes wrong

- **Crash:** `components/ErrorBoundary` (a class, as React requires) wraps the routes (`RouteBoundary` in `App.jsx`) and, inside the layout, the page, so a render error replaces just the page with "Something went wrong" and **Try again** / **Reload page** while the sidebar keeps working. It resets when the route changes, and on every recovery it empties the query cache (`onReset`), as a crash is often cached bad data that would crash the next page the same way.
- **Server down:** `api/serverStatus.js` watches every response (`watchServer` on the app's axios instance and on plain axios): a request that gets no answer, or a 502/503/504, marks the server down; any answer marks it up. `ServerStatusBanner` (in `App.jsx`) then shows a red bar, checks `GET {VITE_PUBLIC_API_URL}/actuator/health` every 5 s (**Retry now** does it at once) and, when it answers, clears itself and refetches what is on screen. The server's own errors (400, 401, 404, 409, 500) don't count as down.
- **Data that failed to load:** `components/FailedQueriesBar` (top of every page's content) names the queries on screen that failed after their retries and has a **Retry** that refetches just those (`RetryAlert` is the reusable bar). It stays hidden while the server banner is up. The query client retries a failed read twice, and only for no answer or a 5xx; a 401, 404 or validation error fails at once.
- **Sessions:** `AuthProvider` ends the session only when the server rejects the token (a 4xx). When the server is unreachable or failing it keeps the token and asks again every 5 s, so a refresh while the server is down doesn't log you out.

## Auth Flow (`src/context/AuthContext.jsx`, `src/routes/ProtectedRoute.jsx`)

- `AuthProvider` stores `token` and `user` in state; `token` is seeded from `localStorage` on load (defaults to `'dev-token'` if nothing stored).
- `loginUser(data)` saves the token to `localStorage` and updates state.
- `logout()` removes the token from `localStorage` and nulls state.
- `ProtectedRoute` checks `token`: if falsy, redirects to `/login`.
- The axios instance (`src/api/axios.js`) reads `localStorage` on every request and attaches `Authorization: Bearer <token>` — except for `dev-token`, which is sent without a header. On a 401 response, it clears the token and redirects to `/login`. On a 409 `OFFER_CONFLICT` (a change would take candidates with an offer back out of the cleared rounds) it shows who in a popup (`api/offerConflict.jsx`); **Revoke offers and save** sends the same request again with `revokeOffers=true`, **Keep offers** rejects it with "Not saved — their offers were kept". Every caller gets this without handling it.

---

## Layout (`src/components/Layout.jsx`)

Fixed left sidebar (`Sider`, 220px) with:
- "JJ Recruit" brand logo
- Nav menu: Colleges, Positions, Events, Offers, Import, Analytics, User Management, Templates & Defaults (everyone signed in), Audit Log (no candidate list: `/candidates/:id` is reached from event and offer rows)
- Logout button pinned to bottom

Top `Header` shows notification bell (count=0 placeholder) + logged-in username. `Content` area (the scrolling part) renders the active page, then `PageFooter` (`components/PageFooter.jsx`): a small "Recruit · J&J Sourcing" line with 160px of room under it, so the last table or graph can be scrolled clear of the window's bottom edge.

---

## Dates

Every date is shown as **DD/MM/YYYY** (date-times `DD/MM/YYYY HH:mm`; the audit log keeps seconds): `formatDate` / `formatDateTime` and `DATE_FORMAT` in `utils/dates.js`. Date pickers pass `format={DATE_FORMAT}` and send `YYYY-MM-DD` to the API; no native `<input type="date">` (its display follows the browser's locale). Month-only pickers (internship availability) stay "MMMM YYYY". New events (Create Event, and Import's new-event form) start dated today; the event page's "Accepts applications until" defaults to two months after the event's start date, or two months from today when there's no start date or that day has passed (`defaultLinkExpiry`).

## Shared Patterns Across All List Pages

Every list page (Colleges, Events, Positions, Offers) follows the same structure:

1. **Data fetch** via `useQuery` → TanStack React Query
2. **Column filtering** via `useColumnFilter` hook + `FilterBar` component
3. **Mutations** via `useMutation`; on success, `queryClient.invalidateQueries` to refresh the list
4. **Add/Edit** via Ant Design `Modal` + `Form`; `editingCollege` / `editing` state drives create vs. update in one modal

### `useColumnFilter` hook (`src/hooks/useColumnFilter.js`)
Takes `data` (array) and `filterKeys` config. Each key has `{ key, label, getVal, type? }`:
- No `type` → dropdown, exact string match
- `type: 'multi'` → multi-select dropdown, row matches any chosen value (none chosen = no filter)
- `type: 'min'` → numeric, row value ≥ filter
- `type: 'max'` → numeric, row value ≤ filter

An optional third argument sets the starting filters. Returns `{ filteredData, filters, setFilter, removeFilter, optionMap }`; `rowMatches` is the exported predicate.

### `FilterBar` component (`src/components/FilterBar.jsx`)
Renders dropdowns (or number inputs for min/max) from `optionMap`. Active filters shown as removable tags.

---

## Pages

### Colleges (`src/pages/Colleges.jsx`)
- Lists colleges with City / State / Tier / Status columns and a contacts count.
- Contacts modal edits the ordered `contacts` list (name, designation, email, phone) and saves it with `updateCollege`.
- Add and Edit via modal (no delete).
- Filter keys: city, state, tier.
- API: `getColleges`, `createCollege`, `updateCollege` from `src/api/colleges.js`.
- The name links to the college's detail page. Tier/status colours live in `utils/colleges.js`.

### CollegeDetail (`src/pages/CollegeDetail.jsx`, `/colleges/:id`)
- Laid out like EventDetail: college card (tier/status), summary (events, applicants, offers — summed from the event list), contacts card, then every event held there, newest first (upcoming included) with mode, status, positions with their types, applicant and offer counts.
- The year links to `/events/:id` only for users with the EVENTS page. Unknown id → "College not found".
- API: `getCollege`, `getCollegeEvents`.

### Events (`src/pages/Events.jsx`)
- Lists recruitment events. Each event belongs to a college and year.
- Status can be changed inline via a `Select` in the table (UPCOMING → ACTIVE → COMPLETED / CANCELLED).
- **Generate Link** button (only enabled when status = ACTIVE) calls `generateLink(eventId)` → returns a tokenized URL. The URL is stored in local `links` state and a Copy button appears.
- Four action modals per event row:
  - **Positions modal** — lists linked positions with remove (Popconfirm), add more via multi-select.
  - **Candidates modal** — table of candidates who applied; clicking a name navigates to `CandidateDetail`.
- Create Event has no Year field: `recruitmentYear` (the year events are named by, e.g. "IIT Madras 2026") is the required Start Date's year, which defaults to today. Import's new-event form does the same.
- Create Event modal includes the mode (On-campus / Virtual / Hybrid, default On-campus; `utils/eventModes.js`) and position multi-select at creation time. The list shows a Mode column; EventDetail changes it via `updateEventMode`.
- Delete (the bin on a row) asks you to type the college name (`confirmByTyping`) and has an unticked **Also delete the candidates who only applied to this event** box (`deleteEvent(id, deleteCandidates)` → `?deleteCandidates=true`): without it the candidates stay, with it only those in no other event go. The toast says how many.
- Filter keys: college name, year, status, mode.
- API: `src/api/events.js` — `getEvents`, `createEvent`, `updateEventStatus`, `generateLink`, `getEventPositions`, `addEventPositions`, `removeEventPosition`, `getCandidatesByEvent`.

### EventDetail layout
The page leads with the daily work: a one-line header card, then the Pipeline and the selected stage's table. Weight follows how often something is used. A stage's main action is a default-size button, primary when it's the next thing to do (**Shortlist eligible**, or **Pass** once anyone's ticked); table utilities are small (Add candidate, Set interviewer, Columns, Download Excel); destructive or rare ones are small text buttons (Reject pending, Add 100 dummy); and an action with nothing to act on is hidden rather than disabled. While editing scores the toolbar is just Cancel and Save.
- **Table toolbars** (`components/TableToolbar`, `ToolGroup`) group like with like, the same on every table. First row: the stage's main action, then captioned groups set apart by dividers (**Bulk edit**: Shortlist eligible; **Everyone here**: Set interviewer and Reject pending; **Add**: Candidate and the dummy tool), with **Table** (Columns and Download, joined) at the right. Second row: **Filter**, `FilterBar` with a `label`, whose `children` hold the other controls that narrow the rows (a round's status filter, Show ineligible).
- **Header:** college and year, then date · city · tier · mode · candidates. On the right: Status; **Application link** (popover; primary only while the event is ready and nobody has applied, its explanation only while it can't be generated); **Reports** (popover); **Event setup** (drawer).
- **Event setup** drawer tabs: Positions, Screening, General (Mode, and **Reject all pending (N)** under "Close out the event": a confirm listing who'd go where (no Resume decision → Resume Rejected, each round's pending → Fail, at Offer with no decision → Offer Rejected; Hold and WaitList stay) → `rejectPendingInEvent`). The not-ready warning has an **Open setup** button when positions are what's missing.

### EventDetail spreadsheet keys (`components/SheetKeys`, `utils/grid.js`)
The stage panel's tables work like a spreadsheet, as one grid across group tables and pages. A DOM layer around them (key handling in the capture phase, focus on the `td`, `index.css` for the outline), so columns need no changes.
- **Move:** arrows, Tab / Shift+Tab, Home / End, Ctrl+arrow (edge), Ctrl+Home / End (corners), PageUp / PageDown. Down past the last row turns the page. An open dropdown keeps its arrows.
- **Edit:** Enter or F2 opens the cell's control (or follows its link); typing replaces a text field; Delete clears it. In a field, Enter moves down, Tab moves right, up and down leave it, left and right do at the end of the text, Esc returns to the cell. A one-value dropdown's pick returns to the cell.
- **Copy and paste:** Shift+arrows, Shift+click or Ctrl+A select a range; Ctrl+C copies it as tab-separated text (a single cell if no range). Ctrl+V pastes into the text fields below and beside the cell, so while editing scores a column of marks can come straight from Excel; it only reaches fields, never decisions.

### EventDetail reports and pending rejection
The **Reports** popover has the two sheets the team works from, for the whole event (`components/DownloadOfferStatus`, which takes a `label`). Each round table's toolbar has **Reject pending (N)** (N = shortlisted candidates Open or On hold there, `PENDING_STATUSES`; hidden while editing scores or at 0; Popconfirm) → `rejectPendingInRound`. Rejections refetch the pipeline's queries afterwards and go through the offer-conflict popup like other writes.
- **Download Student Sheet** → `exportStudentSheet` with everyone at one stage, chosen in the picker beside it (Resume, each round in pipeline order, Offer — each with its count; Resume: every applicant; a round: everyone who reached it, by that round's fit score; Offer: everyone at Offer), ignoring table filters. The picker starts at the stage selected in the Pipeline and keeps its own choice once one is made (`reportStageKey`).
- **Download Offer Status** → `exportOfferStatus` with everyone at Offer.
The Offer table and the Offers page keep their own Offer Status buttons for filtered rows.

### EventDetail pipeline (`components/PipelineGraph.jsx`, `components/RoundGraphEditor.jsx`, `utils/roundGraph.js`)
- The **Pipeline** card is one React Flow (`@xyflow/react`) graph with a View / Edit rounds switch; it replaced the Pipeline Stages tabs and the old Rounds and Groups tabs.
- **Full screen:** the button in the canvas's controls (`FullscreenButton`, `hooks/useFullscreen.js`), in View, Edit rounds and the Templates page; Esc or the button leaves. Edit takes its toolbar and side panel along. It fullscreens the page with the canvas covering it, since antd's popups render on `<body>` and would be hidden otherwise. In View, clicking a stage or round leaves full screen, as its candidates are listed under the graph.
- **View** (default, read-only): Resume → one node per (position, type) pair the event hires for → the rounds → Offer (`pipelineLayout`; only pair and round arrows are stored). The event page stops at Offer: Joining is handled on the Offers page. Nodes show counts (applicants at Resume, "N pending, N passed, N failed" on each round — pending is open or on hold — and everyone at Offer). Once nodes are measured, the View moves any that overlap (rounds placed close together in the editor grow with their tags and counts) down apart (`spreadOut`) and refits; nothing is saved. Clicking Resume, a round or a later stage lists its candidates under the graph (`selectedStage`): the Resume table, the round's scoring table (status filter, default every status: everyone who reached the round), or the later stage's table. The Offer table's download is **Download Offer Status** (`exportOfferStatus` → `POST /events/{id}/offer-status/xlsx` with the filtered rows' candidate ids in table order): the team's offer-tracker layout, built by the backend. The Resume and round tables and the Offers page also have **Download Excel** (every export is styled like the offer-status sheet by the backend; a Group Discussion round with groups downloads its rows group by group, best fit first within each, with the Group cell merged down them — `mergeColumns`) (`components/DownloadExcel`, `api/exports.js` → `POST /api/v1/exports/xlsx`): the table as laid out — shown columns in order, every filtered row (all pages), cells as displayed via each column's `exportValue` (labels like WaitList, not codes) or `dataIndex` (`tableToSheet` in `utils/columns.js`), headed by its `exportTitle` if it has one (a round's own grade column downloads as "<round> grade"); button-only columns (Resume view, Details) are `noExport`; a GD round with groups adds a Group column first. File and sheet are named `<College Year> - <stage>` / `Offers`. Every stage table also has a **Columns** button (`components/ColumnPicker`, `useColumnChoice`; order helpers in `utils/columns.js`) to choose its visible columns and their order — drag a header, or a row of the list, and it lands before or after the target wherever the accent line shows (native drag and drop; the list's handle also moves it with the up/down arrow keys); a newly shown column goes last — remembered per browser in localStorage `tableColumns.v3` by table as `{ shown, seen }` — `seen` is every column the table had when saved, so a default column added later still appears for people with a saved layout (`resolveChoice`) (`stage:Resume`, `round:<id>`, `stage:Offer`). Round tables lead with **Round Decision** (the round's Pass / Fail / On Hold, set right on the row); at a split round (the Only for rounds it leads into give someone there a track to choose) **Next tracks** follows it: a multi-select of every pair the event hires for, their preferences first, in their pair colours, with the candidate's preference number beside each (`rankOfPair`; `-` if unranked, so someone who forgot to tick a position can still be sent down its track) and pairs no later round is for greyed out (`leadsTo`) — locked until their Round Decision is Pass — pick one or several (they then take each track's rounds; passing the last round of any one moves them to Offer) — showing "top preference" until a recruiter picks, or "No next track" if none of their preferences lead on (clear the picks to go back) — `pickRoundTracks`, saved on each change. They default to Round Decision, Next track, Name, Roll No, Grade, a grade column per earlier round (`roundsBefore`: every round with arrows into this one), Interviewer, **Interviewer Comments** and **Panel Comments** (a result keeps both in its one `comments` string, joined by `COMMENT_SEPARATOR` = `$#$%` in `utils/comments.js`: text before it is the interviewer's, after it the panel's, and a comment with no separator is all interviewer's; Edit details gives each its own box and joins them on save, and the candidate page's round cards and score form do the same); the candidate fields and — on a last round — **Overall Rounds Decision** (the Rounds stage decision) are off by default. The candidate fields (Name, Roll No, Email, Phone, Branch, Batch, UG CGPA, Preferences, Backlogs, Resume view, Details edit) are one shared set from `useCandidateColumns` (`components/CandidateColumns.jsx`, which also owns the resume viewer and the application editor their buttons open, and `addCandidate`), offered in every stage table and on the Offers page. The Resume table leads with **Decision** (the Resume shortlist decision) and defaults to Decision, Name, Roll No, Branch, UG CGPA, Backlogs, Resume (view); Email, Phone, Batch, Preferences and Details (edit) are off by default. The Offer table leads with **Offer Status** (the Offer decision) and defaults to Offer Status, **Offer Response**, Name, Roll No, Branch, Offered position. Offer Response (`OfferResponseCell`) is whether a Shortlisted candidate took the offer — Accepted / Rejected / No Information — stored in the offer record's `status` (`utils/offers.js`; null = No Information) and saved on pick; other rows show —. The Offer table has the same **Offered position** dropdown as the Offers page (`OfferedPositionCell`), shown only to users with the CANDIDATES page since offer records live under `/api/v1/candidates`. Pair nodes aren't clickable.
- **Setting decisions:** each row's Round Decision is a dropdown that saves on pick (`setRoundDecisions` for that one candidate, so score and comments stay; clearing back to Pending is done in **Edit details**). Above the table (and its group cards) the decision bar handles several at once: it says to tick candidates, has **Select all N** and **Clear**, and **Set them to: Pass / Fail / On Hold** (disabled until someone's ticked; Popconfirm) → `setRoundDecisions`, all or nothing. Beside it, **Grade them** is a dropdown of the grades (`GRADES`; confirm first) → `setRoundGrades`: each ticked candidate gets that grade and its score, with Fail for Out and Pass for the other grades. Ticks are per round, kept across pages and shared between group tables; someone ticked then filtered out isn't included. The bar and checkboxes are off while editing scores.
- Group Discussion and Interview round tables have an interviewer box with **Set for all (N)** (`setRoundInterviewer`; N = everyone who reached the round, not just the filtered rows; hidden while editing scores). Each discussion group card shows its INTERVIEWER (the name its members share, "Different interviewers", or "Not set") and the group's Edit dialog sets it for the group — only when changed, so renaming a group never overwrites per-person interviewers.
- A **Group Discussion** round's panel has Scores and Groups tabs. Groups belong to that round (`getGroups(eventId, roundId)` etc.): generate groups from the candidates who reached it by a strategy (`GROUP_STRATEGIES` in EventDetail: Random, Same preferences — same set of pairs, order ignored, up to a max per group — Same branch, Mixed branches, Balanced by fit score, Similar fit score; the box asks for a number of groups or, for the two "same" ones, the max per group, and a hint line explains the choice), drag members between groups (or the group-number picker on each row), rename / set a topic. Each GD round's groups are separate.
- **Edit rounds**: drag from a pair to the round its candidates start at, and from a round to the round passing it unlocks; candidates take every round reachable from their pairs. Add round / select + Delete / **Clear arrows** (removes every arrow, to redraw from scratch); the side panel edits the selected round's name, type, **Maximum marks** (what its scores are out of, 1–999, a new round starting at the Templates & Defaults page's value — 10 unless changed; the node shows "Out of N"; round tables title their score columns "(out of N)" and cap the score input at it, as does the candidate page's score form) and **Only for**. Each round already takes only the pairs its arrows bring in — a pair's own arrow, or whoever can be at the round it comes from (`roundPairs`: `inherited`, then `effective` after Only for) — so Only for offers just those and narrows them further, letting tracks that met at a shared round split again (empty = everyone who arrives). Each pair gets a colour (`pairColors`, in pair order: its node's outline). An arrow carrying one pair's candidates is drawn in its colour, several into a round whose Only for limits them dashed grey, others plain (`arrowStyle`/`colorEdges`), in the View too. A round open to fewer than every pair shows a coloured "… only" tag per pair: solid when its Only for set it, dashed when inherited from its arrows. A round whose Only for no arriving pair matches (e.g. its position was removed from the event) shows a red "No position takes this round" tag, and the dropdown lists the removed one as "Removed position" so it can be taken out — saving refuses it. Arrows into a pair or that would close a loop are refused while dragging (`createsCycle`). Nothing is stored until **Save rounds**, which sends the whole canvas (`saveRoundGraph`; new rounds carry a temporary `key`, pair arrows start from `pair:<positionId>:<typeId>`); **Discard changes** reverts to the saved graph, and leaving Edit with unsaved changes asks first. Removing a round that has results asks first. **Apply template** (dropdown) replaces the canvas with a saved template (there's no built-in one), via `fitTemplate`: only rounds (their Only for kept where the event hires for those pairs) and the arrows between them, never arrows from pairs, so you then draw where each position starts; it's unsaved until Save rounds. **Save as template** stores the canvas's rounds and round-to-round arrows (not arrows from pairs) under a name, shared with every user (`/round-graph-templates`); the bin icon in the dropdown deletes one for everyone.
- Every table on the page (Resume, each round — per group too — and Offer) starts its filter bar with **Search Candidate** (`CANDIDATE_SEARCH`, a `type: 'text'` filter key): case-insensitive match on name, roll number, email or phone, applied with the other filters, so the Excel / Offer Status downloads follow it.
- Who has reached which round comes from the backend (`getRoundProgress`; statuses `NOT_APPLICABLE`/`LOCKED`/`OPEN`/`PASS`/`FAIL`/`ON_HOLD`). Recording a result moves the Rounds stage on the backend; no follow-up stage call. Rounds with no arrow out show the manual Rounds Decision column.
- API: `getRoundGraph`, `saveRoundGraph`, `getRoundProgress`, `getEventRoundResults`.

### EventDetail admin entry (`components/EventApplicationModal.jsx`)
- Resume tab: **Add Candidate** opens the modal (contact details, academic details, preference ranker over the event's open pairs, required admin consent checkbox) → `addEventApplication`. A 409 means they already applied.
- Each row's **Edit** opens the same modal pre-filled from that application (email read-only, no consent) → `updateEventApplication`.
- **Add 100 Dummy Candidates** (beside Add Candidate, shown only when `user.canUseTestTools` — a role with "Can use testing tools", e.g. the seeded **Testing** role; ADMIN alone doesn't have it) → `addDummyCandidates` → `POST /events/{id}/dummy-candidates`. The event needs positions first. Every combination of the event's pairs and every kind of score (borderline, below each cut-off, diploma, missing marks, backlogs, other batch) is included.

### EventDetail screening (`components/ScreeningSettings.jsx`, `utils/screening.js`)
- Event setup's **Screening** tab edits `event.screening` → `updateEventScreening`: minimum 10th / 12th-or-Diploma / CGPA, maximum active backlogs (`arrears`) and total backlogs (`backlogs`), batch, allowed branches (tags over `BRANCH_OPTIONS` plus applicants' branches; empty = all), and the fit-score weights (default 0.1 / 0.1 / 2 since V56). An empty field is off. A live line counts how many applicants the unsaved values pass.
- **Enforced on entry:** the backend refuses anyone failing them (400 with the reasons, shown by each form; `Screening.ineligibleReasons` is the same rules as `screen`, change both). Import rows that fail go to the failure workbook. An admin's edit of an existing application and the dummy candidates aren't refused, so the Eligibility tag below still matters.
- `screen(application, screening)` → `{ eligible, reasons, score }`; `fitScore(a, screening, rounds)` = weighted average, out of 100, of 10th/100, 12th/100 (diploma when 12th is blank) and CGPA/10 — a missing mark counting 0 — plus each given round's score / its maximum marks, weighted by `screening.roundWeights[roundId]` (default 1, `DEFAULT_ROUND_WEIGHT`); rounds without a score are left out. The Screening tab also lists a weight box per round (empty = 1, not stored).
- **Fit Score in every table**, best first (`fitScoreUpTo` / `fitScoreColumn` in EventDetail): Resume — marks only; a round's table (per group too) — that round plus every round before it (`roundsBefore`); Offer — every round.
- The Resume table is sorted best Fit Score first, with **Fit Score** (sortable) and **Eligibility** (tag; reasons on hover, and in the Excel cell) columns shown by default. Ineligible candidates are hidden until **Show ineligible (N)** is switched on; **Shortlist eligible (N)** (confirm) shortlists at Resume every eligible candidate with no Resume decision yet — a Hold or Reject set by hand stays — through `decideStage` (`hooks/useStageDecision.js`, the same steps as the Decision dropdown, so Rounds is started), one candidate at a time.

**Grade** (`GRADES`, `gradeLabel` in `utils/roundGraph.js`): a candidate's grade in a round is picked by name — Excellent / Very Good / Good / Not Bad / Out — in the round table's Edit details and the candidate page's score modal, sent as `grade`. The names are all that shows; the number behind each is the Defaults page's percentage of the round's maximum marks, stored by the backend as the score, and only appears in the optional **Score (out of N)** columns (`scoreValue`, and one per earlier round; off by default, switched on from Columns). The grade decides the round: **Out** gives no score and Fail, every other grade Pass (the Result field follows the dropdown, and can be changed afterwards). Results scored before grades existed were given the nearest grade by V64 (never Out), so they show by name too; the candidate comparison on Analytics shows names as well.

### Positions (`src/pages/Positions.jsx`)
- CRUD for job positions (title, department, job description — required, sent to colleges in automated emails; the table flags positions without one as "Missing"). One row per title — the type (Internship / FTE / Intern-to-FTE) is chosen per event on EventDetail, not here.
- Delete with Popconfirm. It is a soft delete: events that used the position still list it, tagged "No longer exists" (`deleted` on the position); `eventPairs` leaves it out so apply forms don't offer it.
- JD PDF column: Upload / Replace (PDF only), the file name opens it in a new tab (fetched as a blob — the endpoint needs the JWT), and a remove button.
- Filter keys: department.
- API: `src/api/positions.js` — `getPositions`, `createPosition`, `updatePosition`, `deletePosition`, `uploadPositionJd`, `getPositionJd`, `deletePositionJd`.

### Offers (`src/pages/Offers.jsx`, `/offers`, CANDIDATES page)
- Everyone who reached the Offer stage, whatever its decision, across all colleges and events (`getOffers` → `GET /api/v1/candidates/offers`), one row per (event, candidate): college, event year (links to the event with the EVENTS page), branch, batch, an **Offered position** dropdown (`OfferedPositionCell` in `components/OfferPairSelect`: every pair the event hires for, the candidate's preference rank beside each — `-` if unranked — ranked first; saving resends the rest of the offer since the PUT replaces it), with **Offer Status** first (the Offer decision — Shortlisted / WaitList / Rejected — pinned left with Name) and a Joining decision select once reached — `useStageDecision`, so Shortlisted at Offer opens Joining.
- Configurable like the event page's Offer table (`useColumnChoice`, table key `offers`): the same columns and defaults (Offer Status, Offer Response, Name, Roll No, Branch, Offered position), plus College, Event and Joining, off by default.
- Filter keys: name, college, branch, batch, current stage, Offer Status — a multi-select (`type: 'multi'`) that starts at Shortlisted + WaitList (`useColumnFilter`'s `initialFilters`); clearing it shows everyone at Offer, undecided included.
- **One table per recruitment year**, newest first; the filters and Columns at the top apply to all of them. Each year has **Download Offer Status** (`components/DownloadOfferStatus`, `exportOffersStatus` → `POST /candidates/offers/status/xlsx` with that table's rows) — the same offer-tracker sheet as an event's Offer table, which uses the same button. There's no plain Download Excel here, as on the event's Offer table.

### CandidateDetail (`src/pages/CandidateDetail.jsx`)
The most complex page. Displays a 3-column top row + two tabbed sections.

**Top row cards:**
1. Profile card — avatar initial, name, college, contact details
2. Pipeline Status card — current stage + `Steps` progress through `PIPELINE_STAGES`; if candidate has multiple events, a `Select` switches between them
3. Academic Snapshot card — CGPA, marks, backlogs **as submitted for the selected event** (falls back to the profile when there's no application)

**Pipeline stages (ordered):** Resume → Rounds → Offer → Joining (`PIPELINE_STAGES` in `hooks/useStageDecision.js`; the app stops at Joining — the backend still accepts 6 Month Review / 12 Month Retained / Exit, but nothing in the UI reads or starts them)

**Candidate Information tabs:**
- Personal Info — `Descriptions` table
- Academic — `Descriptions` table
- Personal Info / Academic / Preferences read the selected event's application (`getCandidateApplications`); Preferences use the same `PreferenceRanker` as the admin modal (`rankedWithChosenFirst`: the application's pairs first, then the event's other open pairs unticked, pairs the event dropped left out), so they can be added, removed and reordered; saved via `updateCandidateApplication`. The Offer form's Offered Position uses the same `OfferPairSelect` as the Offers page (the event's pairs, with this application's ranks), and its Offer Response the same Accepted / Rejected / No Information choices.

**Recruitment Pipeline tabs** (tabs are added dynamically — only visible if that stage has been reached):
- **Resume** — shows uploaded resume with download button; "Begin Resume Review" triggers stage start; decision radio (SHORTLISTED / HOLD / REJECTED)
- **Rounds** — per-round cards in graph order (`order`), locked when the API says `LOCKED`, rounds on another position's track (`NOT_APPLICABLE`) hidden; each has score, result, interviewer, comments; Edit Score modal
- **Offer** — offer form + decision radio; **Joining** — placeholder + decision radio
- **Stage History** — `Timeline` of all stage transitions across all events

**Stage decision logic:**
- `stageDecision(stageName)` renders decision controls only for the current active stage; completed stages show a static tag.
- Setting status to SHORTLISTED auto-advances to the next stage via `addStageEntry`.

API calls in this page: `getCandidate`, `getCandidateApplications`, `updateCandidateApplication`, `getCandidateResume`, `getCandidateRoundResults`, `getCandidateStageHistory`, `updateRoundResult`, `addStageEntry`, `updateStageStatus`, `getOffer`, `upsertOffer`, `getEventPositions`.

### PublicApply (`src/pages/PublicApply.jsx`)
Token-based public form — no auth required. **Only for new candidates.**

- On load, validates the token via `getApplyForm(token)` and fetches the event's (position, type) pairs with `getPublicEventPositions` (plain axios). An event that isn't ACTIVE shows "Applications Closed" instead of the form.
- 3-step wizard: Personal Info → Academic Details (`components/AcademicFields`, including the required Year of Graduation / batch, 10th %, 12th %, UG CGPA and active / total backlogs — `requireCore`, which the admin entry form turns off) → Preferences (`components/PreferenceRanker`: tick pairs and rank them; sent as `preferences[]` = `"positionId:typeId"`).
- Leaving step 0 calls `checkApplication(token, { email, rollNo })`. If they're already a candidate, a modal says "A candidate with this email/roll number already exists" with **[Cancel]** / **[Send me a link]** — the link goes to the masked email on file (`requestSignInLink`) and leads to the candidate page. A 409 from submit shows the same modal.
- `screen` against the event's criteria (`event.screening` from `getApplyForm`) stops the wizard with a warning listing the reasons: leaving step 0 checks the branch, leaving step 1 everything. The backend refuses the same on submit.
- At least one pair must be ticked: a submit without one (even if other fields also fail) shows "Tick at least one position you want to apply for." under the ranker and scrolls to it; it clears once one is ticked.
- The GitHub Link field only shows once the candidate ticks a position in the **IT** department (`hasItPosition` in `utils/preferences.js`, case/space-insensitive; department is free text, so "Information Technology" doesn't count). The admin modal and the candidate profile always show it.
- Internship Availability likewise only shows once a ticked pair's type is Internship or Intern-to-FTE (`hasInternship`), here and in the candidate page's apply/edit form; unticking drops the value (`preserve={false}`), so the application saves none. The admin modal always shows it. It is free text (`InternshipAvailabilityField` in `AcademicFields`, a textarea with "Type in under 100 words", `maxWordsRule(100)` and a 1000-character cap; the column is `VARCHAR(1000)` since V65) — older applications keep their "June-2026 to August-2026" text.
- **Which optional fields show:** the event page's Application link popover has **Optional fields on the form** checkboxes, all ticked to start (`OPTIONAL_APPLY_FIELDS` in `utils/applyFields.js`). They only choose which optional fields the form shows; a shown field stays optional, an unticked one is left off. The backend doesn't store the choice: the copied link carries it as `?fields=githubLink,keamRank` (`linkShowing`; with every box ticked the link has no parameter), and the form shows just those (`shownFields`; no parameter = all of them, as links made before the choice did; `AcademicFields`' `shown` prop). Only this form reads it — the candidate page's apply form and the admin modal show everything. GitHub and Internship Availability are still only shown when a ticked position calls for them. Each step validates all its fields before moving on.
- Form values go through `academicPayload` (`utils/academic.js`) before submit.
- `components/ConsentField` (required checkbox: information may be used for recruitment) sits above Submit; the candidate page's "Apply to …" form uses it too. CandidateDetail shows when consent was given.
- "Fill Test Data" buttons are `DevOnly`.

### CandidatePortal (`src/pages/CandidatePortal.jsx`)
The candidate's own page at `/candidate?token=…&apply=…`.

- `?token=` (from the emailed link) is swapped for a session token (`createCandidateSession`), kept in `sessionStorage` and stripped from the URL. No session → email box that asks for a sign-in link. A 401 signs them out.
- Shows: **Apply to {event}** when the link carried an apply token for an event they haven't applied to (pre-filled from the profile); one card per application — editable while the event is ACTIVE, read-only otherwise; contact details; resume upload.
- API: `src/api/portal.js` — plain axios + `X-Candidate-Token`, never the admin instance.

### ImportCandidates (`src/pages/ImportCandidates.jsx`, `/import`, CANDIDATES page)
Steps: Upload → Map columns → Event (position type, existing or new event) → **Review** → Import. Map columns is pre-filled by `guessMapping` (`api/imports.js`): each header is scored against every field's name and a list of aliases ("Reg. No.", "Mobile Number", "Department" …) ignoring case and punctuation — 1 for the same words, 0.8–1 when the header starts with or (5+ letters) contains the name, scaled by how much of the header it is, else bigram similarity — and a field goes to its best-scoring column, a column to one field, nothing under 0.8. It's only a pre-fill: every dropdown stays editable, and a tag counts the columns mapped. Add a new alias to `ALIASES` when a sheet names a field in a way it misses. Review scans the sheet with `validateImport` (`POST /imports/validate`, which writes nothing) as it opens and shows every row in an editable table inside `SheetKeys` (arrows, Tab, Enter, copy/paste like the event page): failed rows are tinted with their reason in the Check column and the cell a reason names gets the red input status (`isBadCell`). Edit the cells, press **Rescan** — an edited row reads "Edited — rescan" until then — and **Continue to import** unlocks only when the latest scan covers the current rows and none failed. **Download errors (.xlsx)** is the failure workbook of the last scan. Every scan lowercases and trims the mapped email column (`lowercaseColumn`), so imported emails are always lowercase, and keeps only digits and the decimal point in the numeric columns (`stripNonNumeric` over `NUMERIC_FIELDS`, a leading minus kept; the backend does the same when it reads them), so "95%" shows as 95 and "No Diploma" as blank. The grid is built like the event tables: `TableToolbar` (Check / Rows / Filter groups; **Columns** picker `useColumnChoice` key `import:review`, and **Download Excel** `DownloadExcel` of the shown columns and filtered rows), page-size selector (10 / 25 / 50 / 100) with a total, a search box over every cell, an **Errors only** switch, and drag-to-resize column widths (`components/ResizableHeader`: `useResizableColumns` wraps a table's columns — it keeps the column picker's header drag — and the Table takes its `components` with `tableLayout="fixed"`; only this grid uses it so far). The grid is the uploaded workbook: every column (blank unused ones left out), mapped ones titled `→ target`, with **Add row** and a delete button per row (confirms). **Position matcher** (`components/PositionMatcher`, `unmatchedPositions` / `closestPositions` / `remapPosition` in `api/imports.js`): every scan first tidies the positions cell (`tidyPositions`: `;` and line breaks also separate titles, a repeated title is kept once) and then fuzzy-matches (`autoMatchPositions`, bigram Dice from `utils/similarity`): an unmatched title that is ≥ 0.85 similar to exactly one position (≥ 0.1 clear of the runner-up) and isn't merely a longer or shorter version of it ("Senior Data Analyst" vs "Data Analyst") is rewritten to that position in every row and listed in a dismissible notice. Whatever is left — titles that match no existing position (the backend matches on trim + lowercase only) — is listed with a "Use ‘X’" suggestion (`utils/similarity`) and a dropdown to map to an existing position, which rewrites that spelling in every row, or **Create as a new position** (kept as typed, created at import with a placeholder department; disabled for an existing event, where a created position wouldn't be on the event). **Continue to import** also waits until every unmatched title is resolved. Import then makes one `POST /imports/run` call (`runImport`), which is all or nothing on the server: if any row fails — validation or a database error — the whole import is rolled back (the new event and created positions too), the page says so and lists the row that stopped it with **Download failed rows (.xlsx)**, and **Run again** retries once it's fixed. There is no per-batch progress.

### User Management (`src/pages/UserManagement.jsx`, `/users`)
Users and Roles tabs. For a user with `canClearData` the tab bar also shows **Clear All Candidates**, **Clear All Events** and **Clear All Data** (`ClearButton`, `api/users.js` → `DELETE /admin/candidates`, `/admin/events`, `/admin/data`): each asks for confirmation by typing CLEAR, says what it deletes and what it keeps, and empties the query cache on success. Candidates keeps events, colleges and positions; Events keeps candidates, colleges and positions; Data keeps only users and roles. Nothing can be undone, and none has a test against the dev backend, as it would wipe it.

### Templates & Defaults (`src/pages/TemplatesDefaults.jsx`, `/templates`, anyone signed in)
- **Round templates** tab: every saved template, plus **New template** (there's no built-in one). Each opens on the same canvas as an event's rounds (`RoundGraphEditor` with `template`: no position nodes, no "results will be deleted" warning, Only for keys shown as "A position from the original event", **Save template** → `saveGraph` → `createRoundGraphTemplate` / `updateRoundGraphTemplate`). Rename (name box + Rename) and Delete template; leaving with unsaved changes asks first.
- **Defaults** tab: what new events start with (eligibility criteria and 10th / 12th / CGPA weights) and new rounds (maximum marks, fit-score weight), plus the **Round grades** percentages (Excellent / Very Good / Good / Not Bad; the only place they show, and applied to every round when a grade is saved, not copied per event) → `updateDefaults` (`api/defaults.js`). `useDefaults()` (`hooks/useDefaults.js`, query key `defaults`) gives them to the round editor: a new round starts at the default maximum marks, and a round with none set shows it ("Out of N") and is sent as `maxScore: null` for the backend to fill in.

### Analytics (`src/pages/Analytics.jsx`)
- Reads from the shared `['candidates']` query key (same cache as Candidates page).
- Passes data through `computeAnalytics` (`src/utils/analyticsHelpers.js`) via `useMemo`.
- Displays: total candidates, avg UG CGPA, avg 10th mark, active/total backlog counts.
- Charts (Recharts): candidates by branch (horizontal bar), position preferences (horizontal bar), candidates by college (horizontal bar), job location preference (pie chart).
- The position preference table is fed from `getAllApplications` (`/analytics/applications`), since preferences belong to applications.

---

## API Layer (`src/api/`)

| File | Base | Key exports |
|---|---|---|
| `axios.js` | `VITE_API_BASE_URL` | Default axios instance with auth interceptor |
| `candidates.js` | mix | All candidate CRUD + per-event applications + stages + resume + exit + public apply/check |
| `portal.js` | public + candidate session | Candidate page: sign-in link, session, own page, profile/application edits, resume |
| `colleges.js` | authenticated | `getColleges`, `getCollege`, `getCollegeEvents`, `createCollege`, `updateCollege` |
| `events.js` | authenticated | Events CRUD + rounds + positions + link generation |
| `positions.js` | authenticated | `getPositions`, `createPosition`, `updatePosition`, `deletePosition`, `uploadPositionJd`, `getPositionJd`, `deletePositionJd` |

Public endpoints in `candidates.js` use plain `axios` directly (not the instance) to bypass the auth interceptor.
