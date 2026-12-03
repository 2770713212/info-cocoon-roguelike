// node test.cjs [games per policy] [first seed] [both|rush|tactical]
const fs = require("node:fs"),
  assert = require("node:assert/strict");
const engine = fs
  .readFileSync(__dirname + "/index.html", "utf8")
  .match(/<script id="engine">([\s\S]*?)<\/script>/)[1];
const api = new Function(
  engine +
    ";return {CONFIG,newGame,step,takeStairs,chooseRelic,skillCost,baitPreview,burstTargets,distances,adj,dist,visible,attack,price,buy,descend,eventChoice,affordable,mad,isBoss}",
)();
const {
  CONFIG,
  newGame,
  step,
  takeStairs,
  chooseRelic,
  skillCost,
  baitPreview,
  burstTargets,
  distances,
  adj,
  dist,
  visible,
  attack,
  price,
  buy,
  descend,
  eventChoice,
  affordable,
  mad,
  isBoss,
} = api;

// Same map knowledge, date, prior death, healing purchases and legal actions for both policies.
function relicPick(s, policy) {
  if (policy === "rush") return s.draft[0];
  const orders = [
    [0, 6, 5, 14, 15],
    [16, 17, 8, 9, 10],
    [8, 4, 2, 7, 5],
  ];
  const priority = [1, 3, ...orders[s.role], 11, 12, 2];
  return priority.find((i) => s.draft.includes(i)) ?? s.draft[0];
}
function decide(s, policy, memory) {
  const smart = policy === "tactical",
    boss = s.es.find(isBoss),
    ds = distances(s, s.p, true);
  const nearby = s.es.filter((e) => visible(s, e.p)),
    threat = (p) => s.es.filter((e) => e.intent.cells.includes(p)).length;
  const visits = memory.visits;
  visits[s.p] = (visits[s.p] || 0) + 1;
  const direct = s.floorTurn > 100 || visits[s.p] > 6;
  if (smart && !direct) {
    const threats = threat(s.p),
      cost = (i) => skillCost(s, i);
    if (mad(s) && s.form === 0) {
      let e = nearby.find((e) => dist(e.p, s.p) <= CONFIG.rantRange);
      if (e) return ["rant", e.id];
    }
    if (mad(s) && s.form === 2 && burstTargets(s).length) return ["burst"];
    const cast = nearby
      .filter((e) => baitPreview(s, e))
      .sort((a, b) => dist(a.p, s.p) - dist(b.p, s.p))[0];
    if (cast && s.mp >= cost(0) && (s.role === 1 || threats > 1))
      return ["bait", cast.id];
    const blocker = nearby.find(
      (e) =>
        !isBoss(e) &&
        (e.t === "L" || e.t === "Y" || e.t === "Z" || e.t === "H") &&
        dist(e.p, s.p) <= 3,
    );
    if (blocker && s.mp >= cost(1) && (s.role !== 2 || s.hp < 12))
      return ["block", blocker.id];
    if (
      !s.invis &&
      s.mp >= cost(2) &&
      (threats >= 2 ||
        (threats && s.hp < 12) ||
        (s.role === 2 && nearby.some((e) => dist(e.p, s.p) <= 1)))
    )
      return ["hide"];
    if (
      !nearby.length &&
      s.rests < CONFIG.restBudget &&
      s.hp <= CONFIG.hp - 2 &&
      (s.m === 1 || s.relic.includes(2) || s.relic.includes(13))
    )
      return ["rest"];
  }
  let goal = s.exit;
  if (boss && (s.p === s.exit || dist(s.p, boss.p) <= 5 || direct))
    goal = boss.p;
  if (smart && !boss && !direct) {
    let caches = Object.keys(s.items)
      .map(Number)
      .filter((p) => ["◆", "◇"].includes(s.items[p]) && ds[p] <= 9);
    if (caches.length) goal = caches.sort((a, b) => ds[a] - ds[b])[0];
  }
  if (goal === s.p && boss) goal = boss.p;
  const path = distances(s, goal, true);
  let moves = adj(s.p)
    .map((p, d) => ({ p, d }))
    .filter((x) => path[x.p] >= 0);
  if (!smart || direct) moves = moves.filter((x) => path[x.p] < path[s.p]);
  function weight({ p, d }) {
    if (!smart || direct) return path[p];
    let e = s.es.find((x) => x.p === p),
      impact = adj(p)[d],
      land = e || !s.map[p] ? s.p : p;
    let risk = s.invis ? 0 : threat(land) * (s.hp < 10 ? 5 : 2);
    let push =
      e && s.role === 0 && (!s.map[impact] || s.terrain[impact] === "热")
        ? -2
        : 0;
    return (
      path[p] +
      risk +
      push +
      (visits[p] || 0) * 0.7 +
      (s.terrain[p] === "顶" ? 0.4 : 0) -
      (s.items[p] ? 0.5 : 0)
    );
  }
  moves.sort((a, b) => weight(a) - weight(b));
  if (!moves.length) return ["rest"];
  return ["move", moves[0].d];
}
function simulate(policy, N, start) {
  const deaths = Array(10).fill(0),
    winsByRole = [0, 0, 0],
    runsByRole = [0, 0, 0],
    skills = {},
    awards = {},
    templates = {},
    relics = {},
    mechanics = {};
  let wins = 0,
    turns = 0,
    longest = 0,
    floors = 0,
    minDistance = Infinity;
  for (let i = 0; i < N; i++) {
    const role = i % 3,
      seed = start + Math.floor(i / 3),
      s = newGame(seed, "2026-11-30", role);
    runsByRole[role]++;
    // One fixed ordinary-game ghost fixture so a policy's previous death cannot alter the comparison.
    s.echo = { floor: 4, role: 1, seed: 77, items: [3], cause: "杠精" };
    let prev = 0,
      memory;
    while (s.turn < 2500 && !["win", "dead"].includes(s.phase)) {
      if (s.f !== prev) {
        prev = s.f;
        memory = { visits: {} };
        let ds = distances(s, s.spawn, true);
        assert(ds[s.exit] >= CONFIG.distanceMin);
        minDistance = Math.min(minDistance, ds[s.exit]);
        for (let p of Object.keys(s.items)) assert(ds[p] >= 0);
        floors++;
        templates[s.layout] = (templates[s.layout] || 0) + 1;
      }
      if (s.phase === "stairs") {
        takeStairs(s);
        awards[s.lastAward] = (awards[s.lastAward] || 0) + 1;
        continue;
      }
      if (s.phase === "shop") {
        if (s.coins >= price(s) && s.hp < CONFIG.hp) buy(s);
        descend(s);
        continue;
      }
      if (s.phase === "draft") {
        let id = relicPick(s, policy);
        assert(chooseRelic(s, id));
        relics[id] = (relics[id] || 0) + 1;
        continue;
      }
      if (s.phase === "event") {
        eventChoice(
          s,
          policy === "tactical" &&
            affordable(s) &&
            CONFIG.deals[s.event][3] > 0 &&
            s.hp < 18,
        );
        continue;
      }
      assert.equal(s.phase, "play");
      if (mad(s) && s.form < 0)
        s.form = policy === "rush" ? 1 : [2, 0, 1][s.role];
      let [cmd, arg] = decide(s, policy, memory);
      assert(
        step(s, cmd, arg),
        JSON.stringify({ policy, seed, cmd, arg, floor: s.f, p: s.p }),
      );
      skills[cmd] = (skills[cmd] || 0) + 1;
    }
    assert(
      s.turn < 2500,
      JSON.stringify({
        policy,
        seed,
        role,
        f: s.f,
        p: s.p,
        exit: s.exit,
        boss: s.es.filter(isBoss),
      }),
    );
    if (s.phase === "win") {
      wins++;
      winsByRole[role]++;
    } else deaths[s.f - 1]++;
    for (let k of ["pin", "blast", "saved", "ghost"])
      mechanics[k] = (mechanics[k] || 0) + (s.metrics[k] || 0);
    longest = Math.max(longest, s.turn);
    turns += s.turn;
  }
  const roleRates = winsByRole.map((v, i) => (100 * v) / runsByRole[i]);
  return {
    policy,
    N,
    start,
    wins,
    winRate: (100 * wins) / N,
    runsByRole,
    winsByRole,
    roleRates,
    roleGap: Math.max(...roleRates) - Math.min(...roleRates),
    deaths,
    peakDeathShare: (100 * Math.max(...deaths)) / Math.max(1, N - wins),
    skills,
    awards,
    mechanics,
    relics,
    templates,
    floors,
    minDistance,
    turns,
    longest,
  };
}
if (require.main === module) {
  let [n = "600", seed = "2001", which = "both"] = process.argv.slice(2);
  assert(["both", "rush", "tactical"].includes(which));
  console.log(
    JSON.stringify(
      (which === "both" ? ["rush", "tactical"] : [which]).map((p) =>
        simulate(p, +n, +seed),
      ),
      null,
      2,
    ),
  );
}
module.exports = { decide, relicPick, api };
