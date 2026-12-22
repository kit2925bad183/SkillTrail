# Put SkillTrail on Render

This guide sets up **one free web service** in Singapore for a KIT pilot. Render hosts the app and Supabase stores the accounts and campus data. You can do this in your browser without Vercel or a local installation.

**Already have campus records?** If you have ever finished setting up KIT on this Supabase project, go to [Use an existing campus](#use-an-existing-campus) first. If you are unsure, open **Table Editor → skilltrail_records** in Supabase and look for a row with the key `campus`. A new encryption key cannot open an existing encrypted campus. Local Windows data stays on that computer.

## 1. Prepare a new Supabase project

1. Open the [Supabase dashboard](https://supabase.com/dashboard) and select the project dedicated to SkillTrail. If you already have an empty SkillTrail project, use it.
2. Open [db/supabase.sql](db/supabase.sql) on GitHub. Copy the entire SQL file. In Supabase open **SQL Editor → New query**, paste the SQL and click **Run**. The script creates the protected records table. Review existing tables of the same name before running it.
3. Under **Authentication**, enable email login and email confirmation. Turn off public sign-ups. Members join by invitation.
4. Set up a verified [custom SMTP sender in Supabase Auth](https://supabase.com/docs/guides/auth/auth-smtp) **before editing the templates**. [Free projects created on or after June 3, 2026](https://supabase.com/docs/guides/auth/auth-email-templates) cannot change templates with the built-in sender. This applies even to the first administrator. An existing Send Email hook must deliver the numeric code itself. The built-in sender is limited to project team members. Never add students to the Supabase project team for email delivery.
5. In **Authentication → Emails**, edit **Invite user**, **Magic link or OTP** and **Reset password**. Save each [email template](https://supabase.com/docs/guides/auth/auth-email-templates) with the subject **Your SkillTrail verification code** and the following body. Reopen the templates and confirm the saved text. Use an email OTP expiry of at least 240 seconds in the provider settings. SkillTrail enforces a four-minute deadline.

   ```html
   <p>Your SkillTrail code is <strong>{{ .Token }}</strong>. Enter it within 4 minutes. Never share this code.</p>
   ```

The owner can also open **Set up code-only emails for all roles** after unlocking `/setup` or under **Sign-in links**. This opens the project used by the running app and provides copy buttons for the subject and body. Only the project owner or an authorized Supabase administrator can save the changes in Supabase. SkillTrail never asks for a dashboard token.

### Gmail setup for a pilot

1. Use a dedicated sender mailbox. Enable [Google 2-Step Verification](https://myaccount.google.com/signinoptions/two-step-verification), then open [App Passwords](https://myaccount.google.com/apppasswords). If available, enter **SkillTrail** under **App name** and click **Create**. If the option is missing, see [Google account requirements](https://support.google.com/accounts/answer/185833) or use a verified transactional email provider.
2. In the Supabase project that matches your deployed project URL, open **Authentication → Emails → SMTP Settings** and enable custom SMTP. Use the full Gmail address for both sender email and username. Set the sender name to **SkillTrail**, the host to `smtp.gmail.com` and the port to `587`. Enter the generated app password privately in the SMTP password field. Keep this secret out of chats, screenshots, source files and browser code.
3. Save and reopen SMTP settings. Confirm custom SMTP is enabled, then save the three templates above. Request a fresh code from the original form. Old emails cannot change. Supabase sends these messages, so no Render redeployment is required.

## 2. Create the Render service

[![Deploy to Render](https://render.com/images/deploy-to-render-button.svg)](https://render.com/deploy?repo=https://github.com/kit2925bad183/SkillTrail)

1. Click the button and sign in to Render. Choose your workspace. If asked for a Blueprint name, use `skilltrail-kit`. Confirm the repository is **kit2925bad183/SkillTrail** on **main**. If the button does not load, use **New → Blueprint** in the [Render dashboard](https://dashboard.render.com/) and select the repository. The file is [render.yaml](render.yaml) at the root.
2. Review the proposed service. It should show a single **Free** Node web service. Stop if Render asks you to choose a paid service.
3. Enter the following values in Render. Paste only the value for each setting, without quotes or the variable name. All three Supabase values must come from the same project.

| Render field | Where to get it |
| --- | --- |
| `OWNER_EMAIL` | The mailbox you control for the first administrator. You must be able to receive the verification code. |
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase **Connect** dialog → Project URL. It ends in `.supabase.co`. |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Supabase **Project Settings → API Keys** → Publishable key, beginning with `sb_publishable_`. |
| `SUPABASE_SECRET_KEY` | Under **API Keys**, create or reveal a secret key beginning with `sb_secret_`. Enter it only in the private Render environment. |

4. Approve the deployment and wait for the web service to show **Live**. Open its **Environment** page. Render generates `DATA_ENCRYPTION_KEY`, `SKILLTRAIL_SETUP_KEY` and `CRON_SECRET`. Back these up in a password manager now. Keep the full values, including any trailing `=`. Do not regenerate them on redeploy.
5. Copy the actual HTTPS address shown on the service page. It may include a suffix. In Supabase **Authentication → URL Configuration**, set **Site URL** to that address without a path. Open the service address with `/healthz` added. It should display `ok` once the server has started.

Keep keys, verification codes, passwords and student information out of GitHub, chat and screenshots. The setup key, database encryption key and Supabase server secret serve different purposes.

## 3. Open the administrator dashboard

1. Open your Render address with `/setup` at the end, for example `https://YOUR-SERVICE.onrender.com/setup`. Use the address from your dashboard.
2. Copy **only** the value of `SKILLTRAIL_SETUP_KEY` from Render **Environment** to the masked **Setup key** field. Keep the key out of the URL. On an onrender.com domain, wait for **Server ready** and select **Continue** once. If your college is already set up, sign in with your existing administrator account and skip to step 4.
3. On **Set up a college**, check the administrator email and your name. Choose a personal password and confirm it. Select **Send email code** once. Type the digits from the newest message into **Email verification code** and submit the form within four minutes. The resend button becomes available after one minute. Resend only if needed. A new code replaces the previous one. Save any recovery key privately.
4. Open **Sign-in links** and bookmark the **Administrator** link. Students use `/student.platform`. The Administrator, Principal, Dean, HoD, Teacher and Class Rep each have a different private `/s/…` link. Only the original owner has the complete directory. Send each person only the correct role link and their own invitation separately. See [how invitations and roles work](DEPLOY.md#share-the-seven-role-links).
5. Create **AIDS** and invite the two teachers for **AIDS-A**. Assign a class adviser and a mentor. Start with test accounts in separate browser profiles. Check activation, reload, sign-out, quiz progress, teacher access and recovery before using real student data.

## Use an existing campus

Back up the database and locate the **original** `DATA_ENCRYPTION_KEY` first. If it is missing, stop and recover it from the previous host or your private backup. Keep the current Supabase project, administrator identity and existing keys.

1. In Render use **New → Web Service** to connect this GitHub repository manually. Choose **main**, **Node**, the repository root, **Singapore** and **Free**. Set the build command to `npm ci --include=dev && npm run build`, the start command to `npm start` and health check path to `/healthz`. Turn automatic deploys off.
2. Enter the four values listed above plus `SKILLTRAIL_DB=supabase`, `DISABLE_DEMO=yes`, the original `DATA_ENCRYPTION_KEY`, the private `SKILLTRAIL_SETUP_KEY` and a separate `CRON_SECRET` before starting the service. Render supplies the port and HTTPS address. Leave `VERCEL` unset. Use one active scheduler for the campus.
3. When the service is live, update Supabase's Site URL, open `/setup`, enter the setup key and sign in with the existing administrator account. Copy the links again for the new domain. Keep your backup until you have verified the existing class data.

## Checks and limits

- **SUPABASE_SECRET_KEY error.** Open **Supabase → Project Settings → API Keys → Secret keys** in the same project. Use the copy button to get the full key beginning with `sb_secret_`. A publishable key, a database password or the masked preview cannot be used here. In the existing Render web service, open **Environment → Edit**, replace only `SUPABASE_SECRET_KEY`, and select **Save and deploy**. If you choose **Save only**, use **Manual Deploy → Deploy latest commit** once. A Blueprint sync does not replace this field. Leave the encryption key unchanged.
- **Build or startup fails.** Open the service's **Logs**. Missing configuration errors list the field names. For a Supabase startup error check that the project is active, the SQL ran in that project, the server key matches it and the encryption key is unchanged. Never delete a campus row to fix a startup error.
- **Email contains a button or opens localhost.** Ignore the old message. Confirm custom SMTP is enabled. Check that the three templates in step 1 use only the code and that the project matches the Render configuration. Then return to the original form and request one new code. No link needs to be opened.
- **Email code missing.** Check spam, the email templates, the Supabase Auth logs, team membership and the configured sender. Wait before requesting another code. A Supabase verification code is separate from a SkillTrail invitation code.
- **Slow start or 502 after a break.** A free service can sleep when idle. Supported browsers can show the cached public interface while the service starts. On an onrender.com domain, the setup page checks the public configuration through `/api` without credentials for up to 90 seconds. A loading page cannot enable **Continue**. If the check times out, select **Retry connection**. If the server fails to confirm a key, wait for **Server ready** and select **Continue** again. SkillTrail never automatically resubmits forms or keys. Other portals can repeat their initial read once after the public check succeeds. There are no background requests to keep the service awake.
- **If the hosting provider’s error page appears** on a first visit or a hard refresh, wait about a minute and open the original link once. If the error continues, check `/healthz` and the service’s Render logs before changing any settings.
- **Free service limitations.** [Render Free](https://render.com/docs/free) sleeps after 15 idle minutes. Opening a sleeping site can take about a minute. The reminder scheduler runs only while the service is awake. Render Free blocks outbound SMTP ports 25, 465 and 587, including direct Gmail delivery from this app. Supabase Auth sends its own codes. Share app invitations privately by hand for the pilot. Use an always-on service with working email delivery and test timed alerts before relying on them.
- **Updates.** The [Render button](https://render.com/docs/deploy-to-render) uses manual deploys. For later releases, open the existing service and choose **Manual Deploy → Deploy latest commit**. Keep the same keys. Do not create another service for each update.
- **Optional technical check.** Run `npm run check:site -- https://YOUR-SERVICE.onrender.com` on Node 24 with the real public origin only. This checks the student page, compiled bundle and public API. Test sign-in and email separately.
