import { askOllama } from "./ollama.js";

// Joins corrections that mean the same thing into one rule.
// Returns [{ rule, messages }], the most repeated first.
export async function groupCorrections(corrections) {
  const list = corrections.map((c, i) => `${i + 1}. ${c.rule}`).join("\n");

  const prompt = `These are rules a user gave to an AI assistant:

${list}

Put rules together ONLY if they mean the same thing (like "be shorter" and "less text").
Rules about different things stay separate. Every number must appear exactly once.

Answer in JSON:
{"groups": [{"numbers": [1, 4], "rule": "one short instruction"}, {"numbers": [2], "rule": "one short instruction"}]}`;

  let groups = [];
  try {
    const answer = await askOllama({ model: "llama3.1", prompt, format: "json", showProgress: false });
    groups = JSON.parse(answer).groups ?? [];
  } catch (error) {
    console.log(`⚠️  Could not group the rules, keeping them separate: ${error.message}`);
  }

  const rules = [];
  const used = new Set();   // numbers already in a group, so nothing is counted twice

  for (const group of groups) {
    const numbers = (group.numbers ?? []).map(Number).filter((n) => corrections[n - 1] && !used.has(n));
    if (numbers.length === 0) continue;
    numbers.forEach((n) => used.add(n));

    // A rule that is alone keeps my exact words. Only joined rules use the AI's words.
    const first = corrections[numbers[0] - 1];
    rules.push({
      rule: numbers.length > 1 && group.rule ? group.rule : first.rule,
      messages: numbers.map((n) => corrections[n - 1].message),
    });
  }

  // If the AI forgot a correction, add it anyway.
  corrections.forEach((c, i) => {
    if (!used.has(i + 1)) rules.push({ rule: c.rule, messages: [c.message] });
  });

  return rules.sort((a, b) => b.messages.length - a.messages.length);
}
