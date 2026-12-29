import { AnswerNote, TopicWin } from "./moments";
import { useState } from "react";
import { Card, useApp, type Obj, Chip } from "./core";
import { BookOpen, Lightbulb, ArrowRight, Check } from "lucide-react";
export function Study() {
  const { d, act, busy } = useApp(),
    topics = d.study as Obj[];
  const [at, set] = useState(0),
    [pos, page] = useState(0),
    [checked, mark] = useState<number | null>(null);
  const topic = topics[at],
    q = topic.questions[pos],
    seen = q.choice !== undefined,
    won = seen && q.choice === q.correct;
  const complete = (t: Obj) =>
    t.questions.filter(
      (x: Obj) => x.correct !== undefined && x.choice === x.correct,
    ).length;
  return (
    <div className="studyLayout">
      <Card
        title="Study lab"
        action={<Chip>{topics.reduce((n, t) => n + complete(t), 0)} / 30</Chip>}
      >
        {topics.map((t, i) => (
          <button
            className="listrow"
            aria-pressed={at === i}
            key={i}
            onClick={() => {
              mark(null);
              set(i);
              page(0);
            }}
          >
            <BookOpen size={18} />
            <strong className="grow">{t.title}</strong>
            <small>{complete(t)} / 5</small>
          </button>
        ))}
      </Card>
      <Card title={topic.title}>
        <div className="stack">
          <p>{topic.summary}</p>
          <div className="qoptions">
            {topic.questions.map((x: Obj, i: number) => (
              <button
                key={i}
                aria-pressed={pos === i}
                onClick={() => {
                  mark(null);
                  page(i);
                }}
              >
                {x.choice !== undefined && x.choice === x.correct ? (
                  <Check size={16} />
                ) : (
                  i + 1
                )}
              </button>
            ))}
          </div>
          <h3>{q.prompt}</h3>
          <div className="qanswers">
            {q.choices.map((x: string, i: number) => (
              <button
                key={q.id + "-" + i}
                className={
                  q.correct === i ? "right" : q.choice === i ? "wrong" : ""
                }
                disabled={busy || won}
                onClick={async () => {
                  const r = await act("study", { id: q.id, choice: i });
                  if (!r.error) mark(q.id);
                }}
              >
                <b>{"ABCD"[i]}</b>
                {x}
              </button>
            ))}
          </div>
          {seen &&
            (won &&
            checked === q.id &&
            complete(topic) === topic.questions.length ? (
              <TopicWin
                name={topic.title}
                all={topics.every((t) => complete(t) === t.questions.length)}
              >
                <p>{q.why}</p>
              </TopicWin>
            ) : (
              <AnswerNote
                key={q.id}
                right={won}
                index={pos + at}
                title={won ? undefined : "Try again"}
              >
                {q.why}
              </AnswerNote>
            ))}
          <div className="between">
            <small>Practice only · No ranking points</small>
            <button
              className="primary"
              onClick={() => {
                mark(null);
                if (pos === 4) set((at + 1) % topics.length);
                page((pos + 1) % 5);
              }}
            >
              {pos === 4 ? "Next topic" : "Next question"}
              <ArrowRight size={17} />
            </button>
          </div>
        </div>
      </Card>
    </div>
  );
}
