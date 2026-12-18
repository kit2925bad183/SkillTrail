# KIT configuration

Follow START-HERE.txt for the local Windows edition. For a source checkout use README.md. The live deployment guide is VERCEL-SETUP.txt. See SUPABASE-SETUP.txt and ALERTS.txt for verification codes, mail and SMS. Use one server and one database per installation.

Set PORT between 1024 and 65535 for a custom local port. DISABLE_DEMO=yes disables the isolated owner-only preview. A local HTTPS reverse proxy must preserve the Host header and use PUBLIC_ORIGIN set to the exact HTTPS application origin. For optional web push, set VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY and VAPID_SUBJECT. Push requires an opted-in subscription on a supported browser.

Keep .env private. Use a dedicated Supabase project and retain server-only access to skilltrail_records. SQLite and Supabase are independent. Back up the entire local data folder with the server stopped. Do not import a multi-college installation into KIT. Review inherited roles, teacher staffing and mobile consent before enabling external messages. Old memberships can be managed under People. Administrative deletion is permanent and may also remove the final linked Supabase identity. Audit entries and existing shared announcements are retained.
