import { useEffect, useRef, type CSSProperties, type ReactNode } from "react";
import {
  ArrowRight,
  ArrowUpRight,
  ArrowDownRight,
  Award,
  BookOpenCheck,
  Crown,
  Flag,
  Lightbulb,
  Sparkles,
  Star,
  Target,
  Zap,
} from "lucide-react";
import { useApp, isStudent, when, type Obj } from "./core";
import { colours, lessonMoment, rankChange, roundMoment } from "./milestones";

// A local vector emoji also works on devices without a colour emoji font.
function RankFace({ up }: { up: boolean }) {
  return (
    <svg
      className="rankFace"
      viewBox="0 0 32 32"
      width="22"
      height="22"
      aria-hidden="true"
    >
      <title>{up ? "🥳" : "😔"}</title>
      <circle
        cx="16"
        cy="16"
        r="14"
        fill="#ffc039"
        stroke="#d68614"
        strokeWidth="1.1"
      />
      <circle cx="16" cy="14.6" r="12.8" fill="#ffda52" />
      <path
        d="M8 9Q10 6 15 5.6"
        stroke="#fff3ab"
        strokeWidth="2"
        fill="none"
        strokeLinecap="round"
      />
      <path
        d="M7 18h2m14 0h2"
        stroke="#ff9561"
        strokeWidth="3"
        strokeLinecap="round"
      />
      {up ? (
        <g>
          <path
            d="M8.4 14q2.2-5.5 4.5 0m6.2 0q2.3-5.5 4.5 0"
            fill="none"
            stroke="#683715"
            strokeLinecap="round"
            strokeWidth="2"
          />
          <path d="M9 18Q16 20 23 18Q22 25 16 25T9 18Z" fill="#713419" />
          <path d="M12 23.6Q16 20.4 20 23.6Q16 26.9 12 23.6Z" fill="#ff7874" />
          <path
            d="M26 0l1.5 4.5L32 6l-4.5 1.5L26 12l-1.5-4.5L20 6l4.5-1.5Z"
            fill="white"
            stroke="#f09817"
          />
        </g>
      ) : (
        <g fill="none" stroke="#693214" strokeWidth="2" strokeLinecap="round">
          <path d="M7 12q3 .5 5-2m8 0q2 2.5 5 2M8 15q2.1 2 4.4.2m7.2 0Q22 17 24 15M12 22.7q4-4 8 0" />
        </g>
      )}
    </svg>
  );
}
export function RankMovement() {
  const { d } = useApp();
  const change = rankChange(d.ranks.movement);
  if (!change) return null;
  const { up, label, previous, at } = change;
  const Arrow = up ? ArrowUpRight : ArrowDownRight;
  const day = new Date(at).toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    timeZone: "Asia/Kolkata",
  });
  return (
    <div
      key={at}
      className="rankMovement"
      role="status"
      data-direction={up ? "up" : "down"}
      title={"Last change · " + when(at, true) + " IST"}
    >
      <em>
        <Arrow size={16} strokeWidth={2.6} aria-hidden />
        {label}
        <RankFace up={up} />
      </em>
      <time dateTime={new Date(at).toISOString()}>
        From #{previous} · {day}
      </time>
    </div>
  );
}

export function ClassPlace() {
  const { d, go } = useApp();
  const place = d.ranks.list.findIndex((x: Obj) => x.me) + 1;
  if (!place) return null;
  return (
    <button className="classPlace" onClick={() => go("Leaderboard")}>
      <Award size={25} aria-hidden />
      <div>
        <small>Class Sprint</small>
        <strong>My class rank · #{place}</strong>
      </div>
      <RankMovement />
      <ArrowRight size={19} aria-hidden />
    </button>
  );
}

function Sparks() {
  return (
    <div className="sparkShower" aria-hidden>
      {Array.from({ length: 16 }, (_, i) => (
        <i
          key={i}
          style={
            {
              "--x": ((i * 37) % 99) + "%",
              "--t": ((i * 71) % 340) + "ms",
              "--tilt": ((i * 137) % 170) + "deg",
            } as CSSProperties
          }
        />
      ))}
    </div>
  );
}

