# Put SkillTrail on Render

This guide sets up **one free web service** in Singapore for a KIT pilot. Render hosts the app and Supabase stores the accounts and campus data. You can do this in your browser without Vercel or a local installation.

**Already have campus records?** If you have ever finished setting up KIT on this Supabase project, go to [Use an existing campus](#use-an-existing-campus) first. If you are unsure, open **Table Editor → skilltrail_records** in Supabase and look for a row with the key `campus`. A new encryption key cannot open an existing encrypted campus. Local Windows data stays on that computer.

## 1. Prepare a new Supabase project

1. Open the [Supabase dashboard](https://supabase.com/dashboard) and select the project dedicated to SkillTrail. If you already have an empty SkillTrail project, use it.
2. Open [db/supabase.sql](db/supabase.sql) on GitHub. Copy the entire SQL file. In Supabase open **SQL Editor → New query**, paste the SQL and click **Run**. The script creates the protected records table. Review existing tables of the same name before running it.
3. Under **Authentication**, enable email login and email confirmation. Turn off public sign-ups. Members join by invitation.
4. SkillTrail supports the default Supabase email buttons. To send digits directly, open the [email templates](https://supabase.com/docs/guides/auth/auth-email-templates) for **Invite user**, **Magic Link** and **Reset password**. Keep the greeting and replace the confirmation button with the following line in each template. Save each one.

   ```html
   <p>Your SkillTrail verification code is <strong>{{ .Token }}</strong>.</p>
   ```

5. Check that your administrator email belongs to the Supabase project team. Supabase's default sender only delivers to project team members and has a low rate limit. For any outside address, including students and teachers, configure a verified [custom SMTP sender in Supabase Auth](https://supabase.com/docs/guides/auth/auth-smtp) first. Never add students to the Supabase project team to get around this limit.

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
2. Copy **only** the value of `SKILLTRAIL_SETUP_KEY` from Render **Environment** to the masked **Setup key** field. Select **Continue**. Keep the key out of the URL.
3. On **Set up a college**, check the administrator email. Enter your name and select **Send email code** once. Keep the original form open. Within ten minutes, open the newest email and tap **Sign in** once. The SkillTrail page shows an eight-digit code and a countdown of up to four minutes. Enter that number under **Numeric code** in the original browser before the countdown ends. If the email itself contains digits, enter those directly. Choose a new personal password and submit. Save any recovery key privately.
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
- **Old links or localhost.** Set Supabase's Site URL to the real HTTPS origin. Return to `/setup` with the same private setup key and request a fresh email once. Old emails keep their original destination. As a fallback, long-press the **unopened** button and choose **Copy link address**. Select **Email link** in the original form and paste the private link. Never share it. If your mail service automatically opens links, use the numeric templates in step 1. The same options work for activation and password recovery.
- **Email code missing.** Check spam, the email templates, the Supabase Auth logs, team membership and the configured sender. Wait before requesting another code. A Supabase verification code is separate from a SkillTrail invitation code.
- **Free service limitations.** [Render Free](https://render.com/docs/free) sleeps after 15 idle minutes. Opening a sleeping site can take about a minute. The reminder scheduler runs only while the service is awake. Render Free blocks outbound SMTP ports 25, 465 and 587, including direct Gmail delivery from this app. Supabase Auth sends its own codes. Share app invitations privately by hand for the pilot. Use an always-on service with working email delivery and test timed alerts before relying on them.
- **Updates.** The [Render button](https://render.com/docs/deploy-to-render) uses manual deploys. For later releases, open the existing service and choose **Manual Deploy → Deploy latest commit**. Keep the same keys. Do not create another service for each update.
- **Optional technical check.** Run `npm run check:site -- https://YOUR-SERVICE.onrender.com` on Node 24 with the real public origin only. This checks the student page, compiled bundle and public API. Test sign-in and email separately.
