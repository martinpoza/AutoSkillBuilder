# AutoSkillBuilder

I kept correcting Claude for the same things in every new chat. This program reads one of my old chats, finds my corrections, and turns them into a skill: a small file of rules that Claude Code can read by itself.

It uses a free AI that runs on my own PC, so there is nothing to pay and my chats stay private.

## What you need

- [Node.js](https://nodejs.org) 24 or newer
- [Ollama](https://ollama.com), open, with this model: `ollama pull llama3.1`
- Some chats in Claude Code

There are no packages to install.

## How to use it

```
npm start
```

1. Pick a chat from the list.
2. Wait while the AI looks for corrections. A long chat can take half an hour, so try a short one first.
3. Check each one: **Enter** keeps it, **n** deletes it, or type a better rule.
4. Give the skill a name.
5. Say **y** to install it, then open a new Claude Code chat.

| Command | What it does |
|---|---|
| `npm start` | Everything, from the start |
| `npm run again` | Skips the long wait and uses the corrections from the last run |
| `npm run chats` | Shows my chats and the start of the one I pick |

## Example

I said: *"too long, give me the short version"*

The skill says: *"Keep answers short"*

## Files

| File | What it does |
|---|---|
| `index.js` | Runs all the steps in order |
| `chats.js` | Finds and reads my chats |
| `detect.js` | The AI looks for corrections |
| `review.js` | I choose which ones are real |
| `group.js` | The AI joins the ones that mean the same |
| `skill.js` | Writes the skill file |
| `ollama.js` | Talks to the local AI |

## Good to know

- The AI is small and makes mistakes. It marks some normal messages as corrections, which is why I check them.
- Results are saved in `output/`. That folder is not on GitHub because it has pieces of my chats.
- To remove a skill, delete its folder in `.claude/skills` inside your user folder.
