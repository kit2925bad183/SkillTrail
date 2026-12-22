# Publish SkillTrail from GitHub with Vercel

## Move from Render to Vercel

1. Keep your current Render site and back up its environment variables privately. Leave the live Supabase project, user accounts and encrypted records in place. Do **not** run setup SQL again or generate replacement keys for a working campus.
2. Open [Vercel New Project](https://vercel.com/new). Under **Import Git Repository**, select **kit2925bad183/SkillTrail** and click **Import**. Allow GitHub access to this repository if needed. If this repository is already linked to a Vercel project, update that project's Production settings and redeploy **main** instead of creating a duplicate.
3. Use branch **main**, root **./** and the **Vite** preset. Leave build overrides off. The repository specifies Node.js 24.x, `npm ci --include=dev`, `npm run build`, `dist` and one Node function. The function runs in Dublin near the existing database.
4. Add the [production variables](#production-environment-variables) before you click **Deploy**. When setting up a new project, restrict secrets to **Production**. Leave previews unconfigured or use a separate test database and test mail sender.
5. After the build succeeds, open the stable production domain and append `/setup`. Wait for the page, enter the original setup key in the masked field and select **Continue**. Use your existing administrator email and personal password. If you expected existing records and see a blank college registration form, stop and check the Supabase project and original keys.
6. Verify your existing class, test a code with your own approved test account and check sign-in after reloading. Once the new site works, set the **Site URL** in Supabase → Authentication → URL Configuration to the new HTTPS origin. Copy the new role links from **Sign-in links**. Logins and installed apps are tied to a domain, so each person needs to sign in again on the new address.
7. Hand out the new links only after verification. Avoid running two reminder schedulers or managing live records from both sites. Keep your previous settings backed up until the migration is confirmed.

## Production environment variables

Copy the following nine settings from the existing service's **Environment** tab. Use the individual values, including any trailing equals signs. Never use an export from a different project. Never commit an environment file.

| Variable | Value |
| --- | --- |
| `SKILLTRAIL_DB` | `supabase` |
| `OWNER_EMAIL` | The original administrator address |
| `NEXT_PUBLIC_SUPABASE_URL` | The same project URL |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | The same publishable key |
| `SUPABASE_SECRET_KEY` | The original server secret, typically starting with `sb_secret_` |
| `DATA_ENCRYPTION_KEY` | The exact original Render value, in base64 or hex |
| `SKILLTRAIL_SETUP_KEY` | The original private setup key |
| `CRON_SECRET` | The original separate scheduler secret |
| `DISABLE_DEMO` | `yes` |

For direct Gmail delivery add the following two settings.

| Variable | Value |
| --- | --- |
| `GMAIL_ADDRESS` | Your dedicated sender address. May match `OWNER_EMAIL`. |
| `GMAIL_APP_PASSWORD` | Generate a separate [Google App Password](https://myaccount.google.com/apppasswords) named SkillTrail Vercel after enabling 2-Step Verification. Paste it privately in Vercel. Never enter your normal Google password. |

Leave `PUBLIC_ORIGIN` unset on the first import. Leave Vercel system environment variables enabled. Do not copy `RENDER`, `RENDER_EXTERNAL_URL`, `PORT`, a Render domain, or a localhost address. For a custom domain, set `PUBLIC_ORIGIN` to the stable HTTPS origin and redeploy. Production uses [VERCEL_PROJECT_PRODUCTION_URL](https://vercel.com/docs/environment-variables/system-environment-variables#vercel_project_production_url) by default. Vercel environment changes need a redeploy.

## Numeric email verification

By default the Vercel function requests an OTP with [Supabase Admin generateLink](https://supabase.com/docs/reference/javascript/auth-admin-generatelink). It discards the generated link and sends only the numeric verification code with the server-side Gmail or SMTP sender. The server waits for the provider to accept the message. A missing or failing sender stops the request. No template email is sent as a fallback. Supabase still verifies every code. Keep email authentication enabled, public signups disabled and the Supabase email OTP lifetime at least 240 seconds. The app limits each challenge to four minutes and five attempts, with a one-minute resend interval.

- **New user** — Open the assigned role portal and choose **Activate account**. A classroom invitation is separate from the numeric OTP. A staff-sent activation link can open this form but cannot verify the email.
- **Verification** — Select **Send email code** once. Check the inbox and Spam for **Your SkillTrail verification code**. Enter the digits in the same form. An older Supabase invitation button cannot be used as the code.
- **Recovery** — Use **Forgot password?** on the correct portal. Existing members normally sign in with their personal passwords.
- **Other sender** — An authenticated `SMTP_URL` and `MAIL_FROM` can replace the two Gmail variables. Test delivery before rollout. For higher volumes use a transactional provider.
- **Optional legacy mode** — Only if the Supabase sender and all three [code-only templates](RENDER.md#1-prepare-a-new-supabase-project) are already verified, set `SKILLTRAIL_CODE_DELIVERY=supabase` and redeploy. Leave it unset for direct delivery. Supabase passwords, verification codes, invitation secrets and service keys must stay private.

## Brand-new installation only

Skip this section when moving an existing campus. For a new project, run [db/supabase.sql](db/supabase.sql) once in a dedicated Supabase project. Enable email authentication and confirmation and turn off public signup. On a trusted computer with Node 24, run `node tools/hosting-keys.mjs` once to generate three separate keys. Never run this in a public CI log. Back them up securely. Use the settings above and continue with first administrator sign-in.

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
| Email code missing | Check Spam, the Vercel Production mail settings and the sender account. Verify that the latest deployment includes those settings. Template edits are needed only for the optional Supabase sender. |
| Invitation expired | An administrator can renew the pending invitation in People. Deliver the new code privately. |
| A saved link becomes invalid | Check the domain and database first. Ask the original owner for the current link. |
