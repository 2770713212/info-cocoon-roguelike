// Run with node test.cjs [games] [first seed]
const fs = require("node:fs"),
  assert = require("node:assert/strict");
const source = fs
  .readFileSync(__dirname + "/index.html", "utf8")
  .match(/<script id="engine">([\s\S]*?)<\/script>/)[1];
const {
  newGame,
  CONFIG,
  step: advance,
  skillCost,
  enterArchive,
  archiveAvailable,
  chest,
  deathEcho,
  descend,
  buy,
  eventChoice,
  adj,
  dist,
  visible,
  price,
} = new Function(
  source +
    ";return {newGame,CONFIG,step,descend,buy,eventChoice,adj,dist,visible,price,skillCost,enterArchive,archiveAvailable,chest,deathEcho}",
)();
const skills = CONFIG.forms
    ? ["bait", "block", "hide", "rant", "burst"]
    : ["bait", "block", "hide"],
  roles = CONFIG.roles.map(([name, relic]) => ({
    name,
    relic,
    runs: 0,
    wins: 0,
    relicActive: 0,
    relicProcs: 0,
  })),
  casts = {},
  gamesWith = {},
  held = {},
  active = {},
  procs = {},
  skillsThis = new Set();
function step(s, cmd, arg) {
  let ok = advance(s, cmd, arg);
  if (ok && skills.includes(cmd)) {
    casts[cmd] = (casts[cmd] || 0) + 1;
    skillsThis.add(cmd);
  }
  return ok;
}
let wins = 0,
  early = 0,
  floors = 0,
  longest = 0,
  hist = {},
  turns = 0;
function check(s) {
  let reach = new Set([s.p]);
  for (let p of reach)
    for (let q of adj(p)) if (s.map[q] || s.terrain[q] === "顶") reach.add(q);
  for (let p of [s.exit, ...Object.keys(s.items).map(Number)])
    assert(reach.has(p));
  floors++;
}
function move(s) {
  if (s.floorTurn > 80 && s.floorTurn % 3 === 0) {
    step(s, "rest");
    return;
  }
  let boss = s.es.find((e) => "BX".includes(e.t)),
    goal = boss?.p ?? s.exit;
  if (s.hp < CONFIG.hp * CONFIG.mad && s.form < 0) s.form = s.role;
  if (
    s.form === 0 &&
    s.es.some((e) => visible(s, e.p) && dist(e.p, s.p) <= CONFIG.rantRange)
  ) {
    let e = s.es.find(
      (e) => visible(s, e.p) && dist(e.p, s.p) <= CONFIG.rantRange,
    );
    if (step(s, "rant", e.id)) return;
  }
  if (
    s.form === 2 &&
    s.es.filter((e) => dist(e.p, s.p) === 1).length > 1 &&
    step(s, "burst")
  )
    return;
  let near = s.es
    .filter((e) => visible(s, e.p))
    .sort((a, b) => dist(a.p, s.p) - dist(b.p, s.p));
  if (
    s.hp < CONFIG.hp - 3 &&
    (s.relic.includes(2) || s.relic.includes(12) || s.relic.includes(13)) &&
    !near.length &&
    s.floorTurn % 5 !== 0 &&
    step(s, "rest")
  )
    return;
  if (
    near.length > 1 &&
    s.mp >= skillCost(s, 0) &&
    near[0].intent.cells.includes(s.p) &&
    s.floorTurn % 3 === 0 &&
    step(s, "bait", near[0].id)
  )
    return;
  let danger = s.es.filter((e) => e.intent.cells.includes(s.p));
  if (
    near.length &&
    s.mp >= 4 &&
    !boss &&
    danger.length &&
    s.hp < 10 &&
    step(s, "block", near[0].id)
  )
    return;
  if (danger.length && s.mp >= 3 && s.hp < 12 && !s.invis && step(s, "hide"))
    return;
  let path = new Map([[goal, 0]]);
  for (let [p, n] of path)
    for (let q of adj(p))
      if ((s.map[q] || s.terrain[q] === "顶") && !path.has(q))
        path.set(q, n + 1);
  let options = adj(s.p)
    .map((p, d) => ({ p, d }))
    .filter((o) => path.get(o.p) < path.get(s.p));
  options.sort((a, b) => weight(a.p) - weight(b.p));
  function weight(p) {
    return (
      s.es.filter((e) => e.intent.cells.includes(p)).length * 2 -
      (s.items[p] ? 1 : 0)
    );
  }
  assert(options.length);
  assert(step(s, "move", options[0].d));
}
let previousDeath = null;
let N = +(process.argv[2] || 500);
for (let i = 0; i < N; i++) {
  let role = i % 3,
    s = newGame(
      Math.floor(i / 3) + +(process.argv[3] || 1),
      "2026-11-30",
      role,
    );
  s.echo = previousDeath;
  skillsThis.clear();
  roles[role].runs++;
  check(s);
  while (s.turn < 2500 && !["win", "dead"].includes(s.phase)) {
    if (s.phase === "shop") {
      while (s.coins >= price(s) && s.hp < CONFIG.hp) buy(s);
      if (archiveAvailable(s) && s.seed % 4 === 0) enterArchive(s);
      else descend(s);
      check(s);
    } else if (s.phase === "chest") {
      chest(s, s.hp > 10);
    } else if (s.phase === "event") {
      eventChoice(s, false);
    } else move(s);
  }
  assert(s.turn < 2500, "timeout seed " + s.seed);
  if (s.phase === "dead") previousDeath = deathEcho(s);
  wins += s.phase === "win";
  early += s.f <= 2;
  if (s.phase === "dead") hist[s.f] = (hist[s.f] || 0) + 1;
  else roles[role].wins++;
  roles[role].relicActive += Number(!!s.roleProcs?.[role]);
  roles[role].relicProcs += s.roleProcs?.[role] || 0;
  for (let k of skillsThis) gamesWith[k] = (gamesWith[k] || 0) + 1;
  for (let k of s.relic) {
    held[k] = (held[k] || 0) + 1;
    if (s.used[k]) {
      active[k] = (active[k] || 0) + 1;
      procs[k] = (procs[k] || 0) + s.used[k];
    }
  }
  longest = Math.max(longest, s.turn);
  turns += s.turn;
}
console.log(
  JSON.stringify(
    {
      stage: CONFIG.stage,
      N,
      wins,
      early,
      floors,
      turns,
      longest,
      roles,
      deaths: Array.from({ length: 10 }, (_, i) => hist[i + 1] || 0),
      skills: skills.map((k) => ({
        skill: k,
        runs: gamesWith[k] || 0,
        casts: casts[k] || 0,
      })),
      relics: CONFIG.relics.map(([name], i) => ({
        name,
        held: held[i] || 0,
        active: active[i] || 0,
        triggers: procs[i] || 0,
      })),
    },
    null,
    2,
  ),
);
