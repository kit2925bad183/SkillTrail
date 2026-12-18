# SkillTrail in Codex

This is the new, independent SkillTrail project. Use this directory as the application root. Keep the app English-only and retain the user-activated logo, responsive layouts, light and dark themes and the KIT crest and SkillTrail artwork. Preserve the user's current changes. Treat campus records, configuration files and credentials as private.

- Read README.md before working. React and TypeScript are in src. The Node HTTP boundary lives in server.mjs. The authorization and workflow logic is in server/campus.mjs. Use the test fixtures only in tests or the isolated sample campus.
- In a source checkout, use Node 24, npm ci, then npm run verify. Rebuild dist with npm run build when editing the UI. Use npm run bundle:providers when changing notification packages. For Supabase SDK and helper changes, rebuild vendor/ssr.cjs via npm run bundle:ssr. For a portable Windows check without npm, use TEST-SKILLTRAIL.cmd.
- Keep tests isolated. Never reset the user's data, send real announcements, publish or change a shared cloud project without specific authorization. Preserve separate role permissions and the distinction between registration and verified participation.
- Report the checks you ran and any remaining live-service or platform limitations.

This edition supports only KIT Coimbatore. Keep role enforcement in the Node service. Before deployment read VERCEL-SETUP.txt. Keep the local preview isolated from real records.
