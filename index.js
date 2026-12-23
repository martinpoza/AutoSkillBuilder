import fs from "node:fs";
import path from "node:path";
import readline from "node:readline/promises";
import { chooseChat, loadChat } from "./chats.js";
import { detectCorrections } from "./detect.js";
import { reviewCorrections } from "./review.js";
import { groupCorrections } from "./group.js";
import { buildSkill, saveSkill, CLAUDE_SKILLS } from "./skill.js";

const SAVED = "output/corrections.json";

// Stop early if Ollama is closed.
try {
  await fetch("http://localhost:11434");
} catch {
  console.log("Ollama is not running. Open it and try again.");
  process.exit(1);
}

// 1. Get the corrections: from the last run (npm run again) or from a chat (npm start).
let corrections;
if (process.argv[2] === "again") {
  if (!fs.existsSync(SAVED)) {
    console.log("Nothing saved yet. Run: npm start");
    process.exit(1);
  }
  corrections = JSON.parse(fs.readFileSync(SAVED, "utf8"));
} else {
  const chat = loadChat(await chooseChat());
  corrections = await detectCorrections(chat.messages);
  fs.mkdirSync("output", { recursive: true });
  fs.writeFileSync(SAVED, JSON.stringify(corrections, null, 2));
}
console.log(`\nFound ${corrections.length} possible corrections.`);

const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
const ask = (question) => rl.question(question);

// 2. I choose which ones are real.
const kept = await reviewCorrections(corrections, ask);

if (kept.length === 0) {
  console.log("\nNo corrections, so there is no skill to write.");
} else {
  // 3. Join the ones that mean the same.
  console.log("\nGrouping the rules...");
  const rules = await groupCorrections(kept);

  // 4. Write the skill file. Skill names can only have a-z, 0-9 and "-".
  const typed = await ask("\nName for the skill (Enter = mypreferences): ");
  const name = typed.toLowerCase().replace(/[^a-z0-9-]/g, "") || "mypreferences";
  const text = buildSkill(name, rules);
  console.log(`\n${text}`);
  console.log(`Saved in ${saveSkill("output", name, text)}`);

  // 5. Install it, only if I say yes.
  const exists = fs.existsSync(path.join(CLAUDE_SKILLS, name));
  const question = exists ? "You already have this skill. Replace it? (y/n) " : "Install it in Claude Code? (y/n) ";
  if ((await ask(question)).trim().toLowerCase() === "y") {
    console.log(`Installed in ${saveSkill(CLAUDE_SKILLS, name, text)}`);
  }
}
rl.close();
