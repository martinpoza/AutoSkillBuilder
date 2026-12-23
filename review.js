// The AI makes mistakes, so I decide which corrections are real.
// "ask" is a function that asks a question in the terminal.
export async function reviewCorrections(corrections, ask) {
  console.log("\nFor each one: Enter = keep, n = delete, or type a better rule.\n");
  const kept = [];

  for (const [i, correction] of corrections.entries()) {
    console.log(`${i + 1}/${corrections.length}`);
    console.log(`   You said: ${correction.message}`);
    console.log(`   Rule:     ${correction.rule}`);
    const answer = (await ask("   > ")).trim();

    if (answer.toLowerCase() === "n") continue;
    const keep = answer === "" || answer.toLowerCase() === "y";
    kept.push({ message: correction.message, rule: keep ? correction.rule : answer });
  }
  return kept;
}
