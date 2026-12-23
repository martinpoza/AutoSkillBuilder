import fs from "node:fs";
import os from "node:os";
import path from "node:path";

// Builds the text of the skill file. The part between --- tells Claude when to use it.
export function buildSkill(name, rules) {
  const ruleLines = rules.map((r) => `- ${r.rule}`).join("\n");
  const exampleLines = rules.slice(0, 5).map((r) => `- "${r.messages[0].slice(0, 150)}"`).join("\n");

  return `---
name: ${name}
description: How this user likes to work, learned from their past corrections. Use it when writing code, explaining, designing or answering this user.
---

# How to work with me

## Rules

${ruleLines}

## Things I had to correct before

${exampleLines}
`;
}

// Saves the skill as <folder>/<name>/SKILL.md and returns the path.
export function saveSkill(folder, name, text) {
  const filePath = path.join(folder, name, "SKILL.md");
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  fs.writeFileSync(filePath, text);
  return filePath;
}

// Where Claude Code looks for my skills.
export const CLAUDE_SKILLS = path.join(os.homedir(), ".claude", "skills");
