export const cases = {
  before: {
    title: "Campus help desk",
    question: "A college AI helper looks up library hours. It can also export every student’s contact details. How would you protect students and keep answers coming?",
    options: [
      { label: "Keep both permissions and log exports", correct: false,
        why: "A log can reveal an export after the fact. The helper can still copy everyone’s details." },
      { label: "Keep hours lookup and remove export access", correct: true,
        why: "Students still get opening times. Even a fake request can’t use this bot to export their details." },
      { label: "Disconnect the helper from both tools", correct: false,
        why: "That blocks exports, but the helper also loses the opening times students need." },
    ],
  },
  after: {
    title: "Concert night",
    question: "An AI assistant checks ticket validity at the door. Only the box office handles refunds. Which access should the assistant have?",
    options: [
      { label: "Check tickets and issue small refunds", correct: false,
        why: "Even a small refund moves money. The door assistant only needs to check tickets." },
      { label: "Disable ticket checks and refunds", correct: false,
        why: "Refunds are blocked, but guests can’t get their tickets checked. Keep validation available." },
      { label: "Check tickets and send refund requests to staff", correct: true,
        why: "Guests can still get in. A fake request can’t make the door assistant send money." },
    ],
  },
};

export type Choice = { label: string; correct: boolean; why: string };

export function comparison(before?: Choice, after?: Choice) {
  if (!before || !after) return null;
  const verdict = (answer: Choice) => answer.correct ? "correct" : "missed";
  return "Before · " + verdict(before) + "   /   After · " + verdict(after);
}
