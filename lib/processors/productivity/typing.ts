/** Typing test scoring: WPM uses the standard 5 characters per word. */
export function scoreTyping(target: string, typed: string, ms: number) {
  let correct = 0;
  for (let i = 0; i < typed.length; i++) if (typed[i] === target[i]) correct++;
  const errors = typed.length - correct;
  const minutes = Math.max(ms, 1) / 60000;
  return {
    wpm: Math.round(correct / 5 / minutes),
    rawWpm: Math.round(typed.length / 5 / minutes),
    accuracy: typed.length ? Math.round((correct / typed.length) * 1000) / 10 : 100,
    errors,
    correct,
  };
}

export const COMMON_WORDS = (
  "the be to of and a in that have it for not on with he as you do at this but his by from they we say her she or an will my one all would there their what so up out if about who get which go me when make can like time no just him know take people into year your good some could them see other than then now look only come its over think also back after use two how our work first well way even new want because any these give day most us is was are been has had were said did may find long down made many before must through where much should very great"
).split(" ");

export const DRILLS: Record<string, string[]> = {
  "Home row": "asdf jkl; asdf jkl; ask a lad; a sad lass; flask; salad; alfalfa; dad has a flask".split("; "),
  "Top row": "qwert yuiop; we type; your pretty quiet tower; poet; quote; reporter; territory".split("; "),
  "Bottom row": "zxcv bnm; zinc; mix; cab; vex; numb; maxim; buzz; climb".split("; "),
  Numbers: "1234 5678 90; 2025; 3.14159; 42 apples; 007; 1,000,000; 98.6; 555-0100".split("; "),
  Symbols: "a@b.com; (x + y) * z; #hash; 50%; $10; a_b-c; {key: value}; [1, 2]; x != y; a && b".split("; "),
};

export function randomWords(n: number, rand: () => number = Math.random): string {
  return Array.from({ length: n }, () => COMMON_WORDS[Math.floor(rand() * COMMON_WORDS.length)]).join(" ");
}
