# Skill Map at KIT

Sign in through your usual SkillTrail portal. Choose **Skill Map** from Overview, Platform Hub or the main menu. On mobile, the menu is under **More**.

## What each role can do

| Role | Starting point |
|---|---|
| Student | Set a weekly goal, practise questions, prepare for interviews and export a portfolio |
| Class Rep | Use the same personal tools and check participation and standings for your own class |
| Teacher | Compare assigned classes, publish practice sheets as adviser or mentor, check aggregate completion and open Mentoring |
| HoD | Compare classes in your department, see participation gaps and review class setup |
| Dean | Compare departments, filter classes and review quiz results |
| Principal | Review college participation, connections, verified problems and attendance reports |
| Administrator | View the college, manage class sheets across departments and review accounts |

## Practise and revise

1. Open **Question sheets**. Start with **DSA 48** for LeetCode or **Contest warm-up** for CodeChef, Codeforces and AtCoder. The title opens the original question. KIT suggests the difficulty.
2. Choose **Notes** to set your status, add tags, connect a related saved problem or set a review date. Star a problem for later or use its status button to mark a solve. Each action saves the question in **My workspace**.
3. Choose **Add question** to save a supported problem URL. Type a new sheet name to make a collection. For a batch, use **Import → CSV template**. Import up to 60 rows at a time, with 300 unique saved links per learner. **Links CSV** exports matching links and labels without private notes or progress.
4. Open **reviews due** to revisit questions. Choose **Reviewed** to schedule the next review in 3 days, then 7, 14 and 30 days. Reminders appear in Skill Map and Overview. No email or SMS is sent.
5. Open **Interview prep** for a timed practice set. Pick a track and optionally enter a company name to save new questions to a sheet. These exercises are KIT selections. They make no claim about a company's hiring process.

One link has one personal record across sheets. Saving the same question again reuses existing progress. Removing a personal question also removes its notes. KIT attendance, quiz scores and ranking points are independent of these personal records.

## Use a class sheet

In **Question sheets**, a teacher or administrator can select problems or enter a custom problem link, choose the class, name the sheet and publish it. Each class can have eight sheets with up to 60 problems each. Students and representatives open **Class sheets** and choose a name.

Staff see how many activated learners have solved at least one question or finished the sheet. Prior personal solves count. Removing a class sheet leaves personal work intact. The staff view excludes notebook text, personal tags, stars and review dates. In **Class insights**, verified entries include coding contests, hackathons and project competitions. The CSV contains class totals. Registered entries and verified attendance are separate.

## Read your activity

- Change the platform or view all sources. Select a calendar square for details. Arrow keys move one day up or down and one week left or right. Weeks start on Monday in India. The current run may end yesterday.
- Activity covers up to 365 days of recorded practice, public activity, personal check-ins, coding contest results and saved question activity. Several activities on the same date count as one active day. History may be incomplete when a provider limits its feed. These dates can differ from a provider's own streak.
- The coding contest totals use the same deduplication as Platform Hub. Both personal and public counts are separate from KIT verification. Read the [source and coverage notes](../README.md#platform-history).
- Refresh a linked Codeforces handle in Platform Hub to see language counts from accepted submissions and tags from distinct solved problems when available. Refresh GitHub for suggestions from recent public pushes. The linked username alone does not establish account ownership.

## Share selected work

**Portfolio** shows what you can export. Add projects and achievements using the existing student tools. Select skills, projects, courses or linked profiles to include in the standalone HTML or printed portfolio. The PNG summary contains your name and totals. Review your choices and links before sharing. Turn off headers and footers in print settings to avoid including a private portal address. SkillTrail does not automatically publish a public profile.

## Optional desktop Quick Save

The [extension folder](../extension) contains the source for a local Chrome or Edge extension for the KIT student portal. It is independent of installing the SkillTrail web app. It is not published in a browser store.

1. Download and extract the repository from GitHub. In Chrome, open **Manage Extensions**. In Edge, open **Extensions**.
2. Enable developer mode, choose **Load unpacked** and select the extracted **extension** directory containing **manifest.json**.
3. On a supported question, click **SkillTrail Quick Save → Review in Skill Map**. Sign in as a student if needed. Review the details and choose **Save question**.

The popup checks the active tab when opened. It accepts problem pages on LeetCode, CodeChef, Codeforces, AtCoder, GeeksforGeeks, HackerRank and HackerEarth. It passes the public problem path to the KIT student site without query parameters. It has no background service and never reads solutions or coding-site cookies.

## Design and scope

The [Codolio overview](https://codolio.com/help-center/article/getting-started) and [question tracker guide](https://codolio.com/help-center/article/question-tracker) informed the feature comparison. SkillTrail uses an independent KIT design, existing campus identity and separate data sources. There is no Codolio sign-in, scraping or automatic Codolio import. Public social feeds, a worldwide leaderboard, proprietary scoring, a database of employer interview questions and automatic account verification across every provider are outside this release.
