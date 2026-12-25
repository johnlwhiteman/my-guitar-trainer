// Works out how a practice session is going.
//
// A round is one note of the session:
//   note     the note played, from 0 for C to 11 for B
//   answers  what was answered at each try, in order: { note, seconds }, where
//            seconds is how long after the note began, or null for no answer

const WINDOW = 10; // How many notes each point of a graph is the average of
const FEWEST = 5; // A graph starts once it has this many to go on

const wasRight = ({ note, answers }) => answers.at(-1)?.note === note;
const firstTry = (round) => round.answers.length === 1 && wasRight(round);
const share = (rounds, test) => (rounds.length ? rounds.filter(test).length / rounds.length : null);
const mean = (values) => (values.length ? values.reduce((a, b) => a + b, 0) / values.length : null);

/** Measures of some rounds. Shares are from 0 to 1; anything unknown is null. */
export function measure(rounds) {
  const answers = rounds.flatMap((round) => round.answers);
  return {
    first: share(rounds, firstTry),
    right: share(rounds, wasRight),
    seconds: mean(rounds.filter(wasRight).map((round) => round.answers.at(-1).seconds)),
    tries: mean(rounds.map((round) => round.answers.length)),
    missed: answers.length ? answers.filter((answer) => answer === null).length : null,
  };
}

/** The first and second half of the session, and all of it. */
export function halves(rounds) {
  const middle = Math.floor(rounds.length / 2);
  return [rounds.slice(0, middle), rounds.slice(middle), rounds].map(measure);
}

/** How many notes in a row were right at the first try: now, and at best. */
export function streaks(rounds) {
  let now = 0;
  let best = 0;
  for (const round of rounds) {
    now = firstTry(round) ? now + 1 : 0;
    best = Math.max(best, now);
  }
  return { now, best };
}

/** The measures over the last few notes, after each note: { count, ...measures }. */
export function progress(rounds) {
  const points = [];
  for (let count = FEWEST; count <= rounds.length; count++) {
    points.push({ count, ...measure(rounds.slice(Math.max(0, count - WINDOW), count)) });
  }
  return points;
}

/** For each of the 12 notes: { asked, first, seconds, mistaken }, mistaken being the usual wrong answer. */
export function byNote(rounds) {
  return Array.from({ length: 12 }, (_, note) => {
    const mine = rounds.filter((round) => round.note === note);
    const wrong = new Map();
    for (const answer of mine.flatMap((round) => round.answers)) {
      if (answer && answer.note !== note) wrong.set(answer.note, (wrong.get(answer.note) ?? 0) + 1);
    }
    const [mistaken = null] = [...wrong].sort((a, b) => b[1] - a[1])[0] ?? [];
    const { first, seconds } = measure(mine);
    return { asked: mine.length, first, seconds, mistaken };
  });
}
