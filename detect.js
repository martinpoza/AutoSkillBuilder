import { askOllama } from "./ollama.js";

const GROUP_SIZE = 6;   // how many of my messages the AI reads at once

// Puts a text on one line and cuts it if it's too long.
function shorten(text, max) {
  const line = text.replaceAll("\n", " ").trim();
  return line.length > max ? line.slice(0, max) + "..." : line;
}

// Pairs each of my messages with what Claude said just before it.
function makePairs(messages) {
  const pairs = [];
  for (let i = 1; i < messages.length; i++) {
    if (messages[i].role !== "user") continue;
    pairs.push({
      number: pairs.length + 1,
      claude: shorten(messages[i - 1].text, 250),
      user: shorten(messages[i].text, 400),
    });
  }
  return pairs;
}

function buildPrompt(pairs) {
  const chat = pairs
    .map((p) => `#${p.number}\nCLAUDE SAID: ${p.claude}\nUSER REPLIED: ${p.user}`)
    .join("\n\n");

  return `You are reading a chat between a user and Claude, an AI assistant.
Label EVERY user reply as "correction" or "not".

"correction" = the user is unhappy with something Claude ALREADY DID and wants it done differently.
"not" = everything else: questions, new requests, "next step", "done", pasted errors. Most replies are "not".

Examples:
- "next part" -> not
- "how does this work?" -> not
- "I got this error: ..." -> not
- "can you also add a search box?" -> not (a new request, nothing was wrong)
- "too long, give me the short version" -> correction, rule: "Keep answers short"
- "stop using emojis" -> correction, rule: "Don't use emojis"
- "why did you delete that? I only asked you to look" -> correction, rule: "Don't change things when I only ask you to look"

Chat:
${chat}

Answer in JSON with one result per reply:
{"results": [{"number": 1, "label": "not"}, {"number": 2, "label": "correction", "mistake": "what Claude did wrong", "rule": "a short instruction for Claude"}]}`;
}

// Finds my corrections. Returns [{ message, rule }]
export async function detectCorrections(messages) {
  const pairs = makePairs(messages);
  const corrections = [];

  for (let i = 0; i < pairs.length; i += GROUP_SIZE) {
    const group = pairs.slice(i, i + GROUP_SIZE);
    console.log(`Reading messages ${i + 1}-${i + group.length} of ${pairs.length}...`);

    try {
      const answer = await askOllama({
        model: "llama3.1",
        prompt: buildPrompt(group),
        format: "json",
        showProgress: false,
      });

      for (const result of JSON.parse(answer).results ?? []) {
        const pair = group.find((p) => p.number === Number(result.number));
        if (!pair || result.label !== "correction" || !result.rule) continue;
        corrections.push({ message: pair.user, rule: String(result.rule) });
        console.log(`   found: ${result.rule}`);
      }
    } catch (error) {
      // One failed group must not stop the others.
      console.log(`   ⚠️  Skipped these messages: ${error.message}`);
    }
  }
  return corrections;
}