type Moment = { tone: string; title: string; detail: string };
function MomentBanner({
  moment,
  children,
}: {
  moment: Moment;
  children?: ReactNode;
}) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    ref.current?.scrollIntoView({ block: "nearest" });
  }, []);
  const Icon =
    moment.tone === "gold" ? Crown : moment.tone === "mint" ? Flag : Star;
  return (
    <div
      className="studyMoment"
      role="status"
      data-shade={moment.tone}
      ref={ref}
    >
      <Sparks />
      <div className="momentSeal" aria-hidden>
        <Icon size={26} />
      </div>
      <div>
        <h3>{moment.title}</h3>
        <p>{moment.detail}</p>
        {children}
      </div>
    </div>
  );
}

export function LessonWin({
  name,
  completed,
  total,
  allDone,
  children,
}: {
  name: string;
  completed: number;
  total: number;
  allDone: boolean;
  children: ReactNode;
}) {
  return (
    <MomentBanner moment={lessonMoment(name, completed, total, allDone)}>
      <div className="lessonBars" aria-hidden>
        {Array.from({ length: total }, (_, i) => (
          <i key={i} data-done={i < completed} />
        ))}
      </div>
      {children}
    </MomentBanner>
  );
}

const praise = [
  "Spot on!",
  "Nicely reasoned!",
  "You got it!",
  "Sharp thinking!",
  "Excellent!",
];
const badges = [Sparkles, Star, Zap, Target, Award];

export function AnswerNote({
  right,
  index,
  title,
  children,
}: {
  right: boolean;
  index: number;
  title?: string;
  children: ReactNode;
}) {
  const i = Math.abs(index) % praise.length;
  const Icon = right ? badges[i] : Lightbulb;
  return (
    <section
      role="status"
      className={"qfeedback answerNote " + (right ? "great" : "retry")}
      data-shade={right ? colours[i] : "amber"}
    >
      <Icon size={28} aria-hidden />
      <div className="grow">
        <h3>{title || (right ? praise[i] : "Keep going!")}</h3>
        {children}
      </div>
    </section>
  );
}

export function TopicWin({
  name,
  all,
  children,
}: {
  name: string;
  all: boolean;
  children: ReactNode;
}) {
  return (
    <MomentBanner
      moment={{
        tone: all ? "gold" : "blue",
        title: all ? "Study lab complete!" : name + " complete!",
        detail: all
          ? "You solved every Study lab question."
          : "Every question in this topic is solved.",
      }}
    >
      {children}
    </MomentBanner>
  );
}

type ResultRun = Parameters<typeof roundMoment>[0] & { level: string };
type ResultCourse = Parameters<typeof roundMoment>[1];
export function RoundResult({
  run,
  back,
  animate,
}: {
  run: Obj;
  back: () => void;
  animate: boolean;
}) {
  const { d } = useApp();
  const course = d.studio.courses.find(
    (c: Obj) => c.id === run.course,
  ) as ResultCourse;
  const win = roundMoment(run as ResultRun, course);
  const percent = Math.round((100 * run.score) / run.size);
  const Icon =
    win.tone === "gold" ? Crown : percent < 50 ? BookOpenCheck : Award;
  return (
    <section
      className="roundWin"
      data-shade={win.tone}
      aria-label="Quiz result"
    >
      {animate && percent >= 50 && <Sparks />}
      <div className="roundCopy" role="status">
        <div className="roundKicker">
          <Icon size={18} aria-hidden />
          {win.round} · {course.name} · {run.level}
        </div>
        <h1>{win.title}</h1>
        <p>{win.detail}</p>
        {isStudent(d.me) && win.points !== undefined && win.points > 0 && (
          <div className="earned">
            <Zap size={15} fill="currentColor" aria-hidden />+{win.points}{" "}
            {win.points === 1 ? "point" : "points"} for{" "}
            {win.points === 1 ? "a new solve" : "new solves"}
          </div>
        )}
        <button className="primary" onClick={back}>
          Back to courses <ArrowRight size={16} />
        </button>
      </div>
      <div
        className="roundSeal"
        style={{ "--score": percent + "%" } as CSSProperties}
      >
        <div>
          <strong>
            {run.score} / {run.size}
          </strong>
          <small>{percent}% correct</small>
        </div>
      </div>
    </section>
  );
}
