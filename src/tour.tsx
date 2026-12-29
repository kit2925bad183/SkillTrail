import { useState } from "react";
import {
  ArrowUpRight,
  ShieldCheck,
  Landmark,
  BookOpen,
  Network,
  Presentation,
  Users,
  GraduationCap,
  RotateCcw,
  Monitor,
} from "lucide-react";
import { Logo, api, type Obj } from "./core";
import "./tour.css";

const guide: Record<string, [typeof Landmark, string]> = {
  Administrator: [
    ShieldCheck,
    "Manage users, invite staff and set up classes.",
  ],
  Principal: [Landmark, "Review college participation across departments."],
  Dean: [BookOpen, "Explore campus reports and manage faculty."],
  HoD: [Network, "Check department results and teaching teams."],
  Teacher: [Presentation, "Assign quizzes and review class attendance."],
  "Class Rep": [Users, "Track class progress and post announcements."],
  Student: [
    GraduationCap,
    "Track practice, take a quiz and explore your results.",
  ],
};
export function Tour({ pages }: { pages: Obj[] }) {
  const [message, notify] = useState("");
  async function reset() {
    if (!confirm("Clear sample changes in all seven dashboards?")) return;
    try {
      await api("resetTour");
      notify(
        "Sample campus restored. Reload any dashboards you already opened.",
      );
    } catch {
      notify("Reopen the preview launcher and try again.");
    }
  }
  return (
    <main className="tourHome">
      <div className="tourWrap">
        <header>
          <Logo />
          <div>
            <img className="kitBadge" src="/brand/kit.webp" alt="" /> KIT
            Coimbatore
          </div>
        </header>
        <section className="tourBanner">
          <span>
            <Monitor size={16} /> LOCAL PREVIEW
          </span>
          <h1>Explore SkillTrail</h1>
          <p>
            Choose a role to open its dashboard. Try a quiz as a student, then
            see the results as a teacher.
          </p>
        </section>
        <div className="tourCaption">
          <h2>Choose a role</h2>
          <span>AIDS-A · 62 sample students</span>
        </div>
        <section className="tourCards" aria-label="Role dashboards">
          {pages.map(({ role, href }) => {
            const [Icon, description] = guide[role];
            return (
              <a key={role} href={href} aria-label={"Preview " + role}>
                <div>
                  <span>
                    <Icon size={24} />
                  </span>
                  <ArrowUpRight size={19} />
                </div>
                <h3>{role}</h3>
                <p>{description}</p>
              </a>
            );
          })}
          <article>
            <h3>Shared practice space</h3>
            <p>
              All seven roles use fictional data. No email or SMS is sent. Close
              the launcher to erase changes.
            </p>
            <button onClick={reset}>
              <RotateCcw size={15} /> Reset preview
            </button>
          </article>
        </section>
        {message && (
          <p className="notice" role="status">
            {message}
          </p>
        )}
        <div className="tourNote">
          For this preview, use sample details only. You can open several roles
          in separate tabs.
        </div>
      </div>
    </main>
  );
}
