import { useState } from "react";
import {
  ArrowRight,
  ChevronRight,
  CalendarDays,
  Trophy,
  Code2,
  Target,
} from "lucide-react";
import { useApp, when, Modal, Empty, className, type Obj } from "./core";
import { PlatformLogo } from "./kit";
import { metricNames, scoreEvents, type Metric } from "./progress";

const marks = {
  registered: CalendarDays,
  attended: Trophy,
  problems: Code2,
  solved: Target,
};
const rules = {
  registered:
    "KIT coding contests, hackathons and project competitions marked Registered.",
  attended:
    "Only attendance verified by KIT counts here. Each confirmed event earns 20 points.",
  problems:
    "Each problem confirmed by KIT earns 5 points. Public practice is tracked separately.",
  solved:
    "Each distinct quiz question earns one point on the first correct answer.",
};
export function Metrics() {
  const { d } = useApp();
  const student = d.me.role === "Student";
  const rows: Obj[] = student
    ? d.ranks.list.filter((x: Obj) => x.me)
    : d.ranks.list;
  const [active, select] = useState<Metric>();
  const total = (k: Metric) =>
    rows.reduce((n, x) => n + x[k], 0).toLocaleString("en-IN");
  return (
    <>
      <section
        className="metrics"
        aria-label={student ? "Your KIT record" : "KIT records in your scope"}
      >
        {(Object.keys(marks) as Metric[]).map((k, i) => {
          const Icon = marks[k];
          return (
            <button key={k} aria-haspopup="dialog" onClick={() => select(k)}>
              <div className={"statMark c" + i}>
                <Icon size={21} />
              </div>
              <div>
                <small>{metricNames[k]}</small>
                <strong>{total(k)}</strong>
              </div>
              <ChevronRight aria-hidden="true" />
            </button>
          );
        })}
      </section>
      {active && (
        <Modal title={metricNames[active]} close={() => select(undefined)}>
          <div className="detailIntro">
            <b>{total(active)}</b>
            <div>
              <strong>
                {student
                  ? "Your KIT record"
                  : d.me.role === "Class Rep"
                    ? "Your class"
                    : "Assigned classes"}
              </strong>
              <small>{rules[active]}</small>
            </div>
          </div>
          {student ? (
            <StudentRecord metric={active} />
          ) : (
            <ClassRecord rows={rows} metric={active} />
          )}
        </Modal>
      )}
    </>
  );
}
function StudentRecord({ metric }: { metric: Metric }) {
  const { d, go } = useApp();
  if (metric === "solved")
    return (
      <div className="metricRows">
        {d.studio.courses.map((course: Obj) => (
          <button
            key={course.id}
            className="listrow"
            onClick={() => go("Quiz studio", "course/" + course.id)}
          >
            <Target size={20} />
            <span className="grow">{course.name}</span>
            <strong>{course.solved} solved</strong>
            <ChevronRight size={16} />
          </button>
        ))}
      </div>
    );
  const events = scoreEvents(d.events, metric);
  return (
    <div className="metricRows">
      {events.map((e) => (
        <button
          key={e.id}
          className="listrow"
          onClick={() => go("Discover", e.id)}
        >
          <PlatformLogo name={e.platform} />
          <span className="grow">
            <strong>{e.title}</strong>
            <small>
              {when(e.starts)} · {e.platform}
            </small>
          </span>
          {metric !== "registered" && <b>{e.mine.solved || 0} solved</b>}
          <ChevronRight size={16} />
        </button>
      ))}
      {!events.length && <Empty>No matching KIT events in this view.</Empty>}
      <button
        className="text"
        onClick={() =>
          metric === "registered"
            ? go("My events")
            : go("Platform Hub", "activity")
        }
      >
        {metric === "registered" ? "My events" : "Compare with public results"}{" "}
        <ArrowRight size={15} />
      </button>
    </div>
  );
}
function ClassRecord({ rows, metric }: { rows: Obj[]; metric: Metric }) {
  const { d, go } = useApp();
  const [cid, choose] = useState("");
  const [query, search] = useState("");
  const [limit, more] = useState(12);
  const matched = rows
    .filter(
      (r) =>
        (!cid || r.classId === cid) &&
        r.name.toLowerCase().includes(query.trim().toLowerCase()),
    )
    .sort((a, b) => b[metric] - a[metric] || a.name.localeCompare(b.name));
  const hasStudents = matched.length > 0;
  return (
    <div className="metricRows">
      <div className="metricFilters">
        {d.classes.length > 1 && (
          <select
            aria-label="Filter class totals"
            value={cid}
            onChange={(e) => {
              choose(e.target.value);
              more(12);
            }}
          >
            <option value="">All assigned classes</option>
            {d.classes.map((c) => (
              <option key={c.id} value={c.id}>
                {className(c)}
              </option>
            ))}
          </select>
        )}
        <input
          type="search"
          aria-label="Search these students"
          placeholder="Find a student"
          value={query}
          onChange={(e) => {
            search(e.target.value);
            more(12);
          }}
        />
      </div>
      <small>
        {matched.length} learners · {matched.reduce((n, r) => n + r[metric], 0)}{" "}
        {metricNames[metric].toLowerCase()}
      </small>
      {matched.slice(0, limit).map((r, i) => (
        <div className="classMeasure" key={i}>
          <span>
            <strong>{r.name}</strong>
            <small>
              {r.dept} / {r.section}
            </small>
          </span>
          <progress
            value={r[metric]}
            max={matched[0][metric] || 1}
            aria-label={r.name + " " + metricNames[metric]}
          />
          <b>{r[metric]}</b>
        </div>
      ))}
      {!hasStudents && <Empty>No matching students.</Empty>}
      <div className="between">
        {matched.length > limit && (
          <button className="text" onClick={() => more(limit + 20)}>
            Show more
          </button>
        )}
        {d.me.role === "Class Rep" ? (
          <button className="text" onClick={() => go("Members")}>
            Class members <ArrowRight size={15} />
          </button>
        ) : metric === "solved" ? (
          <button className="text" onClick={() => go("Quiz studio")}>
            Quiz results <ArrowRight size={15} />
          </button>
        ) : (
          <button className="text" onClick={() => go("Reports")}>
            Event reports <ArrowRight size={15} />
          </button>
        )}
      </div>
    </div>
  );
}
