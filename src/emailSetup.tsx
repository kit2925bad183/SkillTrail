import { useState } from "react";
import { Copy, ExternalLink } from "lucide-react";

// This guide never handles dashboard credentials or an actual email code.
// Supabase renders the placeholder for each recipient at delivery time.
const body =
  "<p>Your SkillTrail code is <strong>{{ .Token }}</strong>. Enter it within 4 minutes. Never share this code.</p>";
const subject = "Your SkillTrail verification code";

export function EmailSetup({ url }: { url?: string }) {
  const [status, announce] = useState("");
  const project = url?.match(/^https:\/\/([a-z0-9-]+)\.supabase\.co\/?$/)?.[1];
  if (!project) return null;
  async function copy(value: string, field: string) {
    try {
      await navigator.clipboard.writeText(value);
      announce(field + " copied. Paste it into Supabase.");
    } catch {
      announce("Select the text below and copy it manually.");
    }
  }
  return (
    <details className="mailGuide">
      <summary>Set up code-only emails for all roles</summary>
      <div className="mailSteps">
        <span>
          Seeing an invitation or sign-in link? The project owner can change the
          email that Supabase sends.
        </span>
        <a
          href={
            "https://supabase.com/dashboard/project/" +
            project +
            "/auth/templates"
          }
          target="_blank"
          rel="noopener noreferrer"
        >
          Open email templates <ExternalLink aria-hidden="true" />
        </a>
        <span>
          Check project <strong>{project}</strong> and confirm that Custom SMTP
          is on. Update these three templates separately.
        </span>
        <ul>
          <li>
            <strong>Invite user</strong> for new accounts
          </li>
          <li>
            <strong>Magic link or OTP</strong> for existing accounts
          </li>
          <li>
            <strong>Reset password</strong> for recovery
          </li>
        </ul>
        <span>
          Replace the entire subject and body in each template. Keep the double
          braces exactly as shown.
        </span>
        {(
          [
            ["Subject", subject],
            ["Body", body],
          ] as const
        ).map(([field, value]) => (
          <div key={field}>
            <button
              type="button"
              className="text"
              onClick={() => copy(value, field)}
            >
              <Copy aria-hidden="true" /> Copy {field.toLowerCase()}
            </button>
            <code>{value}</code>
          </div>
        ))}
        <strong role="status">{status}</strong>
        <span>
          Choose <strong>Save changes</strong> for each template. Reopen them to
          confirm the edits, then request a fresh code in SkillTrail. Old emails
          stay the same.
        </span>
      </div>
    </details>
  );
}
