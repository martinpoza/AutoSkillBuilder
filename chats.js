import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import readline from "node:readline/promises";

// Where Claude Code keeps its chat history: C:\Users\<you>\.claude\projects
const HISTORY_DIR = path.join(os.homedir(), ".claude", "projects");

// Each chat file has lines like {"type":"custom-title","customTitle":"..."}. The last one is the current name.
function findTitle(filePath) {
  const text = fs.readFileSync(filePath, "utf8");
  const titles = [...text.matchAll(/"customTitle":"([^"]*)"/g)];
  return titles.length > 0 ? titles[titles.length - 1][1] : "(untitled chat)";
}

// Finds every chat file, newest first: [{ filePath, title, date, sizeKB }]
export function listChats() {
  const chats = [];
  for (const folder of fs.readdirSync(HISTORY_DIR)) {
    const folderPath = path.join(HISTORY_DIR, folder);
    if (!fs.statSync(folderPath).isDirectory()) continue;

    for (const file of fs.readdirSync(folderPath)) {
      if (!file.endsWith(".jsonl")) continue;
      const filePath = path.join(folderPath, file);
      const info = fs.statSync(filePath);
      chats.push({
        filePath,
        title: findTitle(filePath),
        date: info.mtime,
        sizeKB: Math.round(info.size / 1024),
      });
    }
  }
  return chats.sort((a, b) => b.date - a.date);
}

// Removes the hidden notes the app adds inside messages (any <tag>...</tag> block)
// and the "[Request interrupted by user]" markers.
function cleanText(text) {
  return text
    .replace(/<([a-z][\w-]*)[^>]*>[\s\S]*?<\/\1[^>]*>/gi, "")
    .replace(/\[Request interrupted[^\]]*\]/g, "")
    .trim();
}

// Takes the text out of one message. "content" is either plain text,
// or a list of blocks where only the { type: "text" } ones are words.
function getText(content) {
  if (typeof content === "string") return content;
  if (!Array.isArray(content)) return "";
  return content
    .filter((block) => block.type === "text")
    .map((block) => block.text)
    .join("\n");
}

// Reads one chat file and returns a clean conversation:
// { title, messages: [{ role: "user" | "claude", text }] }
export function loadChat(filePath) {
  const lines = fs.readFileSync(filePath, "utf8").split("\n");
  const messages = [];
  let title = "(untitled chat)";

  for (const line of lines) {
    if (line.trim() === "") continue;
    let entry;
    try {
      entry = JSON.parse(line);
    } catch {
      continue;   // a broken line: skip it
    }

    if (entry.type === "custom-title") title = entry.customTitle;
    if (entry.type !== "user" && entry.type !== "assistant") continue;
    if (entry.isSidechain) continue;        // messages of helper agents, not the main chat
    if (entry.isCompactSummary) continue;   // automatic summaries of long chats, not written by you

    const text = cleanText(getText(entry.message?.content));
    if (text === "") continue;   // tool results, hidden notes...

    const role = entry.type === "user" ? "user" : "claude";
    const last = messages[messages.length - 1];
    if (last && last.role === role) {
      last.text += "\n" + text;   // Claude's answer is often split in several lines: glue them
    } else {
      messages.push({ role, text });
    }
  }
  return { title, messages };
}

// Shows a numbered list of chats and returns the one you pick.
export async function chooseChat(howMany = 15) {
  const chats = listChats().slice(0, howMany);
  chats.forEach((chat, i) => {
    const day = chat.date.toISOString().slice(0, 10);
    console.log(`${String(i + 1).padStart(2)}. ${day}  ${chat.title}  (${chat.sizeKB} KB)`);
  });

  const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
  const answer = await rl.question("\nWhich chat? Number: ");
  rl.close();

  const chosen = chats[Number(answer) - 1];
  if (!chosen) throw new Error(`"${answer}" is not a number from the list.`);
  return chosen.filePath;
}

// Only run this part when the file is started directly (npm run chats).
if (import.meta.main) {
  const filePath = await chooseChat();
  const chat = loadChat(filePath);
  const yours = chat.messages.filter((m) => m.role === "user").length;

  console.log(`\n"${chat.title}": ${chat.messages.length} messages, ${yours} from you\n`);
  for (const message of chat.messages.slice(0, 8)) {
    const who = message.role === "user" ? "YOU   " : "CLAUDE";
    console.log(`${who}: ${message.text.replaceAll("\n", " ").slice(0, 100)}`);
  }
}