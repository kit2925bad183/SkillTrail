# SkillTrail 3.5.1 · KIT Coimbatore

**[Deploy the existing GitHub repository to Vercel](DEPLOY.md)** · [Seven role links](DEPLOY.md#share-the-seven-role-links) · [Render guide](RENDER.md)

[![Import on Vercel](https://vercel.com/button)](https://vercel.com/new)

Select **kit2925bad183/SkillTrail** from your GitHub repositories and use **main**. Moving from Render? Keep the existing Supabase project and original keys. Follow the [migration checklist](DEPLOY.md#move-from-render-to-vercel) before deploying.

Open the production homepage for students. The original owner can copy each private role link from **Sign-in links** after [first administrator setup](RENDER.md#3-open-the-administrator-dashboard). The [role table](DEPLOY.md#share-the-seven-role-links) explains who receives each address.

## Install SkillTrail

Open your usual portal on your own device. Students can use the homepage. Staff and class representatives should use the private link for their role. On the opening screen or below the sign-in form, choose **Install app**. After signing in, use **Settings → Install SkillTrail** instead.

- In Chrome or Edge, confirm the install prompt. If it is unavailable, the button shows instructions for your browser.
- On iPhone or iPad, open the portal in Safari, tap **Share → Add to Home Screen**, enable **Open as Web App** if shown and tap **Add**.
- The installed app opens the same role portal. It still checks your session and may ask you to sign in. Treat the installed shortcut like your private role link. No installer is offered on the owner setup screen or in the sample tour.

Installation requires HTTPS or loopback. Notifications remain optional. Open your usual portal online once and let it finish loading. On supported browsers, later visits can show the launch screen while the server wakes up, even without installing the app. The service worker checks and caches only the shared public HTML, scripts, styles, fonts and logos for the current release. It never saves private portal URLs, account responses or campus records, and it never retries form submissions. Sign-in and dashboard data require an internet connection. Offline visits can show a reconnect screen.

The SkillTrail ribbon logo, paper plane and animated lettering appear while the portal connects each time you open or refresh the website or launch the installed app from scratch. Tap anywhere or press Escape to skip it. Reduced motion skips it automatically. Your current session opens your dashboard or the page you linked to. Otherwise, your role’s sign-in form opens directly. Select **Back** on that form to return to the campus scene and tap the logo to sign in. Switching tabs or navigating inside the app does not replay the animation.

## Run the source

Install Node.js 24 and run the following commands in the repository root.

    npm ci
    npm run verify
    npm run preview

The isolated tour runs on http://127.0.0.1:4179/ with fictional learners. Stop it with Ctrl+C. For the real app, put OWNER_EMAIL in a private .env, then run npm start. Open only the private administrator address printed by the server for setup. Local records use SQLite. Use a dedicated Supabase database for multiple devices.

## Deploy with GitHub and Vercel

Use the repository root, Vite, Node 24 and the committed Vercel settings. Add the [production variables](DEPLOY.md#production-environment-variables) privately. The Vercel function sends numeric Supabase verification codes through the configured Gmail or SMTP sender. The portal at /setup accepts a private setup key. Only the original administrator sees the full directory.

For the alternative Render deployment, follow [RENDER.md](RENDER.md). Use one active scheduler for the same database.

The repository contains no production credentials, owner email, private class file or real student records. Keep those files and any exports outside this checkout. The Windows portable edition is distributed separately.

## Local role tour

Use PREVIEW-ALL-ROLES.cmd on Windows or run npm run build followed by npm run preview on Node 24. Open http://127.0.0.1:4179/ for seven sample dashboards. tools/preview.mjs only listens on the loopback interface. Its temporary sample campus is shared between tabs. It never opens the live data directory or loads any sender configuration. Never use real documents or credentials in the tour.

Set the sender and owner privately in your environment.

## Access

| Role | Permissions |
|---|---|
| Administrator | Create any role, register whole classes, add departments, manage accounts and see all reports. Only the original owner sees all seven sign-in links |
| Principal | Invite deans and HoDs, inspect college-wide departments, classes, standings and reports |
| Dean | Invite HoDs and teachers and review the whole college |
| HoD | Set up the assigned department profile, invite teachers, create classes and register students and representatives within that department |
| Teacher | Create or manage assigned classes as adviser or mentor, register learners, assign quizzes, review submissions and mentor students |
| Class Rep | Own class members, contest totals, solve counts, leaderboard, announcements and personal learning tools |
| Student | Own portfolio, platform records, events, quizzes and the three rankings |

An administrator can delete other accounts in this college. Invitations expire after seven days. A class password by itself cannot activate a student. Privileged roles use individual invitations. The role link selects the portal and the server checks its match to a real active membership. Each role needs its own sign-in. If multiple roles belong to one person, the same personal password applies. A shared browser has one active session. Test different users in separate browser profiles. Only the original administrator sees the complete link directory. The local preview on the private startup link uses synthetic data and a role switcher. Render and Vercel disable the hosted preview.

New classes require a different teacher for each position. A department is established by the administrator or by assigning its name to an HoD. Faculty invitations can be selected during setup. Activate both before use. If a teacher is removed, assign a replacement through Classes. Prior installations with only one teacher need to fill their second position.

## Explore SkillTrail

Use the search button or **Ctrl + K** inside the app. The guide shows tools available to your role. Search by task, page, course or campus event. Learners can also type a platform name to open the corresponding results. Press Enter to open the first match.

Select a total on **Overview** to see what contributes to it. Students can open the related KIT events or jump to the quiz course. For staff and representatives, the same totals open a searchable breakdown within the scope of their role. Ranking totals use KIT verification. The personal contest overview also includes public rounds and self-reported results, so these totals can differ.

The open dashboard rechecks the campus record every 12 seconds and on returning to the tab or reconnecting. The number of external submissions only changes when SkillTrail receives a new profile update. Account refreshes follow the separate schedule below.

## Skill Map

Open **Skill Map** from Overview, the main menu or Platform Hub. On mobile, tap **More** to see the menu. The [Skill Map guide](docs/SKILL-MAP.md) covers all seven roles, practice sheets, private portfolios, activity sources and the optional Quick Save browser extension.

## Platform Hub

Students and class representatives start in **All in one**. The three summaries lead to the detailed sections. Select a linked account in **Platform tracker** to view its history, then select a KIT or personal total to filter the records below. **Event schedule** combines public listings and KIT events. Filter by category, live events or confirmed registrations.

In **Student connections**, authorized staff can filter by class, name, register number and platform. Select **Needs attention** for partial or failed updates, **Paused** for paused accounts or **Not linked** to find missing connections. The count filters apply to the student list, class activity and CSV. Expand a student and choose **Results** beside one service or **View results** for the whole selection.

Use **Coding platforms**, **Hackathons** or **Courses** for one section at a time. **Profiles & streaks** holds the account directory and calendars. Linking a profile opens its **Activity & results** view.

- **Coding platforms** shows total contests attended, known problems solved in those contests and the next scheduled round in IST. Select a platform card or use the dropdown for that platform alone. Expand **Past contests** for dates, sources, solves, ranks and ratings when available.
- These personal totals include verified KIT coding contests, public rounds and self-reported results. Entries matching by platform, title and India date are combined across sources. A matching official contest link also connects a KIT event with a public result. Preference goes to KIT, then public, then personal records. Different names or dates can still produce separate entries. A dash means the solve count is unavailable. Activity & results retains the original records. Only KIT verification contributes contest points to the leaderboard.
- Published class events appear alongside public dates from [Contest Hive](https://contest-hive.github.io/docs/platforms/all) for CodeChef, LeetCode, Codeforces, AtCoder, HackerRank and HackerEarth when available. The server fetches one common calendar without sending student details. Results are cached for ten minutes per server process. A failed refresh labels earlier dates and discards feeds over a day old. The local tour uses only sample events. Public listings do not create class rosters or reminders.
- **Register** opens the organizer’s page where a link is provided. Check eligibility and deadlines there. For a class event, **Confirm at KIT** records your registration and optional reminder. For events without a link, register with the organizer first and then confirm through **Register**. A saved response never grants attendance.
- **Hackathons** includes KIT hackathons and project competitions plus links to Unstop and Devfolio. **Courses** includes published courses and certifications, eight common courses with saved lesson progress, personal courses from the Skill passport, and links to Skill India and NPTEL.

## Platform history

Students and class representatives can open **Platform Hub → Activity & results**. Choose **All platforms** for a combined timeline or select one platform to see its own totals. Use the event search, result filter and **CSV** button to export matching records across all pages.

- **KIT events** include past class events, even those recorded before the student linked a handle. The college record stays with the student when a profile is changed or removed. Only staff confirmation counts toward KIT attendance and contest points. Unresolved entries remain separate from absences.
- **Public contests** use the saved public handle. Codeforces imports rated rounds and official contestant submissions. Practice and virtual participation never establish attendance. Codeforces shows the submission date when available and otherwise the rating update date. AtCoder shows the contest end date, placement and available ratings. Missing numbers appear as a dash. Each connected profile retains up to 2,000 recent public contests. The rating chart shows up to 12 recent rated results. GitHub supplies public pushes and repository counts.
- **Personal results** work on all 14 linked platforms. Select **Add results** to enter a contest or download the CSV template for one account. Use Title, Date (YYYY-MM-DD, India time), Solved, Rank and Rating. Only the title and date are required. Blank values mean unknown. Matching titles on the same day skip exact duplicates. To replace a conflicting entry, remove it and add the corrected result. Each profile can store up to 100 personal entries. These entries earn no points.
- **Earlier totals** under **Add results** accepts a dated summary for each linked platform, including CodeChef and LeetCode. Enter the numbers known when the account was linked. A new summary replaces the previous summary. These numbers appear separately in student and authorized staff results and the class CSV. They never increase automatic totals, attendance, streaks or points.
- **Student connections** lets authorized staff select a student and open **View results** within their existing class, department or college scope. Self-reported records and public handles do not prove account ownership. A contest can appear under multiple sources, so keep the source counts separate.

Linking or changing a student profile starts a background lookup for Codeforces, GitHub and AtCoder. All platforms support KIT records and personal imports. Select **Refresh all** for previously linked profiles or **Refresh** on one supported platform. Wait 30 seconds between checks of the same platform. Failed checks retain older results. Changing the handle or unlinking removes that profile's imported results, personal history and practice streak. Export any needed results first.

## Automatic tracking

In **Platform Hub**, choose **Link a profile**. Pick the platform and paste a username or a public profile URL. Open the automatic updates panel to see the latest background check, pause or resume one profile, or check when it becomes eligible again. A manual refresh still works while paused. Removing the profile stops further checks. Only active students and class representatives with linked accounts enter the queue.

Students can open **Platform Hub → Activity & results** and select **Available history**, **Before linking**, **Since linking**, a calendar year in India, **Today**, **Last 7 days** or **Last 30 days**. The cutoff is the instant each profile was linked. For pre-existing links we use the saved item creation time, which can predate a handle change made before this release. The filter under **Past activity** also lets you review earlier contests. Class exports include before and after counts. Each submitted problem counts once per profile in the selected period. Repeated attempts increase the submission count. A solve requires an accepted verdict in that period. Public contest counts use saved public participation records. The separate KIT and personal sections keep college verification and self-reports distinct.

Open **Recent problems** to see the latest eight public tasks, last submission times in India and outcomes. Staff with class access can see a student's recent tasks through **Student connections → View results**. Bulk class lists include aggregate counts. Student code, private platform sessions and browser activity are never requested. A click in SkillTrail can schedule a faster check but earns no attendance or points.

New and existing active profiles automatically import public records that predate SkillTrail registration. Paused profiles stay paused. Codeforces checks the latest 1,000 submissions, then progressively loads older pages. AtCoder Problems reads forward from the beginning in pages of 500, sampling recent activity while its import runs. Unfinished imports are eligible again after one minute, subject to provider limits, errors and the queue. For larger profiles the encrypted campus stores a compressed server-only index of public submission IDs, problem and contest identifiers, times, outcome and participation flags. There is no source code in this index. Duplicate IDs are counted once across pages. Changing a handle or unlinking clears the index.

The app retains up to 20,000 submissions per profile. A partial feed, an import in progress or a limit can leave gaps. Check the status and earliest submission under **Public activity**. A problem attempted before and after linking can appear in both periods while counting once in the combined total. Per-contest problem counts use official Codeforces contestant submissions or AtCoder submissions within a confirmed contest interval that matches the student's standings. A missing history or unsupported field displays as unknown. These windows are not lifetime totals.

The KIT production schedule runs every minute even when browsers are closed. It selects the oldest due profiles first. Codeforces and AtCoder normally become eligible after 15 minutes, or after two minutes during a matching class contest and for 20 minutes following an observed submission, a launch from SkillTrail, or a class contest. The worker checks up to three due profiles on each of these services for active batches, otherwise two. GitHub becomes eligible after 30 minutes with one public account checked per five minutes across the college. A large queue can take hours. Partial results retry after ten minutes. Outages keep saved history and retry at longer intervals up to two hours.

Optional [CLIST](https://clist.by/api/v4/doc/) integration checks up to two CodeChef and LeetCode handles combined per minute, with a 30-minute target per profile. The campus must configure the API first. CLIST receives the public handle and platform. Only ranked results it indexes can be imported, with overlapping pages of 100 results up to the same 2,000-contest limit. The importer uses explicit problem verdicts when available and leaves ambiguous scores unknown. Daily practice on these sites remains self-reported.

Administrators can open **Platform Hub → Automatic updates → CLIST** to check the connection. A successful check confirms that CLIST accepted an authenticated request and returned both platform listings. Each linked handle must still have a corresponding account and ranked results in CLIST. The check runs independently of account imports and uses no student details. Only the administrator and the authenticated background job receive its status and timestamp.

See [production setup](VERCEL-SETUP.txt) for the Supabase schedule, optional CLIST settings and rollback. The status panel shows a delay if three minutes pass without a successful check. The administrator can also review the last batch. Provider acceptance cannot guarantee inbox placement.

## Practice streaks

Students and class representatives can open **Overview → Practice streaks → View all** or **Platform Hub → Profiles & streaks**. Save a public username in the platform directory. The dashboard shows up to four leading streaks. Select a platform in the hub for its current streak, personal best and 14-day calendar. Green marks show active dates. The rightmost day is today in India.

| Activity | What counts | How to update |
| --- | --- | --- |
| SkillTrail | Answer a quiz or Study lab question, or complete a course exercise | Recorded as you learn |
| Codeforces | A day with an accepted submission in the imported public history | Use **Refresh** |
| GitHub | A day with a public push in the account's recent events | Use **Refresh**. Private activity and other contribution types are excluded. |
| AtCoder | A day with an accepted submission from the AtCoder Problems community feed | Use **Refresh**. This sends the public handle to AtCoder Problems. |
| CodeChef, LeetCode and the other linked sites | Practice dates entered by the learner, labelled self-reported | Select **Log today** or tap a date in the last 14 days. Tap a selected date again to undo. |

A day counts once per platform. A streak ending yesterday stays active until midnight India time. Missing a full day resets the current count and keeps the best recorded run. Quiz studio also has a separate counter for consecutive correct answers. Neither opening a profile nor registering an account counts as a practice day. Daily streaks are personal, carry no ranking points and do not verify contest attendance.

SkillTrail uses the saved handle on connection, when you request a refresh and during scheduled checks. SkillTrail keeps the dates it has observed, even when a later refresh covers fewer days. The GitHub feed covers up to 300 events over the past 30 days and may lag. AtCoder Problems returns up to 500 submissions per page. A platform's native streak or contribution graph can differ due to time zones, incomplete feeds or different scoring rules. On installations without a scheduler, refresh periodically to keep the history current. A failed refresh keeps the previous snapshot. Changing the saved platform or username resets its history. Removing an account link deletes its streak.

See [Codeforces user.status](https://codeforces.com/apiHelp/methods#user.status), [GitHub public events](https://docs.github.com/en/rest/activity/events#list-public-events-for-a-user) and [AtCoder Problems API](https://github.com/kenkoooo/AtCoderProblems/blob/main/doc/api.md). No external account passwords are required.

## Learning and results

Platform Hub includes links to 14 external platforms with locally stored icons. The green check records a self-declared registration. Codeforces can refresh up to 1,000 public submissions per request. External account ownership and competitive results are not inferred from a profile link.

Teachers and administrators can also link their own accounts. Teachers see students in their assigned classes, HoDs see their departments, and college staff see the college. CSV exports contain student identifiers. Store them privately. Opens count clicks from the learner on a linked platform tile in SkillTrail. They cannot establish activity or attendance on another site. GitHub refresh also returns a public repository count. Rate limits or an unavailable service leave prior data intact.

Course library includes 24 examples with explanations and short exercises across C, C++, Python, Java, DSA in Java, SQL, JavaScript and HTML/CSS. Common courses are available to everyone. Each student’s check results belong to their account. These practice exercises carry no ranking points. Class assignments show only work assigned to the current class. The standalone preview uses a fictional Java assignment.

Each of Java, Python, C, C++ and DSA in Java has 70 Easy, 65 Medium and 65 Hard questions. Every course includes 20 conceptual questions and 180 executable examples across 36 problem families. Code blocks assume standard imports and a surrounding function. Study lab adds 30 questions in six subjects with explanations. The server grades all answers. Personal review, bookmarks and the latest 12 rounds are available in Quiz studio.

Class Sprint, Department Cup and KIT Champions rank active learners by points. A verified contest gives 20, each teacher-confirmed contest problem gives 5, and each distinct solved course question gives 1. Ties use verified attendance then name. A learner's contest registration, external account link, repeat quiz answer or Study lab response adds no points on its own. Class reps and teachers receive only their own class data. HoDs are limited to their department. Other learners see a name, section and score breakdown in standings. Their email, mobile, submissions and passwords are excluded.

### Learning milestones and rank changes

The Course library celebrates a newly finished lesson, a whole course and the final lesson across the library. Study lab recognises completed topics. Quiz studio shows feedback, a score ring and points for distinct new solves. Replaying a solved question cannot earn another point. An older round may have no breakdown of new points. Motion follows the device's reduced motion setting.

Overview shows the latest change in position after this update. A student sees their college position. A class rep sees their class position. The arrow, number of places and face describe the direction, with the previous position and date underneath. There is no indicator before a first change. The server retains one movement per learner, so reopening the app on another device shows the same change. A roster update, a corrected contest result or another learner's score can also move a rank.

## Class registration and reports

Follow AIDS-A-START.txt for the encrypted AIDS-A class file. The source and Windows build contain no real roster or shared password. Student sign-in accepts register numbers or email. A student with no assigned address must supply a unique invitation, temporary password, mobile and verified email and choose a new password. Configure email before inviting the class. A direct staff invitation uses the app sender on an HTTPS origin. Only the owner sees the complete links directory. The owner cannot be removed by another administrator.

Use Discover to import up to 50 competitions per CSV batch into a class. Dates use India time. Review and publish drafts individually. External sites continue to handle the actual registration. Reports includes role and account charts, per-class attendance, an export with cumulative event counts and an explicit pending status. Assigned teachers and administrators confirm attendance against organizers' results. Students, teachers and administrators can link their own handles.

## Sign-in and privacy

Local SQLite sessions last up to eight hours and survive a server restart in the same installation. Protect the entire data folder. Sign out on shared computers. Use separate browser profiles for different people. Browser tabs in a single profile share a login. Opening an old tab after an account switch requires a fresh sign-in. Hosted sessions use Supabase authentication and a signed cookie. WhatsApp is paused at the API boundary. The standalone draft module remains available for future development only.

## Development

Use Node.js 24 with npm. Run these commands in the folder containing package.json.

    npm ci
    npm run verify
    npm start

The source is under src, server, api and utils. The Windows package serves dist. To update bundled integrations run npm run bundle:ssr or npm run bundle:providers. Question banks live under server/questions. tools/make-bank.py rebuilds them on Linux with Python 3, JDK 17+, GCC and G++. Preserve question IDs and answer order on a live installation. Run TEST-SKILLTRAIL.cmd on Windows for offline verification without installing npm.

The service uses local SQLite or a dedicated Supabase project. New database values are encrypted with AES-256-GCM in SQLite and Supabase. Database keys, row identifiers and revisions are separate. Keep data/records.key for local mode and DATA_ENCRYPTION_KEY for Supabase safe. The local key is on the same computer, so protect the entire device. Older unencrypted values are readable and become encrypted when rewritten. Secure old backups, old evidence and exports separately. Session state for the hosted deployment uses a signed cookie tied to Supabase and server-side membership validation. No private keys are bundled. One campus uses a revision-checked record. A separate scheduler reserves notification jobs before network delivery. Batch reminder delivery runs outside the local update queue. Direct mail requests can wait for the provider. Unchanged dashboard polls use a small revision lookup. Large deployments need load testing, realistic backups and a privacy review before onboarding students.
