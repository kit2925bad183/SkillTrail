import { assert } from "./campus.mjs";
const topics = [
  [
    "Database systems",
    "A relational table holds rows. Keys identify records, joins connect related tables, and aggregate functions summarise groups.",
  ],
  [
    "Operating systems",
    "An operating system shares the CPU, memory and devices between processes. Scheduling and synchronisation determine whose work runs next.",
  ],
  [
    "Networks",
    "Network layers handle different jobs, from routing packets and naming machines to delivering application messages.",
  ],
  [
    "Data science",
    "Good experiments keep evaluation data separate. Select metrics that reflect the errors that matter in the problem.",
  ],
  [
    "Discrete maths",
    "Use sets to count distinct outcomes, Boolean logic to reason about conditions and arithmetic to describe patterns.",
  ],
  [
    "Software engineering",
    "A change is easier to review when its purpose is clear and small tests describe the behaviour it must preserve.",
  ],
];
const lines = `Which constraint uniquely identifies a row and disallows NULL?|Primary key|Foreign key|Check constraint|Default|A primary key supplies an unambiguous, non-null identifier. It may contain several columns.
Which SQL clause filters rows before grouping?|WHERE|ORDER BY|HAVING|LIMIT|WHERE decides which rows enter the groups. HAVING filters groups after aggregation.
A class table has 30 rows and 3 NULL scores. What does COUNT(score) return?|27|30|3|0|COUNT(column) skips nulls, so the result is 30 minus 3.
Which join retains all rows on the left even without a match?|LEFT JOIN|INNER JOIN|CROSS JOIN|RIGHT JOIN|A left outer join fills the missing right-side values with NULL.
Which transaction property prevents a partial update after failure?|Atomicity|Durability|Isolation|Indexing|Atomicity means the transaction commits completely or rolls back.
Which component selects the next ready process to run?|CPU scheduler|File manager|Linker|Compiler|The CPU scheduler selects work from the ready queue.
What is a process waiting for a disk read usually called?|Blocked|Running|Ready|Terminated|A blocked process needs an event such as I/O completion before it can run.
Round-robin uses a 4 ms quantum. Three CPU-bound tasks are ready. How long does the third wait for its first turn with zero overhead?|8 ms|4 ms|12 ms|16 ms|The first two tasks each run for four milliseconds before the third runs.
Which mechanism permits only one thread at a time into a critical section?|Mutex|Cache|Timer|Page table|A mutex grants exclusive access until its holder releases the lock.
An initially empty cache holds two pages under LRU. Which page is evicted for the final access in A B A C?|B|A|C|None|A was reused just before C. B has gone unused for longer.
Which service resolves a host name to an IP address?|DNS|FTP|SMTP|NTP|A DNS resolver looks up address records for host names.
Which device normally routes packets between different IP networks?|Router|Repeater|Hub|Keyboard|A router uses forwarding information to choose the next hop.
Which transport protocol supplies a reliable ordered byte stream?|TCP|UDP|ICMP|ARP|TCP uses sequence numbers, acknowledgments and retransmissions.
Which HTTP method normally requests an existing page without changing its state?|GET|POST|DELETE|PATCH|GET retrieves a representation and should be safe to repeat.
A connection sends 8 megabits per second. How long for 12 decimal megabytes without overhead?|12 seconds|1.5 seconds|8 seconds|96 seconds|12 MB equals 96 megabits. Dividing by 8 gives 12 seconds.
Which task predicts a continuous value such as rainfall in millimetres?|Regression|Classification|Clustering|Sorting|Regression estimates a numeric target.
Which data split should stay untouched until the final evaluation?|Test set|Training set|Validation set|Mini-batch|Choosing models on the test set can make the reported results overly optimistic.
A classifier flags 10 items. Eight are truly positive. What is its precision?|80%|20%|10%|125%|Precision divides true positives by all predicted positives. Here that is 8 out of 10.
Which summary changes least if the largest value in 2, 3, 4, 5, 9 rises to 900?|Median|Mean|Range|Maximum|The middle value is still 4. The large value changes the other three summaries.
A model has very low training error and much larger validation error. What is a likely explanation?|Overfitting|Underfitting both sets|Perfect generalisation|No variation|The model may have learned training-specific details that do not transfer.
How many subsets does a set of 4 distinct items have?|16|4|8|24|Each item has two choices, included or excluded. Two to the fourth power is 16.
What is the binary number 10110 in decimal?|22|18|20|26|The set bits contribute 16, 4 and 2.
What is the negation of every student submitted?|At least one did not submit|No student submitted|Exactly one submitted|Everyone submitted|One counterexample disproves a universal claim.
Two sets have 12 and 9 elements. They share 4 elements. How many are in their union?|17|21|25|13|The overlap was counted twice. Subtract it once from the sum.
A tree has 15 vertices. How many edges does it have?|14|15|16|105|Every finite tree with n vertices has n minus one edges.
Which test checks one function in isolation?|Unit test|Load test|Acceptance test|End-to-end test|A unit test checks one small piece of behaviour with controlled inputs.
What does a version control commit record?|A snapshot and its history link|Only a file name|A running process|A new password|A commit identifies a project snapshot and normally links to its parent commit.
Which test checks that a repaired defect has not returned?|Regression test|Usability survey|Style review|Capacity estimate|A regression test repeats a known scenario after later code changes.
A form accepts integers from 1 through 100 inclusive. Which set tests both boundaries and their nearest invalid neighbours?|0, 1, 100, 101|1, 2, 3, 4|25, 50, 75, 100|2, 99|Boundary tests check valid limits and the closest values outside them.
A task takes 10 seconds. Half can run four times faster. What is the new runtime without overhead?|6.25 seconds|2.5 seconds|5 seconds|7.5 seconds|Five seconds stay unchanged. The other five shrink to 1.25 seconds.`;
export const lessons = lines.split("\n").map((line, id) => {
  const [prompt, answer, a, b, c, why] = line.split("|");
  const choices = [a, b, c],
    correct = [
      1, 3, 0, 2, 0, 3, 1, 2, 3, 0, 2, 1, 3, 0, 1, 2, 1, 3, 0, 2, 2, 1, 3, 0, 2,
      0, 3, 2, 1, 3,
    ][id];
  choices.splice(correct, 0, answer);
  return { id, prompt, choices, correct, why };
});
export function studyView(d, m) {
  const log = d.study?.[m.id] || {};
  return topics.map(([title, summary], i) => ({
    title,
    summary,
    questions: lessons
      .slice(i * 5, i * 5 + 5)
      .map(({ id, prompt, choices, correct, why }) => ({
        id,
        prompt,
        choices,
        ...(log[id] !== undefined ? { choice: log[id], correct, why } : {}),
      })),
  }));
}
export function study(d, m, b) {
  assert(
    Number.isInteger(b.id) &&
      lessons[b.id] &&
      Number.isInteger(b.choice) &&
      b.choice >= 0 &&
      b.choice < 4,
  );
  const log = ((d.study ??= {})[m.id] ??= {});
  log[b.id] = b.choice;
}
