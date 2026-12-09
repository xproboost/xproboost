const source = await Deno.readTextFile(new URL("./index.ts", import.meta.url));

Deno.test("Telegram game catalog pagination buttons have matching callback routes", () => {
  const checks = [
    ["game page callback prefix", /svc_games_page_\$\{action\}_/],
    ["game page route", /data\.startsWith\("svc_games_page_"\)/],
    ["game page parser", source.includes(String.raw`svc_games_page_(svc_game|game_order)_(\d+)`)],
    ["service page callback prefix", /svc_page_\$\{gameId\}_/],
    ["service page route", /data\.startsWith\("svc_page_"\)/],
    ["service page parser", /lastIndexOf\("_"\)/],
  ] as const;
  for (const [label, pattern] of checks) {
    if (typeof pattern === "boolean" ? !pattern : !pattern.test(source)) throw new Error("Missing Telegram pagination contract: " + label);
  }
});

Deno.test("Telegram interactive help topics are displayed and routed", () => {
  for (const topic of ["orders", "account", "safety"]) {
    if (!source.includes('"help_topic_' + topic + '"')) {
      throw new Error("Missing help topic button: " + topic);
    }
    if (!source.includes(topic + ': { title:')) {
      throw new Error("Missing help topic content: " + topic);
    }
  }
  if (!source.includes('data.startsWith("help_topic_")')) {
    throw new Error("Help topic callbacks have no handler");
  }
});
