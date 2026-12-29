import { useState } from "react";
import { ArrowRight, ChevronRight, Compass, Search } from "lucide-react";
import { useApp, isStudent, menu, PageMark, platforms } from "./core";
import { catalog } from "../server/library.mjs";
import { PlatformLogo } from "./kit";

const purposes: Record<string, string> = {
  Overview: "Your priorities and progress",
  "Platform Hub": "Connect accounts, compare results and find events",
  "Skill Map": "Explore your activity calendar and study progress",
  "Course library": "Read examples and complete short exercises",
  "Quiz studio": "Take a quiz, revisit mistakes or open assignments",
  Leaderboard: "Compare verified points and ranks",
  Discover: "Browse campus events and registration deadlines",
  Calendar: "See the month's schedule in India time",
  "My profile": "Complete your college details",
  Projects: "Record builds, links and milestones",
  Practice: "Keep a practice log and set review dates",
  Passport: "Collect certificates, awards and courses",
  "My events": "Find your saved events, registrations and attendance",
  Teams: "Organize your competition teams",
  Mentoring: "Follow up on guidance and feedback",
  Members: "See your own class roster",
  Announcements: "Share updates with your assigned students",
  Classes: "See class advisers, mentors and sections",
  Students: "Review progress in your assigned classes",
  People: "Find members and manage permitted invitations",
  "Bulk import": "Register a class from a roster",
  Reviews: "Review event evidence and attendance",
  Reports: "Check participation and export class reports",
  Audit: "Review recent administrative changes",
  "Sign-in links": "Copy a private portal address for a member",
  Inbox: "Read campus notices and reminders",
  Settings: "Manage your account, reminders and installation",
};

type Destination = {
  page: string;
  id?: string;
  title: string;
  detail: string;
  platform?: string;
};
export function Explore() {
  const { d, go } = useApp();
  const learner = isStudent(d.me);
  const [query, search] = useState("");
  const needle = query.toLowerCase().trim();
  const pages = menu(d.me.role, !!d.roleLinks || d.demo);
  const staff: Record<string, string> = {
    "Platform Hub": "Find a student and check their linked profiles",
    "Skill Map": "Compare groups and manage question sheets",
    "Quiz studio": "Review quiz results by course and class",
    "Course library": "Explore the syllabus and assigned work",
  };
  const entries: Destination[] = pages.map((page) => ({
    page,
    title: page,
    detail: (!learner && staff[page]) || purposes[page] || "",
  }));
  const shortcuts: Destination[] = [
    {
      page: "Skill Map",
      id: "sheets",
      title: "Question sheets",
      detail: "Organize problems and review practice",
    },
    ...(learner
      ? [
          {
            page: "Platform Hub",
            id: "profiles",
            title: "Profiles & streaks",
            detail: "Link a username and check practice days",
          },
          {
            page: "Platform Hub",
            id: "activity",
            title: "Activity & results",
            detail: "Explore earlier attempts, solves and contest history",
          },
          {
            page: "Platform Hub",
            id: "hackathons",
            title: "Hackathons",
            detail: "Find competitions and registration links",
          },
          {
            page: "Skill Map",
            id: "interview",
            title: "Interview prep",
            detail: "Practice for interviews",
          },
          {
            page: "Skill Map",
            id: "portfolio",
            title: "Portfolio",
            detail: "Build a personal summary of your work",
          },
        ]
      : [
          {
            page: "Platform Hub",
            id: "issues",
            title: "Needs attention",
            detail: "See partial or failed profile updates",
          },
          {
            page: "Platform Hub",
            id: "unlinked",
            title: "Missing profiles",
            detail: "Find students without linked accounts",
          },
        ]),
  ];
  const results: Destination[] = [...entries, ...shortcuts];
  if (needle) {
    for (const c of catalog)
      results.push({
        title: c.name,
        page: "Course library",
        id: c.id,
        detail: c.lessons.length + " lessons",
      });
    if (learner)
      for (const platform of platforms)
        results.push({
          title: platform,
          platform,
          page: "Platform Hub",
          id: "activity/" + platform,
          detail: "View results and linked account",
        });
    for (const e of d.events)
      results.push({
        title: e.title,
        page: "Discover",
        id: e.id,
        detail: [e.platform, e.type].filter(Boolean).join(" · "),
      });
  }
  const matches = results.filter(
    (x) =>
      pages.includes(x.page) &&
      (!needle ||
        [x.title, x.detail, x.page].join(" ").toLowerCase().includes(needle)),
  );
  if (needle) matches.sort((a, b) => rank(a) - rank(b));
  function rank(x: Destination) {
    const s = x.title.toLowerCase();
    return s === needle
      ? 0
      : s.startsWith(needle)
        ? 1
        : s.includes(needle)
          ? 2
          : 3;
  }
  const [more, expand] = useState(30);
  const open = (x: Destination) => go(x.page, x.id);
  return (
    <div className="searchResults toolFinder">
      <div className="findBox">
        <Search size={18} />
        <input
          type="search"
          placeholder="Find a feature, course or event"
          aria-label="Search pages and events"
          value={query}
          onChange={(e) => {
            search(e.target.value);
            expand(30);
          }}
          onKeyDown={(e) => {
            if (
              e.key === "Enter" &&
              !e.nativeEvent.isComposing &&
              matches.length
            )
              open(matches[0]);
          }}
        />
      </div>
      {!needle && (
        <div className="findGuide">
          <Compass size={20} />
          <span>
            <strong>{d.me.role} guide</strong>
            <small>Choose a tool to open it directly.</small>
          </span>
        </div>
      )}
      {needle && (
        <small className="findCount" role="status">
          {matches.length
            ? matches.length + (matches.length === 1 ? " match" : " matches")
            : "No matching tools, courses or events."}
        </small>
      )}
      {matches.slice(0, more).map((e, i) => (
        <button
          key={e.page + "/" + (e.id || "")}
          className="listrow"
          onClick={() => open(e)}
        >
          {e.platform ? (
            <PlatformLogo name={e.platform} />
          ) : (
            <PageMark page={e.page} />
          )}
          <span className="grow">
            <strong>{e.title}</strong>
            <small>
              {e.detail}
              {e.id && " · " + e.page}
            </small>
          </span>
          {needle && !i ? <ArrowRight /> : <ChevronRight />}
        </button>
      ))}
      {matches.length > more && (
        <button className="text" onClick={() => expand(more + 30)}>
          Show more
        </button>
      )}
    </div>
  );
}
