# SkillTrail 3 validation

Run npm run verify to compile the frontend and execute the offline tests. Windows users can run TEST-SKILLTRAIL.cmd with the bundled runtime.

The 30 tests cover all 49 inviter and target role combinations, department and class boundaries, distinct adviser and mentor assignments, leaderboard scope and scoring, role-bound sign-in links, 30-minute reminders, early registration closure, duplicate suppression, mock SMS, study questions, all 1,000 course questions, membership deletion, temporary password protection, recovery and persistent local sessions. Simulated Supabase requests test the hosted API across fresh module instances including its private scheduler route. No live users or external messages are needed.

Browser checks used Chromium on Linux. Isolated users exercised the seven role links, the invitation chain, class creation and shared faculty access, Word roster import with a mobile number, class and personal passwords, a Codolio profile, leaderboards, and saved Study lab progress. The sample workspaces were checked at 320, 375 and 1440 pixels.

A local synthetic run used 300 student records with 20 separate sessions submitting at once. Twenty full dashboard reads had a median of 71 ms and p95 of 98 ms. A hundred unchanged polls had a median of 10 ms and p95 of 15 ms. Twenty simultaneous study submissions had a median of 46 ms and p95 of 70 ms. A subsequent read matched all 20 answers to the intended accounts. These measurements cover loopback HTTP on this Linux test environment, excluding sign-in and rendering. They do not predict performance for a large college or an external network.

The portable runtime matches the included release process's verified Node.js v24.24.0 Windows x64 archive. Original archive SHA-256 is 97cde0e6f2bfc44422cdb37ea507ca06f257b8bd70852ee532d44684e46561fc. The Windows executable was not run here. Live Vercel deployment, Supabase, actual email, SMS, push delivery and production traffic remain untested.
