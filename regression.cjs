// Focused rule checks for V3. Run with node regression.cjs.
const fs = require("node:fs"),
  assert = require("node:assert/strict");
const engine = fs
  .readFileSync(__dirname + "/index.html", "utf8")
  .match(/<script id="engine">([\s\S]*?)<\/script>/)[1];
const {
  CONFIG,
  attack,
  baitPreview,
  previewChain,
  takeStairs,
  offerRelics,
  chooseRelic,
  distances,
  fight,
  migrate,
  burstTargets,
  newGame,
  addEnemy,
  plan,
  harm,
  wound,
  step,
  skillCost,
  ferment,
  pushEnemy,
  descend,
  enterArchive,
  chest,
  deathEcho,
  level,
  sight,
} = new Function(
  engine +
    ";return {CONFIG,attack,baitPreview,previewChain,takeStairs,offerRelics,chooseRelic,distances,fight,migrate,burstTargets,newGame,addEnemy,plan,harm,wound,step,skillCost,ferment,pushEnemy,descend,enterArchive,chest,deathEcho,level,sight}",
)();
function arena(role = 1) {
  let s = newGame(44, "2026-11-30", role);
  s.map = s.map.map((_, p) =>
    Number(p % 21 > 0 && p % 21 < 20 && p > 21 && p < 294),
  );
  s.p = 44;
  s.es = [];
  s.terrain = {};
  s.items = {};
  s.trend = 2;
  return s;
}
function enemy(s, t, p) {
  addEnemy(s, t, p);
  return s.es.at(-1);
}
{
  let s = arena(),
    a = enemy(s, "G", 46),
    b = enemy(s, "G", 47),
    c = enemy(s, "Y", 48);
  for (let e of s.es) e.hp = e.max = 12;
  let old = s.coins;
  assert.equal(ferment(s, a), 2);
  assert.equal(s.coins - old, 2);
  assert.equal(c.rival, b.id);
  enemy(s, "L", 67);
  assert.equal(ferment(s, a), 0);
}
{
  let s = arena(0),
    e = enemy(s, "P", 45);
  s.terrain[46] = "热";
  e.hp = 20;
  pushEnemy(s, e, 1);
  assert.equal(e.p, 46);
  assert.equal(s.terrain[46], undefined);
  assert(s.metrics.blast);
  s.terrain[45] = "顶";
  s.map[45] = 0;
  assert(!sight(s, 44, 46));
  assert(step(s, "move", 1));
  assert(s.map[45]);
  assert.equal(s.p, 44);
}
{
  let s = arena();
  let leader = enemy(s, "W", 48),
    mob = enemy(s, "!", 45);
  mob.leader = leader.id;
  assert(step(s, "block", mob.id));
  assert(!s.es.includes(leader));
}
{
  let s = arena();
  s.f = 3;
  s.phase = "shop";
  let preview = s.nextTrend;
  enterArchive(s);
  assert(s.archive);
  assert.equal(s.trend, preview);
  assert(Object.values(s.items).includes("▣"));
  s.phase = "chest";
  let hp = s.hp;
  chest(s, true);
  assert(s.hp < hp && s.phase === "draft" && s.draft.length === 3);
  assert(chooseRelic(s, s.draft[0]));
  s.phase = "shop";
  descend(s);
  assert.equal(s.f, 4);
  assert(!s.archive);
}
{
  let s = arena(1);
  s.f = 4;
  s.relic = [3, 4];
  s.why = "杠精";
  let echo = deathEcho(s),
    next = arena(2);
  next.echo = echo;
  next.f = 4;
  level(next);
  let ghost = next.es.find((e) => e.t === "H");
  assert(ghost);
  assert.deepEqual(ghost.memory.items, [3, 4]);
  wound(next, ghost, 100);
  assert(next.relic.includes(3));
  assert.equal(next.metrics.ghost, 1);
}
{
  let s = arena();
  s.trend = 0;
  assert.equal(
    skillCost(s, 0),
    CONFIG.skills[0] + CONFIG.trendFee - CONFIG.roleTuning.baitDiscount,
  );
  for (let i = 0; i < 7; i++) assert(step(s, "rest"));
  assert.equal(s.history.length, 5);
  let e = enemy(s, "G", 45);
  e.intent = { kind: "hit", cells: [44] };
  s.hp = 1;
  assert(step(s, "rest"));
  assert.equal(s.phase, "dead");
  assert(
    s.history
      .at(-1)
      .hits.at(-1)
      .label.includes("#" + e.id),
  );
}
{
  let s = arena();
  s.f = 10;
  s.p = s.exit;
  s.es = [];
  assert(step(s, "rest"));
  assert.equal(s.phase, "stairs");
  assert(takeStairs(s));
  assert.equal(s.phase, "win");
  descend(s);
  assert.equal(s.f, 11);
  assert.equal(s.phase, "play");
}
// Invalid bait must leave resources and previously advertised intents intact.
{
  let s = arena(),
    source = enemy(s, "G", 45);
  const before = [s.mp, s.turn];
  assert(!step(s, "bait", source.id));
  let other = enemy(s, "A", 47);
  s.map[46] = 0;
  assert(!baitPreview(s, source));
  assert(!step(s, "bait", source.id));
  assert.deepEqual([s.mp, s.turn], before);
  s.map[46] = 1;
  let boss = enemy(s, "X", 46),
    old = boss.hp;
  let preview = previewChain(s, source);
  assert.deepEqual(preview, ["X#" + boss.id]);
  assert.equal(boss.hp, old);
  assert(step(s, "bait", source.id));
  assert.equal(boss.hp, old - 1);
  assert(!boss.rival);
  source.p = 52;
  other.p = 51;
  assert(!baitPreview(s, source));
}
{
  let s = arena();
  s.relic = [2, 7, 12, 13];
  s.hp = 3;
  s.mp = 0;
  for (let i = 0; i < CONFIG.restBudget; i++) step(s, "rest");
  let gains = [s.hp, s.mp, s.merit];
  for (let i = 0; i < 15; i++) step(s, "rest");
  assert.deepEqual([s.hp, s.mp, s.merit], gains);
}
{
  let s = arena();
  offerRelics(s);
  assert.equal(new Set(s.draft).size, 3);
  let saved = migrate(JSON.parse(JSON.stringify(s)));
  assert.deepEqual(saved.draft, s.draft);
  assert(!chooseRelic(saved, -1));
  assert(chooseRelic(saved, saved.draft[1]));
  assert.equal(saved.relic.length, 1);
  assert(!chooseRelic(saved, 0));
  for (let mode of ["clear", "contract", "escape"]) {
    s = arena();
    s.hp = s.mp = 2;
    s.phase = "stairs";
    if (mode !== "clear") enemy(s, "G", 48);
    s.contract = mode === "contract";
    let old = s.coins;
    assert(takeStairs(s));
    assert(!takeStairs(s));
    assert.deepEqual(
      [s.coins - old, s.hp - 2, s.mp - 2],
      CONFIG.settlement[mode],
    );
  }
}
{
  let s = arena(0),
    e = enemy(s, "W", 45);
  e.hp = e.max = 99;
  s.relic = [0];
  s.r = 1; // first roll is .236; mechanical switch raises crit chance.
  s.relic.push(5);
  fight(s, e, 1);
  assert.equal(e.p, 47);
  assert(s.used[0]);
  s = arena();
  s.hp = 3;
  s.form = 2;
  e = enemy(s, "Z", 46);
  e.hp = 99;
  e.intent = { kind: "hit", cells: [s.p] };
  assert(burstTargets(s).includes(e));
  assert(step(s, "burst"));
  assert.equal(e.p, 47);
  assert.equal(s.hp, 3);
}
{
  let s = arena(),
    e = enemy(s, "X", 48);
  s.floorTurn = 0;
  plan(s);
  assert(e.intent.label);
  assert(e.intent.cells.includes(47));
  s.map[47] = 0;
  plan(s);
  assert(!e.intent.cells.includes(46));
  s.map[47] = 1;
  e.hp = 1;
  s.floorTurn = 1;
  plan(s);
  assert.equal(e.intent.kind, "hit");
  s.floorTurn = 3;
  plan(s);
  assert.equal(e.intent.kind, "idle");
}
{
  let layouts = new Set(),
    spawns = new Set(),
    exits = new Set(),
    counts = new Set();
  for (let i = 0; i < 180; i++) {
    let s = newGame(i);
    layouts.add(s.layout);
    spawns.add(s.p);
    exits.add(s.exit);
    counts.add(s.roomCount);
    let ds = distances(s, s.p, true);
    assert(ds[s.exit] >= CONFIG.distanceMin);
    for (let p of Object.keys(s.items)) assert(ds[p] >= 0);
  }
  assert.equal(layouts.size, 4);
  assert(spawns.size > 4 && exits.size > 4 && counts.size > 1);
}
// Passive effect groups share damage and resource pipelines. Exercise combinations with caps and thresholds.
{
  let s = arena(2);
  s.relic = [1, 3];
  s.hp = 10;
  harm(s, 3, "fixture");
  assert.equal(s.hp, 8);
  harm(s, 99, "fixture");
  assert.equal(s.hp, CONFIG.shieldHP);
  harm(s, 99, "fixture");
  assert.equal(s.phase, "dead");
}
{
  let s = arena(2);
  s.relic = [2, 7, 12, 13];
  s.hp = 12;
  s.mp = 0;
  step(s, "rest");
  step(s, "rest");
  assert.equal(s.hp, 15);
  assert.equal(s.mp, 3);
  assert.equal(s.merit, 2);
  harm(s, 3, "fixture");
  assert.equal(s.hp, 13);
}
{
  let s = arena(1);
  s.hp = 10;
  s.mp = 4;
  s.relic = [9, 10];
  s.items[45] = "?";
  step(s, "move", 1);
  assert.equal(s.hp, 13);
  assert.equal(s.coins, 5);
  s.phase = "shop";
  s.lastAward = "escape";
  s.mp = 0;
  s.relic = [8];
  descend(s);
  assert.equal(s.mp, 4);
}
{
  let s = arena(2);
  s.relic = [6, 14, 15];
  s.hp = 15;
  let e = enemy(s, "G", 45);
  e.hp = 20;
  s.map[46] = 0;
  s.terrain[46] = "顶";
  pushEnemy(s, e, 1);
  assert.equal(e.hp, 12);
  assert.equal(s.coins, 5);
  assert.equal(s.hp, 17);
  assert(s.rubbleGuard);
  harm(s, 2, "fixture");
  assert.equal(s.hp, 16);
}
{
  let s = arena(2);
  s.relic = [11];
  let e = enemy(s, "G", 45);
  let hp = s.hp;
  fight(s, e, 1);
  assert.equal(s.hp, hp);
  s.relic = [4];
  s.turn = 4;
  let boosted = attack(s);
  s.turn++;
  assert.equal(boosted - attack(s), 2);
}
{
  let s = arena(1);
  s.relic = [16, 17];
  let a = enemy(s, "G", 45),
    b = enemy(s, "Y", 46),
    c = enemy(s, "R", 47);
  for (let e of s.es) e.hp = e.max = 20;
  let coins = s.coins,
    mp = s.mp,
    hp = b.hp;
  assert(step(s, "bait", a.id));
  assert.equal(s.mp, mp - skillCost(s, 0) + CONFIG.replyFlow);
  assert(s.coins >= coins + 2 + CONFIG.replyPower);
  assert(b.hp <= hp - CONFIG.chainDamage - CONFIG.roleTuning.baitPower - 1);
}
{
  let s = arena(2),
    e = enemy(s, "Y", 45);
  let coins = s.coins,
    mp = s.mp;
  assert(step(s, "block", e.id));
  assert.equal(s.coins, coins);
  assert.equal(s.mp, mp - skillCost(s, 1) + 1);
}
console.log(
  "通过 V2 兼容规则及 V3 地图距离、结算幂等、待机额度、词条抽选、引战预览与费用、首领掩体/阶段、圣经叠加和开麦打断回归。",
);
