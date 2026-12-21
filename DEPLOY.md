# Publish SkillTrail from GitHub with Vercel

For a Render deployment, use the [Render guide](RENDER.md). Both hosts use the same [seven role links](#share-the-seven-role-links) workflow.

Use this guide for the KIT site. You need access to the GitHub repository, your Vercel account and the Supabase project for SkillTrail. You can do the import on the Vercel website. Do not upload a Windows ZIP, a student list or a private settings file to GitHub.

**Already deployed?** Go directly to [First administrator sign-in](#first-administrator-sign-in) or [Share the seven role links](#share-the-seven-role-links).

## 1. Prepare Supabase

1. In the [Supabase dashboard](https://supabase.com/dashboard), open the project dedicated to SkillTrail. Keep the existing project and its original encryption key if the campus already has live records. Local Windows records do not move to Supabase automatically.
2. In **SQL Editor**, create a query. Review [db/supabase.sql](db/supabase.sql) and run it in the intended project. It creates the protected records table and restricts access. Check any existing table with this name before running the script.
3. In **Authentication**, enable email authentication and email confirmation. Disable public sign-ups. SkillTrail uses invitations.
4. Set up a verified [custom SMTP sender in Supabase Auth](https://supabase.com/docs/guides/auth/auth-smtp) **before editing the templates**. [Free projects created on or after June 3, 2026](https://supabase.com/docs/guides/auth/auth-email-templates) cannot change templates with the built-in sender. This applies even to the first administrator. An existing Send Email hook must deliver the numeric code itself. The built-in sender is limited to project team members. Configure app invitations and reminders separately on Vercel.
5. In **Authentication → Emails**, edit **Invite user**, **Magic link or OTP** and **Reset password**. Save each [email template](https://supabase.com/docs/guides/auth/auth-email-templates) with the subject **Your SkillTrail verification code** and the following body. Reopen the templates and confirm the saved text. Use an email OTP expiry of at least 240 seconds in the provider settings. SkillTrail enforces a four-minute deadline.

   ```html
   <p>Your SkillTrail code is <strong>{{ .Token }}</strong>. Enter it within 4 minutes. Never share this code.</p>
   ```

6. Find the project URL, publishable key and server secret in the Supabase dashboard. Use keys belonging to the same project. Keep the server secret private.

## 2. Prepare the private values

For a **new** installation, download the repository using **Code → Download ZIP**, extract it and open **HOSTING-KEYS.cmd** on Windows with Node.js 24 installed. You can also run this command in the extracted folder on a trusted computer.

```sh
node tools/hosting-keys.mjs
```

Save the three generated values separately in a password manager. The command prints them locally. It does not contact Vercel. Do not run it in a public build log. On an existing installation, use the saved settings. Changing the data encryption key can make records unreadable.

## 3. Import the repository

1. Open [Vercel New Project](https://vercel.com/new). Sign in with the account that can import the repository.
2. Choose **Import Git Repository** and select **kit2925bad183/SkillTrail**. If it is missing, configure GitHub access for that repository. Use branch **main** and the root folder **./**.
3. Keep the Vite framework preset. The project uses Node.js 24.x, installs with `npm ci`, builds with `npm run build` and serves `dist`. Keep the `api` folder and `vercel.json` in the repository root.
4. Before clicking **Deploy**, add the settings below to **Environment Variables**. Use the **Production** scope for the real database. For preview deployments, use independent test credentials and a separate test database.

| Name | Value |
| --- | --- |
| `SKILLTRAIL_DB` | `supabase` |
| `NEXT_PUBLIC_SUPABASE_URL` | The HTTPS URL of your Supabase project |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | The publishable key beginning with `sb_publishable_` |
| `SUPABASE_SECRET_KEY` | The same project's private server key beginning with `sb_secret_` |
| `OWNER_EMAIL` | An email address the original administrator can verify |
| `DATA_ENCRYPTION_KEY` | The saved 64-character hexadecimal encryption key |
| `SKILLTRAIL_SETUP_KEY` | The private setup value from the generator |
| `CRON_SECRET` | The separate scheduler secret from the generator |
| `DISABLE_DEMO` | `yes`. Hosted sample access is already disabled. |
| `GMAIL_ADDRESS` | Optional Gmail sender for invitations and alerts. This may match the owner. |
| `GMAIL_APP_PASSWORD` | The private Google App Password for that sender. Keep the normal mailbox password out of the app. |
| `PUBLIC_ORIGIN` | Optional override for the canonical HTTPS origin, without a path. The production domain is detected automatically when the Vercel system variable is available. |

You can use `SMTP_URL` and `MAIL_FROM` instead of the Gmail settings. Read [ALERTS.txt](ALERTS.txt) for SMS and browser push. WhatsApp is paused.

5. Select **Deploy**. When it is ready, open the stable **Production** domain. Set the **Site URL** under Supabase **Authentication → URL Configuration** to the same origin. Avoid sharing a per-build preview URL.
6. If Vercel lists several domains, use the [production domain](https://vercel.com/docs/environment-variables/system-environment-variables#vercel_project_production_url) selected by Vercel or set `PUBLIC_ORIGIN` to your chosen HTTPS domain and redeploy. Do not include a path or hash. Redeploy after any Vercel environment changes.

## First administrator sign-in

1. Open your production domain with `/setup` at the end. Copy the **value** of `SKILLTRAIL_SETUP_KEY` from your private hosting settings into the masked **Setup key** field and select **Continue**. Keep the key out of URLs and screenshots.
2. On **Set up a college**, check the administrator email and your name. Choose a personal password and confirm it. Select **Send email code** once. Type the digits from the newest message into **Email verification code** and submit the form within four minutes. The resend button becomes available after one minute. Resend only if needed. A new code replaces the previous one. Save any recovery key privately. If KIT is already registered, choose **Sign in** with the original account.
3. Open **Sign-in links** on the administrator dashboard. Save the **Administrator** address for future use. Only the original administrator sees the complete directory. Do not share the owner setup address.
4. Create the **AIDS** department. Invite two different teachers and assign them to **AIDS-A** as **Class adviser** and **Mentor**. Use **People** for single invitations or **Bulk import** for students in that class. Use the [class setup notes](AIDS-A-START.txt) for a privately supplied KIT class file.

## Share the seven role links

One deployment serves all seven roles. The homepage and `/student.platform` open student sign-in. The other six addresses each contain a different random key. Do not type a role name in place of the key. The links remain stable across redeployments on the same domain with the same campus database.

| Link to copy | Who can use it | Access |
| --- | --- | --- |
| Administrator | Original owner and invited administrators | Manage the college, users and access. Only the owner sees the complete link directory. |
| Principal | Principal | College-wide reports and invitations for deans and HoDs |
| Dean | Dean | College-wide reports and invitations for HoDs and teachers |
| HoD | Department head | Assigned department, teachers, classes and students |
| Teacher | Class adviser or mentor | Assigned classes, students, quizzes and attendance |
| Class Rep | Class representative | Own class participation, announcements and personal learning |
| Student | Student | Own learning, linked profiles, events and leaderboards |

- **Copy link** copies the reusable address for that role. **Copy instructions** adds a short message explaining the first sign-in. Neither includes a password or invitation code.
- **People → Add member** creates an invitation. The authorised person creating it can copy the matching portal link from the confirmation window. They cannot use this window to browse other roles.
- A role link alone grants no account access. Share a personal invitation code only with its recipient. The invitation expires after seven days. Keep the exported invitation CSV private.
- **Preassigned email** users open their assigned page and choose **Activate account**. Enter the assigned email, private invitation and any assigned temporary password. Complete verification and set a personal password. Someone adding a role to an existing email uses their existing personal password.
- **Register number only** students first enter the register number and temporary password on their assigned sign-in page. Supply the individual invitation, personal email and mobile number, verify the email and choose a different password. Give the temporary password separately.
- Test different people in separate browser profiles. Tabs in the same profile share a login. Only copy links from the production site for the actual college. Local preview links are for fictional accounts.

## Check the live site

The following optional command checks the public student page, JavaScript bundle and public API configuration. It uses no account credentials. Replace the example with your production address only.

```sh
npm run check:site -- https://YOUR-DOMAIN
```

Use a small test class before inviting real students. Confirm account activation, reload, sign-out, password recovery, role restrictions, quiz progress, attendance and notification delivery. Exercise concurrent changes before expanding college-wide. The current campus store uses a revision check on a shared record.

## Verify practice streaks

Use an invited test student. Open **Platform Hub**, link a CodeChef or LeetCode username, log today's practice, then reload and undo it. Check that **Overview** updates in the same account. For the [public activity feeds](README.md#practice-streaks), test **Refresh** with a known public handle and compare dates in India time. No additional database table, scheduled job or provider token is needed for streaks. Sample activity stays in the isolated preview.

## Contest reminders

A deployed site needs one scheduled request per minute to process 30-minute alerts. Send an authenticated GET request to `https://YOUR-DOMAIN/api` with an `Authorization` header containing `Bearer ` followed by the private `CRON_SECRET`. Store this header in a trusted scheduler's secret settings. Do not put it in the URL.

[Vercel Hobby cron](https://vercel.com/docs/cron-jobs/usage-and-pricing) permits daily jobs only. Use a trusted external scheduler for that plan. On a plan that supports minute schedules, run `node tools/enable-cron.mjs --minute-plan` locally, review and commit the resulting `vercel.json` and redeploy. Use one scheduler per database. Delivery requires the selected providers and recipient preferences. Verify actual delivery with a test event.

## Troubleshooting

| Symptom | What to check |
| --- | --- |
| The home page shows Student | This is expected. The owner must use the private setup address or their saved administrator link. |
| No directory | Sign in with the original owner account on the Administrator portal. |
| Setup incomplete | In Vercel, check the function logs for missing or invalid setting names. Correct them in Production and redeploy. |
| Login page opens but the API fails | Use the configured production domain. Verify the database table, server key and original encryption key. |
| Email code missing | Check Supabase Auth logs, sender limits, spam and the three templates. The Gmail sender for app alerts operates separately. |
| Invitation expired | An administrator can renew the pending invitation in People. Deliver the new code privately. |
| A saved link becomes invalid | Check the domain and database first. Ask the original owner for the current link. |
