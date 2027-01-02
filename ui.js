import {wardDelay,drawTiming,thinkTime,responseTime} from "./timing.js";
import {shatter} from './recast.js';
import {animate, setPowerSaving} from "./motion.js";
import {boardFit,boardPoint} from "./viewport.js";
import {breakdown,settle,exportPoints,importPoints} from "./points.js";
import { purchaseSound, sample, warmVoices, warmImpacts } from "./sound.js";
import { heroFX, configureCue, voiceEvent } from "./signature.js";
import { table, spots } from "./board.js";
import { handSign, gestures, duelSeats } from "./duel.js";
import {
  H,
  M,
  herb,
  book,
  deck,
  asset,
  runes,
  runeText,
  spells,
  spellText,
  goals,
} from "./data.js";
import {
  create, luxPoints, result, viewable,
  actionSeat,
  play,
  maxLife, healLimit,
  forged, weaponStats,
  distance,
  attacks, bonusShield, shields, weaponSlash,
  canRecast,
  mystLimit,
  useLimit,
  name,
  rune,
} from "./engine.js";
import { say, sound, soundOn, primeMusic, musicTheme, battleMusic, tickLast, stopTicks } from "./sound.js";
const el = (id) => document.getElementById(id);
const world = el("world"),
  content = el("content"),
  topbar = el("top"),
  modal = el("layer"),
  tip = el("tip"),
  floating = el("float");
const read = (k, def) => {
  try {
    return JSON.parse(localStorage.getItem("fws.release.v1." + k)) ?? def;
  } catch {
    return def;
  }
};
const set = (k, v) => {
  try {
    if (v == null) localStorage.removeItem("fws.release.v1." + k);
    else localStorage.setItem("fws.release.v1." + k, JSON.stringify(v));
  } catch {
    notify("浏览器存储不可用，此局暂时无法保存");
  }
};
const speeds = [1, 2, 2.5];
const speedLabels = ["慢速", "正常", "快速"];
const savedSettings=read("cfg",{});
let cfg = {
    sound: true,
    speed: 2,
    eco: navigator.maxTouchPoints>0 && matchMedia("(any-pointer:coarse)").matches,
    level: 0,
    scenery: 1,
    bgm: 38,
    voice: 50,
    sfx: 80,
    ambient: 80,
    altarDefaults11:true,
    ...(savedSettings?.altarDefaults11 ? savedSettings : {}),
  },
  page = "home",
  g,
  me,
  it,
  input,
  journal,
  seq = 0,
  autoT,
  clock,
  started,
  limit,
  paused = 0,
  pausedAt,
  waiting = false,
  picked = [],
  armed = null,
  filters = "全部",
  selected = 0,
  zoom,
  resumeLimit = null,
  toastT,
  drag,
  glowT;
cfg.speed = Math.min(cfg.speed, speeds.at(-1));
if (!speeds.includes(cfg.speed)) cfg.speed = 2;
if(!cfg.namedSpeeds65){
  if(cfg.speed===1)cfg.speed=2;
  cfg.namedSpeeds65=true;
  set("cfg",cfg);
}
let responseDue = false,
  spec = false,
  backtrack = null;
const esc = (t) =>
  String(t)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll('"', "&quot;");
const ico = {
  home: '<path d="M3 11l9-8 9 8M5 10v11h5v-7h4v7h5V10"/>',
  recast:
    '<path d="M20 10a8 8 0 0 0-14-3L3 10m0 0V4m0 6h6m-5 4a8 8 0 0 0 14 3l3-3m0 0v6m0-6h-6" />',
  play: '<path d="M8 4L21 12 8 20Z" fill="currentColor"/>',
  sound: '<path d="M3 9h4l5-5v16l-5-5H3zM16 8q4 4 0 8M19 4q8 8 0 16"/>',
  mute: '<path d="M3 9h4l5-5v16l-5-5H3zM16 9l6 6m0-6-6 6"/>',
  full: '<path d="M4 9V4h5m6 0h5v5m0 6v5h-5m-6 0H4v-5"/>',
  back: '<path d="M19 5L5 19M5 5l14 14"/>',
  book: '<path d="M12 6Q8 3 2 5v14q6-2 10 1 4-3 10-1V5q-6-2-10 1v14M5 9l4 .5m6 0 4-.5M5 13l4 .5m6 0 4-.5"/>',
  gear: '<path d="m9 4 1-2h4l1 2 2 1 2-.3 2 3.4-1.5 2v3.8l1.5 2-2 3.4-2-.3-2 1-1 2h-4l-1-2-2-1-2 .3-2-3.4 1.5-2v-3.8L3 8.1l2-3.4L7 5Z"/><circle cx="12" cy="12" r="3.7"/>',
  hero: '<path d="M3 6l3 1 1-2 5-2 5 2 1 2 3-1-2 6v5l-5 4v-7l4-4-6 2-6-2 4 4v7l-5-4v-5Z"/>',
  cards:
    '<rect x="7" y="3" width="13" height="18" rx="2" transform="rotate(12 14 12)"/><path d="m4 18-2-13 5-.6m7 4-3 3 2 4 3-3z"/>',
  log: '<path d="M4 5h16M4 12h16M4 19h16"/>',
  pause: '<path d="M10 5 3 12l7 7M4 12h11a6 6 0 0 1 6 6" stroke-linecap="round"/>',
  sword:
    '<path d="M4 21 17 8l3-5-5 2L3 18m2-6 7 7m8 2L7 8 4 3l5 2 12 13m-2-6-7 7" />',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 6v6l4 2"/>',
};
const I = (k) =>
  '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' +
  (ico[k] || "") +
  "</svg>";
const btn = (id, t, cls = "") =>
  '<button class="btn ' + cls + '" data-do="' + id + '">' + t + "</button>";
const round = (id, t, k) =>
  '<button aria-label="' +
  t +
  '" title="' +
  t +
  '" class="round" data-do="' +
  id +
  '">' +
  I(k || id) +
  "</button>";
const sign = (n, v = "") => '<span class="tag ' + v + '">' + n + "</span>";
const type = (x) =>
  x?.type === "武器" || x?.type === "防具" ? "装备" : x?.type;
// Portrait landmarks in a 170 x 238 card reference. Keep the title and rules outside the crop.
const faces = {
  87: [81, 45],
  88: [113, 69],
  89: [63, 56],
  90: [92, 52],
  91: [108, 49],
  92: [86, 56],
  93: [98, 40],
  94: [110, 54],
  95: [77, 57],
  96: [101, 54],
  98: [85, 80, 64],
  99: [134, 78, 50],
  100: [106, 53],
  101: [81, 54],
  102: [142, 85, 49],
  103: [91, 48, 39],
  104: [126, 116, 34],
  105: [84, 56],
  106: [94, 58],
  108: [137, 76],
  109: [76, 54],
  110: [96, 72, 97],
  111: [93, 54],
};
function faceVars(id) {
  const [x, y, w = 43] = faces[id] || [85, 70];
  return (
    "--portraitZoom:" +
    17000 / w +
    "%;--portraitX:" +
    (100 * (Math.max(6 + w / 2, Math.min(x, 164 - w / 2)) - w / 2)) /
      (170 - w) +
    "%;--portraitY:" +
    (100 * (Math.max(28 + w / 2, Math.min(y, 133 - w / 2)) - w / 2)) /
      (238 - w) +
    "%;"
  );
}
// Face centre, relative face area and source aspect ratio of the clean illustrations.
const focus = {
130:[50,46,220,1.69],131:[51,23,245,2],132:[53,15,268,1.78],
133:[49,23,222,1.695],134:[49,19,250,1.69],135:[61,35,213,2],
87:[51,18,221,1.78],88:[63,39,221,1.70],89:[41,27,277,2],90:[56,23,245,2],
91:[70,26,216,1.70],92:[49,30,240,2],93:[59,14,265,1.78],94:[72,22,197,1.7],
95:[50,20,255,1.69],96:[59,20,205,1.63],98:[66,30,138,1.64],99:[55,29,237,2.17],
100:[60,25,172,1.65],101:[48,23,212,1.7],102:[73,23,238,1.71],103:[68,24,185,1.66],
104:[65,59,145,1.86],105:[74,20,259,1.78],106:[60,19,182,1.78],108:[52,25,170,1.69],
109:[45,25,262,1.73],110:[64,37,142,2],111:[52,26,214,1.69],120:[78,35,235,1.636]
};
function artStyle(id){
 if(!focus[id])return faceVars(id);
 const [x,y,z,ratio]=focus[id];
 const align=(a,m,center)=>Math.min(100,Math.max(0,(a*m-center*100)/(m-100)));
 const wide=ratio*125/1.17;
 return "--artX:"+align(x,wide,50)+"%;--artY:"+align(y,125,34)+"%;--faceX:"+align(x,z*ratio,50)+"%;--faceY:"+align(y,z,40)+"%;--zoomFace:"+z+"%;";
}
const crop = (id, h = false, extra = "") =>
  '<span class="pic original ' +
  (h ? (focus[id]?"heroArt cleanArt ":"heroArt ") : "itemArt ") +
  extra +
  " art" +
  id +
  '" style="background-image:url(' +
  asset(id) +
  ");" +
  (h ? artStyle(id) : "") +
  '"></span>';
const portrait = (p) => crop(p.hero,true,p.valor?"valor62 ":"");
const heroCard = (id) => {
  let h = H[id];
  return (
    '<article class="paper heroPaper"><div class="illustration">' +
    crop(id, true) +
    "<strong>" +
    h.job +
    "</strong><b>♥ ♥ ♥ ♥</b></div><h2>" +
    h.title +
    " · " +
    h.n +
    '</h2><div class="rulesText">' +
    h.skills
      .map(
        ([t, k, d]) =>
          "<p><b>" +
          esc(t) +
          "</b> " +
          (k ? sign(k, k === "大招" ? "ult" : "") : "") +
          " " +
          (page === "match" ? rich(d) : d) +
          "</p>",
      )
      .join("") +
    "</div></article>"
  );
};
function forgePlus(c,stat){
  const n=forged(c,stat);
  return n ? '<em class="forgePlus">+'+n+'</em>' : "";
}
function mystCard(c) {
  let m = M[c.id],
    col = c.color || m.copies[0] || "混";
  return (
    '<article class="paper itemPaper c' +
    col + (c.copy?" copy":"") +
    '"><div class="illustration">' +
    crop(c.id) +
    "<strong>" +
    m.type +
    "</strong><b>" +
    (col==="混"?"金":col) +
    "</b></div><h2>" +
    m.n +
    '</h2><div class="rulesText">' +
    (m.atk
      ? "<h4>伤害 " +
        m.atk +
        forgePlus(c,"攻") +
        "　攻击距离 " +
        m.range +
        forgePlus(c,"距") +
        "</h4>"
      : "") +
    "<p>" +
    brief(m.text) +
    "</p>" +
    (c.faded
          ? "<b>保护已消耗</b>"
          : "") +
    "</div></article>"
  );
}
const tagCard = (c) =>
  'data-card="' +
  c.id +
  "_" +
  c.color +
  "_" +
  (c.faded ? 1 : 0) +
  "_" +
  (c.forge || "") +
  '"';
function handHTML(key) {
  const kind = key === "杀" ? "red" : key === "闪" ? "blue" : "wild";
  return (
    '<span class="handFace ' +
    kind +
    '"><span class="ink"></span><i>' +
    key +
    "</i><small><b></b>1</small></span>"
  );
}
const effects = {
  4: "夺牌",
  6: "强化杀",
  8: "防御",
  10: "夺牌",
  12: "摸牌",
  15: "多目标",
  16: "伤害",
  18: "回复",
  21: "回复／加伤",
  24: "穿透",
  25: "复活",
  26: "分牌",
  28: "选牌",
  30: "摸牌",
  32: "强化／杀",
  34: "回复／伤害",
  36: "伤害",
  38: "减伤",
  40: "破防",

  44: "加伤",
  45: "摸牌",
  48: "反制",
  52: "强制命中",
  53: "伤害",
  55: "弃牌",
  59: "弃牌",
  61: "回复",
  62: "伤害",
  68: "强化",
  72: "借刀",
  74: "追击",
  75: "夺牌",
  77: "连杀",
  121:"护盾",122:"重伤",123:"判定",
  140:"增援",141:"收回杀",142:"赏金",143:"选药",
  97: "伤害",

};
const smallCard = (c) =>
  '<span class="mini c' +
  c.color +
  (c.copy ? " copy" : "") +

  '" ' +
  tagCard(c) +
  ">" +
  crop(c.id) +
  "<i>" +
  (c.color==="混"?"金":c.color) +
  "</i><b>" +
  M[c.id].n +
  '</b><span class="kindTag">' +
  M[c.id].type +
  '</span><span class="effectTag">' +
  (effects[c.id] || "功能") +
  "</span></span>";
const spellImage = (i, detail = spellText[i]) =>
  '<span data-hint="' +
  esc(spells[i] + " · " + detail) +
  '" class="spell s' +
  i +
  '"><img src="art/' +
  spells[i] +
  (i === 0 ? ".jpg" : ".png") +
  '" alt="' +
  spells[i] +
  '"></span>';
// Single, centred glyphs share one coordinate system in draft and combat.
const runeShapes=[
  '<path d="M50 88C41 77 7 58 7 34C7 9 39 5 50 27C61 5 93 9 93 34C93 58 59 77 50 88Z"/>',
  '<path d="M50 6L59 21L56 24L62 33L55 41L60 48L54 57L61 64L50 78L39 64L46 57L40 48L45 41L38 33L44 24L41 21Z"/>'+[1,-1].map(k=>'<path transform="translate('+(k<0?100:0)+' 0) scale('+k+' 1)" d="M31 26L21 45L26 57L34 61L31 48L40 58L39 68L47 76L45 94L38 80L27 82L18 73L13 74L7 55L12 39L22 33L15 45L17 54L19 40Z"/>').join(""),
  '<path d="M48 5L56 17L58 28L78 39L70 46L55 43L39 24ZM35 24L47 43L45 49L32 41L27 30ZM19 35L30 43L24 47L16 41ZM21 49L43 56L48 75L57 85L48 95L40 88L34 69L17 54ZM53 54L62 49L83 52L77 60L61 60ZM57 65L72 65L58 82L53 75Z"/>',
  '<path d="M50 4L56 18L50 36L44 18ZM9 17L22 18L36 15L41 22L31 31ZM91 17L78 18L64 15L59 22L69 31ZM16 34L32 39L34 46L44 52L35 57L29 54L18 59L24 45ZM84 34L68 39L66 46L56 52L65 57L71 54L82 59L76 45ZM36 57L46 63L50 72L54 63L64 57L56 80L50 96L44 80Z"/>',
  '<g fill="none" stroke="currentColor" stroke-width="6.4" transform="rotate(-42 50 50)"><ellipse cx="50" cy="50" rx="25" ry="44"/><ellipse cx="50" cy="50" rx="13" ry="43"/><path d="M26 23Q2 48 24 77M74 23Q98 48 76 77M50 25V66"/></g>'
];
const runeImage=i=>'<span data-hint="'+esc(runes[i]+" · "+runeText[i])+'" class="rune glyph27 r'+i+'"><svg viewBox="0 0 100 100" aria-hidden="true" fill="currentColor">'+runeShapes[i]+'</svg></span>';
function shieldCells63(p){
  const light=bonusShield(p);
  const plain='<i class="barrier"></i>';
  if(!light)return plain.repeat(shields(p));
  const front=(p.loanShield||0)+(p.viShield||0)+(p.bowShield||0)+(p.huntShield||0);
  // Damage removes the rightmost shield first, then continues toward health.
  return plain.repeat(Math.max(0,shields(p)-front-light))+
    Array.from({length:light},(_,i)=>'<i class="barrier lux63" aria-label="光辉护盾" style="--lag63:'+i*120+'ms"></i>').join("")+plain.repeat(front);
}
const hp = (p) =>
  '<span role="meter" aria-label="生命值" aria-valuemin="0" aria-valuenow="' +
  p.hp +
  '" aria-valuemax="' +
  maxLife(p) +
  '" class="healthStrip ' +
  (p.hp >= 3 ? "healthy" : p.hp === 2 ? "worn" : "critical") +
  '">' +
  '<i class="full"></i>'.repeat(Math.max(0,p.hp)) +
  shieldCells63(p) +
  '<i class="empty"></i>'.repeat(Math.max(0,healLimit(p)-p.hp-(p.loanShield||0))) +
  '<i class="fractured34" aria-label="破碎血槽，无法回复"></i>'.repeat(p.fractures||0) +
  "</span>";
function stand(p) {
  if (p.dead) return '<span class="buried">' + name(p) + "</span>";
  const ult = H[p.hero].skills.find((o) => o[1] === "大招");
  return (
    '<div class="standFrame'+((p.hide||p.valor&&!p.valorPending||p.hero===87&&p.hp===1)&&!p.stasis&&!p.untouch&&p.inside==null?' slashVeil':'')+'">' +
    portrait(p) +
    '<div class="standCaption">' +
    (ult
      ? '<i class="ultLamp ' +
        (p.ult ? "spent" : "ready") +
        '" role="img" aria-label="' +
        esc(ult[0]) +
        (p.ult ? "已用" : "可用") +
        '"></i>'
      : "") +
    "<strong>" +
    (p.valor?"华洛":name(p)) +
    "</strong></div>" +
    manaStrip(p) +
    hp(p) +
    (!p.dead&&p.hp<=0&&!p.pendingSave?'<span class="critical27" data-hint="临死状态 · 等待救援，未获救则阵亡">临死状态</span>':"") +

    (p.id ? inventory(p) : "") +
    "</div>"
  );
}
function manaDisplay(p){
  const active=g.active===p.id,base=useLimit({...p,more:0});
  const left=active?Math.max(0,useLimit(p)-p.spent):base;
  return {left,cap:Math.max(base,left)};
}
function manaStrip(p) {
  const {left,cap}=manaDisplay(p);
  return (
    '<div class="manaStrip" data-hint="神秘牌剩余次数 ' +
    left +
    " / " +
    cap +
    '">' +
    Array.from(
      { length: cap },
      (_, i) => '<i class="' + (i < left ? "full" : "") + '"></i>',
    ).join("") +
    "</div>"
  );
}
let rotated=false,fitFrame;
const phoneMedia=matchMedia("(pointer: coarse), (any-pointer: coarse) and (max-width: 1100px)");
function fit() {
  const phone=phoneMedia.matches || (navigator.maxTouchPoints>1 && /iPad|iPhone|Macintosh/.test(navigator.userAgent));
  const css=getComputedStyle(document.documentElement);
  const safe=side=>phone?parseFloat(css.getPropertyValue("--safe-"+side))||0:0;
  const v=phone?window.visualViewport:null;
  const view=boardFit(v?.width||innerWidth,v?.height||innerHeight,
    {left:safe("left"),right:safe("right"),top:safe("top"),bottom:safe("bottom")},phone);
  rotated=view.rotated;zoom=view.scale;
  document.body.classList.toggle("phone57",phone);
  document.body.classList.toggle("turned57",rotated);
  world.style.left=(view.x+(v?.offsetLeft||0))+"px";
  world.style.top=(view.y+(v?.offsetTop||0))+"px";
  world.style.transform="translate(-50%,-50%) "+(rotated?"rotate(90deg) ":"")+"scale("+zoom+")";
  document.body.style.setProperty("--zoom",zoom);
}
function scheduleFit(){
  cancelAnimationFrame(fitFrame);fitFrame=requestAnimationFrame(fit);
}
fit();
addEventListener("resize",scheduleFit);
addEventListener("pageshow",scheduleFit);
window.visualViewport?.addEventListener("resize",scheduleFit);
window.visualViewport?.addEventListener("scroll",scheduleFit);
phoneMedia.addEventListener?.("change",scheduleFit);
function notify(t, duration=2850) {
  el("toast").textContent = t;
  el("toast").classList.add("on");
  clearTimeout(toastT);
  toastT = setTimeout(() => el("toast").classList.remove("on"), duration);
}
function targetWarning(message){
  notify(message,600);
  sound("wrong");
}
function syncSpeed43(){
  const button=topbar.querySelector('[data-do="speed"]');
  if(button)button.textContent=speedLabels[speeds.indexOf(cfg.speed)];
}
function top() {
  setPowerSaving(!!cfg.eco);
  world.classList.toggle("cardMotion642",!cfg.eco);
  const tools =
    (page === "match"
      ? round("log", "对局记录","clock") +
        round("pause", "选项","log") +
        btn("speed", speedLabels[speeds.indexOf(cfg.speed)], "tiny")
      : page==="draft" ? '<button class="draftExit40" data-do="home">'+I("home")+'回到主界面</button>' : "") +
    btn("eco",cfg.eco?"30帧 ✓":"30帧","tiny")+
    round(
      "sound",
      cfg.sound ? "关闭声音" : "开启声音",
      cfg.sound ? "sound" : "mute",
    ) +
    round("full", "切换全屏");
  topbar.innerHTML = '<button class="round menuHandle" type="button" aria-label="选项" aria-controls="gameTools" aria-expanded="false"><i></i></button><div id="gameTools" hidden>'+tools+'</div>';
}
function toggleTools(show) {
  const box = el("gameTools");
  if (!box) return;
  box.hidden = !show;
  topbar.querySelector(".menuHandle").setAttribute("aria-expanded",String(show));
}
topbar.addEventListener("click", e=>{
  if(e.target.closest(".menuHandle")){
    e.stopPropagation();
    toggleTools(el("gameTools").hidden);
  }
});
document.addEventListener("click", e=>{
  if(!e.target.closest(".menuHandle")) toggleTools(false);
},true);
document.addEventListener("keydown", e=>{
  if(e.key==="Escape" && el("gameTools") && !el("gameTools").hidden){
    e.stopImmediatePropagation();
    toggleTools(false);
    topbar.querySelector(".menuHandle").focus();
  }
},true);
function freezeClocks(){
  clearTimeout(clock);
  document.querySelectorAll(".seatTime i,.pickClock i").forEach(n=>n.getAnimations().forEach(a=>a.cancel()));
}
function home() {
  backtrack = null;
  waiting = false;
  input = null;
  stop();
  close(true);
  page = "home";
  g = null;
  delete world.dataset.dragonEnd;
  world.className = "home";
  musicTheme("home");
  top();
  content.innerHTML = mainScreen();fadeMenu654();
}
function open(html, cls = "") {
  clearArrows();
  if (!modal.children.length && page === "match") {
    stopTicks();
    pausedAt = performance.now();
    paused = 1;
    freezeClocks();
    clearTimeout(autoT);
  }
  modal.className = "on " + cls;
  tip.innerHTML = "";
  modal.innerHTML = '<div class="pane">' + html + "</div>";
  if(["home","modes","formats","rank"].includes(page))fadeMenu654(modal);
}
function close(force = false) {
  if(!force && modal.children.length && ["modes","formats","rank"].includes(page))fadeMenu654();
  modal.innerHTML = "";
  modal.className = "";
  tip.innerHTML = "";
  if (paused && !force) {
    const elapsed = performance.now() - pausedAt;
    started += elapsed;
    if (backtrack) backtrack.started += elapsed;

    paused = 0;
    resumeTask();
  }
  paused = 0;
}
function heading(t) {
  return (
    '<div class="heading"><h1>' +
    t +
    "</h1>" +
    round("close", "关闭", "back") +
    "</div>"
  );
}
const tabs = (arr, key, pref) =>
  '<div class="tabs">' +
  arr
    .map((v, i) => btn(pref + ":" + i, v, v === key ? "selected" : ""))
    .join("") +
  "</div>";
let duoMode=false;
const pointsKey=()=>duoMode?"pointsTenDuo":"pointsTenFive";
const saveKey=ranked=>(duoMode?"duo.":"")+(ranked?"ranked":"match")+".current";
const teamGoal="与队友共同击败两名对手";
const ledger=()=>read(pointsKey(),{score:null,partial:0,rows:[],entries:{}});
const bestTen=book=>book.score??"待定";
const signed=n=>n>0?"+"+n:String(n);
function fadeMenu654(node=content){
  if(!matchMedia("(prefers-reduced-motion: reduce)").matches)
    node.animate([{opacity:0},{opacity:1}],{duration:370,easing:"ease-out"});
}
function modePage652(state,title,back,body){
  close(true);
  fadeMenu654();page=state;world.className="home ranked56";top();
  content.innerHTML=astral()+'<section class="league56 select652">'+
    btn(back,"‹　返回","back56")+'<h1>'+title+'</h1>'+body+'</section>';
}
function modes54(){
  modePage652("formats","选择玩法","home",'<section class="formats646">'+
    ["五人身份局","2v2 团队战"].map((title,i)=>'<button class="format651" data-do="format651:'+i+'"><h3>'+title+'</h3><p>'+(i?"双方各两名英雄 · 队伍公开 · 独立积分":"随机身份 · 仅执政官公开")+'</p></button>').join("")+'</section>');
}
function format651(i){
  duoMode=i===1;
  modePage652("modes",duoMode?"2v2 团队战":"五人身份局","acceptNotice",
    '<div class="mode54">'+btn("rank54:"+i,"积分模式","rank54")+btn("training54:"+i,"训练模式","train54")+'</div>');
}
function rank54(){
  const saved=read(saveKey(true)), book=ledger();
  close(true);
  fadeMenu654();page="rank";world.className="home ranked56";top();
  content.innerHTML=astral()+'<section class="league56" aria-label="积分模式">'+
    btn("return56","‹　返回","back56")+
    '<h1>'+(duoMode?'2v2 积分':'积分模式')+'</h1><div class="laurel56"><span>十局最高分</span><strong style="font-size:'+Math.min(132,550/String(bestTen(book)).length)+'px">'+bestTen(book)+'</strong><small>本组进度　'+(book.rows.length%10)+' / 10 局</small></div>'+
    btn(saved?"continue54":"go54",saved?"继续对局":"选择英雄","enter56")+
    '<nav>'+btn("out55","导出积分","tiny")+btn("in55","导入积分","tiny")+'</nav></section>';
}
function transfer55(out){
  if(!out&&read(saveKey(true)))return notify("请先完成本机积分对局");
  open(heading(out?"导出积分":"导入积分")+'<div class="mode54 transfer55"><span>'+
    (out?"在新设备导入此码，恢复积分和结算记录":"粘贴继承码，核对后再替换本机积分")+
    '</span><textarea id="code55" aria-label="积分继承码" spellcheck="false" autocapitalize="off" '+(out?"readonly":"")+
    '></textarea><span id="status55" role="status">仅包含已结算的对局，不会自动同步</span><div class="rankActions">'+
    btn("enter54","返回","tiny")+btn(out?"copy55":"preview55",out?"复制继承码":"核对积分","gold")+'</div></div>',"compact");
  if(out)el("code55").value=(duoMode?"DUO.":"")+exportPoints(ledger());
}
let settling=false;
function quick54(){
  if(settling || page!=="match" || !input || g.finished || (!me.dead && !(g.ranked && paused)))return;
  g.spectate=true;
  waiting=false;
  close(true);paused=0;stop();
  const session=g,iterator=it;
  settling=true;world.inert=true;
  let count=0,n={done:false,value:input};
  function pump(){
    try{
      if(g!==session||iterator!==it){settling=false;world.inert=false;return}
      const until=performance.now()+8;
      do{
        if(++count>30000)throw Error("AI settlement exceeded safety budget");
        const a=n.value;
        n=iterator.next(a.takeover?.()??a.def);
      }while(!n.done&&performance.now()<until);
      if(!n.done){setTimeout(pump,0);return}
    }catch(err){
      settling=false;world.inert=false;console.error(err);
      home();notify("快速结算中断，已保留原进度");return;
    }
    settling=false;world.inert=false;
    dispatch(n);
  }
  pump();
}
function start() {
  const labels = ["正常", "硬核"];
  const choice = cfg.level ? 1 : 0;
  open(
    heading(duoMode?"2v2 训练":"五人训练") +
      '<div class="lobby difficulty47"><h3>选择对手难度</h3>' +
      tabs(labels, labels[choice], "difficulty") +
      btn("go", "选择英雄", "gold huge") +
      (read(saveKey(false)) ? btn("resume", "读取存档") : "") + btn("format651:"+Number(duoMode),"‹ 返回模式选择","tiny") +
      "</div>",
    "compact",
  );
}
function library(heroes = true) {
  const list = heroes ? herb : book;
  let typeList = [
    "全部",
    ...new Set(list.map((x) => (heroes ? x.job : type(x)))),
  ];
  let data = list.filter(
    (x) => filters === "全部" || (heroes ? x.job : type(x)) === filters,
  );
  if (!data.find((x) => x.id === selected)) selected = data[0].id;
  open(
    heading(
      (heroes ? "英雄图鉴" : "神秘牌图鉴") +
        " <small>" +
        (heroes ? herb.length+" 位英雄" : book.length + " 种 · " + deck.length + " 张") +
        "</small>",
    ) +
      '<div class="collection"><div>' +
      tabs(typeList, filters, "filter") +
      '<section class="album">' +
      data
        .map(
          (x) =>
            '<button class="tile ' +
            (x.id === selected ? "chosen" : "") +
            '" data-do="item:' +
            x.id +
            '">' +
            crop(x.id, heroes) +
            "<b>" +
            x.n +
            "</b>" +
            (heroes ? "" : "<i>×" + x.copies.length + "</i>") +
            "</button>",
        )
        .join("") +
      '</section></div><aside id="reading"></aside></div>',
    heroes ? "heroes" : "items",
  );
  modal.dataset.types = JSON.stringify(typeList);
  readCard();
}
function readCard() {
  let m = M[selected];
  el("reading").innerHTML = H[selected]
    ? heroCard(selected)
    : mystCard({ id: selected }) +
      '<p class="colorrow">' +
      [...m.copies].map((x) => sign(x==="混"?"金":x, "c" + x)).join("") +
      "</p>";
}
function rules() {
  const sections = [
    [
      "2v2 团队战",
      "蓝红两队各两人。随机决定先手，顺时针按先手、对方两人、先手队友循环。所有人使用普通手牌，消灭对方全队获胜。仅启迪有击杀和助攻赏金，悬赏令照常生效。2v2 积分独立，胜方每人 +10，每击杀一人另加 2 分，负方每人 −10。",
    ],
    [
      "身份与胜利",
      "每局五人。随机顺序选将，各自只知道自己的行动顺位。对局开始时，执政官作为一号位先手，随后顺时针行动。仅执政官亮明身份，其他身份仅本人可见，阵亡后仍然保密，终局结算时公开。",
      "执政官和护卫消灭反派及潜客即获胜。执政官阵亡且反派仍有人存活，反派获胜。潜客最后独活时独胜。若反派已全部阵亡，护卫和潜客继续决斗。救援结束确认阵亡后，若胜负已定，立即进入结算。",
    ],
    [
      "手牌与距离",
      "初始 4 点生命，坚韧初始 5 点。灰格为普通护盾，金色流光格为光辉护盾。护盾先抵挡伤害，再扣生命。额外护盾可叠加，先于固定槽消耗。所有英雄（包括执政官）的手牌库均为三杀三闪，起手自选四张。主宰每回合杀的使用上限 +1。摸牌阶段先自选两张手牌，再从神秘牌库底摸一张神秘牌（卡牌大师摸两张），手牌最多六张。手牌背面均为一金币，花费、使用和弃置后回到自己的手牌库。",
      "每回合默认可使用一次杀。距离按存活英雄的最短座次计算。受到杀时可打出闪抵挡，响应打出的杀不扣主动次数。",
    ],
    [
      "购买与弃牌",
      "常规回合可用至少 2 张手牌，从牌库顶等量购买一次神秘牌，仅剩最后一张时可单买。精密允许分两次购买。默认每回合可使用四张神秘牌，巫术为五张。回合外响应不占次数。",
      "弃牌阶段手牌默认保留三张，神秘牌默认保留四张（巫术五张）。武器和防具各一件。武器可卸下或替换。",
    ],
    [
      "重铸",
      "每回合可重铸一次，不占神秘牌次数。普通英雄可重铸幕刃缔约、锻造和钢铁弩炮。",
      "主动重铸每张牌补摸一张神秘牌。普通弃置、弃牌阶段和被拆牌均不补摸。黑默丁格可一次重铸任意张神秘牌，全部重铸再补摸一张手牌和一张神秘牌。",
    ],
    [
      "临死与赏金",
      "临死时可自己支付金币买活。首次花费 2 金币，之后花费 3 金币。启迪可用 2 金币买活自己或其他英雄。腐败药水可救自己或他人。从自己开始依次询问，获救后生命回复至 1 点。临死者不能救援其他英雄。致命伤害不触发受伤技能。",
      "未救活者阵亡，佛耶戈可通过君命接管阵亡者的资源。仅启迪可获得击杀赏金 2 张或助攻赏金 1 张。整局曾对阵亡者扣血且仍存活的非击杀者各计一次助攻。悬赏令另算。受牌库和消耗战限制。仅在其他英雄的常规回合结束时可传送，传送的额外回合跳过摸牌，不能买牌或再次传送，不提前结算延迟效果。及时救难的额外回合可以摸牌、购买，常规准备与延迟效果仍等到原定回合。",
    ],
    [
      "消耗战",
      "最后十张显示倒计数。牌库耗尽后，禁止从手牌库摸牌，悬赏令是例外。指定一名其他英雄，目标阵亡且对局继续时，发布者获得 3 张手牌，最多补至容量上限。转移手牌时保留原牌面。",
      "每个有出牌阶段的普通回合至少出牌或弃置一张牌，否则受到 1 点无来源伤害。可主动弃牌或卸下装备，单独发动技能不算。",
    ],
    [
      "操作与时间",
      "点击手牌再选目标，或拖向目标后松开。右键或 Esc 取消。悬停查看详情，点击英雄查看公开信息。",
      "每次决策 20 秒，成功行动后重置。普通响应通常 15 秒，判定 10 秒，闪现、传送、法杖庇护最多 10 秒。可随时暂停。传送先到先得，获得全新出牌次数。",
    ],
    [
      "符文与召唤师技能",
      ...runes.map((v, i) => v + " · " + runeText[i]),
      ...spells.map((v, i) => v + " · " + spellText[i]),
    ],
  ];
  open(
    heading("游戏规则") +
      '<section class="guide">' +
      sections
        .map(
          ([h, ...a]) =>
            "<section><h3>" +
            h +
            "</h3>" +
            a.map((x) => "<p>" + x + "</p>").join("") +
            "</section>",
        )
        .join("") +
      "</section>",
    "guidebook",
  );
}
const scenery = [["雾隐峡谷","rift"],["落日圣坛","arena-f4a"],["绯月烬城","ember667"],["霓晶雷域","neon665"]];
if(!Number.isInteger(cfg.scenery)||!scenery[cfg.scenery]){
  cfg.scenery=1;
  set("cfg",cfg);
}
function backdrop(i){return "url(art/"+["map660","altar660","ember667","arena6651"][i]+".webp)"}
function setBackdrop(){
  world.dataset.terrain=scenery[cfg.scenery][1];
  world.style.setProperty("--arena-art",backdrop(cfg.scenery));
}
setBackdrop();
function settings() {
  open(
    heading("设置") +
      '<div class="lobby"><h3>播放速度</h3>' +
      tabs(
        speedLabels,
        speedLabels[speeds.indexOf(cfg.speed)],
        "rate",
      ) +
      "<p>仅加快 AI 和动画，保留玩家的思考时间。</p>" +
      '<h3>对局背景</h3><div class="scenery">'+scenery.map(([name],i)=>
        '<button data-do="scenery:'+i+'" aria-pressed="'+(i===cfg.scenery)+'" style="background-image:'+backdrop(i)+'"><span>'+name+'</span></button>'
      ).join("")+"</div>"+
      [
        ["bgm", "背景音乐"],
        ["voice", "英雄语音"],
        ["ambient", "环境音"],
        ["sfx", "游戏音效"],
      ]
        .map(
          ([k, t]) =>
            "<label>" +
            t +
            '<input type="range" min="0" max="100" value="' +
            cfg[k] +
            '" data-opt="' +
            k +
            '"><output>' +
            cfg[k] +
            "</output></label>",
        )
        .join("") +
      btn("close", "完成", "gold") +
      "</div>",
    "compact",
  );
}
function pause() {
  open(
    heading("选项") +
      '<div class="lobby"><p>对局和倒计时已暂停，进度已保存在本机。</p>' +
      btn("close", "返回对局", "gold") +
      btn("settings", "设置") +
      (g.ranked ? btn("confirmQuick","快速结算") : "") +
      btn("rules", "游戏规则") +
      btn("home", "退出游戏至主菜单") +
      "</div>",
    "compact",
  );
}
soundOn(cfg);
const portraits = [...herb,...book,{id:97},{id:0},{id:1},{id:60}].map((h) => {
  const im = new Image();
  im.src = asset(h.id);
  return im;
});
for(const url of [...spells.map((v,i)=>"./art/"+v+(i?".png":".jpg")),asset(2), backdrop(cfg.scenery).slice(4,-1)]){
 const im=new Image();im.src=url;portraits.push(im);
}
async function enterHeroes() {
  primeMusic("draft");
  const progress = document.createElement("div");
  progress.className = "heroLoading";
  progress.setAttribute("role","status");
  progress.innerHTML =
    "<strong>英雄集结中！</strong><progress value='0' max='" +
    portraits.length +
    "'></progress>";
  world.append(progress);
  const session = g;
  await Promise.allSettled(
    portraits.map(async (im) => {
      try {
        await im.decode();
      } catch {
        im.src = im.src.split("?")[0] + "?retry";
        await im.decode();
      } finally {
        progress.lastChild.value++;
      }
    }),
  );
  progress.remove();
  if (g === session && page === "draft") dispatch({ value: input });
}
function intro() {
  if(g.duo){
    const order=Array.from({length:4},(_,i)=>g.ps[(i+g.boss)%4]);
    open('<div class="roleIntro"><small>2v2 团队战</small><strong>蓝方</strong><p>'+teamGoal+'</p><p>顺时针行动 · 你是第 '+actionSeat(g,0)+' 位</p><p>'+order.map(x=>x===me?"你":x.role===me.role?"队友":"对手").join(" → ")+'</p>'+btn("draft","选择英雄","gold huge")+'</div>',"compact");
    return;
  }
  let role = me.role;
  open(
    '<div class="roleIntro"><small>你的身份</small><strong>' +
      role +
      "</strong><p>" +
      goals[role] +
      "</p><p>你是 " +
      actionSeat(g, me.id) +
      " 号位 · 第 " +
      actionSeat(g, me.id) +
      " 个行动</p><p>英雄选择顺序随机，执政官先手</p>" +
      btn("draft", "选择英雄", "gold huge") +
      "</div>",
    "compact",
  );
}
let loadout = {},
  focusHero = null;
function astral(){
  return '<div class="press660" aria-hidden="true"></div>';
}
function crest(){
  return '<div class="mast660"><svg viewBox="0 0 640 360" aria-hidden="true"><path fill="#060810" d="M8 166L146 135 38 68 230 118 273 6 340 98 565 16 511 120 636 107 540 192 623 247 447 223 419 349 296 256 48 331 111 231 0 247Z"/><path fill="#ffb11f" d="M26 165L197 150 90 93 235 133 271 28 319 132 542 34 472 137 597 119 505 183 587 225 431 205 416 317 321 228 83 306 171 202 17 238Z"/><path fill="#d2221c" d="M4 210L180 133 74 146 399 56 345 89 613 39 560 84 631 77 527 150 624 122 549 191 613 184 387 255 434 231 104 317 164 270 13 297 98 237 15 253 132 174Z"/><path fill="#fff2b7" d="M51 281L312 215 100 277ZM337 94L620 29 425 82ZM65 127L189 123 39 141Z"/></svg><h1>符文<span>杀</span></h1></div>';
}
function mainScreen() {
  return (
    astral() +
    '<section class="atrium">' +
    crest() +
    '<button class="enterGame" data-do="start">开始游戏</button><nav>' +
    [
      ["heroes", "英雄图鉴", "hero"],
      ["cards", "神秘牌图鉴", "cards"],
      ["rules", "游戏规则", "book"],
      ["settings", "设置", "gear"],
    ]
      .map(
        ([k, t, i]) => '<button data-do="' + k + '">' + I(i) + t + "</button>",
      )
      .join("") +
    '</nav></section>'
  );
}
function gearSelect(k, labels, ico) {
  const all = k === "rune" && (me.hero || focusHero) === 106;
  return (
    '<div class="preGear"><strong>' +
    (k === "rune" ? "符文" : "召唤师技能") +
    "</strong>" +
    labels
      .map(
        (n, i) =>
          '<button aria-pressed="' +
          (all || loadout[k] === i) +
          '" data-do="pre' +
          k +
          ":" +
          i +
          '" ' +
          (!me.hero || all || (me.hero && k === "rune" && input.kind === "spell")
            ? "disabled"
            : "") +
          ">" +
          ico(i) +
          "<span>" +
          n +
          "</span><small>"+esc((k==="rune"?runeText:spellText)[i])+"</small></button>",
      )
      .join("") +
    "</div>"
  );
}
function prep() {
  const holder = el("prep");
  if (holder)
    holder.innerHTML =
      gearSelect("rune", runes, runeImage) +
      gearSelect("spell", spells, spellImage);
}
function crossScene(duration=950) {
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const veil = document.createElement("div");
  veil.className = "riftVeil";
  world.append(veil);
  animate(veil, 
    [
      { opacity: 0.96, transform: "scale(1.045)" },
      { opacity: 0, transform: "scale(1)" },
    ],
    { duration, easing: "ease-in-out" },
  ).onfinish = () => veil.remove();
}

const heroMarkup63=new Map();
function renderPreview63(id){
  clearTimeout(renderPreview63.timer);
  const panel=el("selected");
  if(!panel || panel.dataset.shown===String(id))return;
  if(!heroMarkup63.has(id)){
    const template=document.createElement("template");
    template.innerHTML=heroCard(id);
    heroMarkup63.set(id,template.content.firstElementChild);
  }
  panel.dataset.shown=id;
  panel.replaceChildren(heroMarkup63.get(id));
}
function loadoutSeats(){
  return '<div class="gearSeats">'+[...g.ps].sort((p,q)=>actionSeat(g,p.id)-actionSeat(g,q.id)).map(p=>{
    const side=g.duo?(p.role===me.role?"ally":"enemy"):"neutral";
    const label=p===me?"你":g.duo?(side==="ally"?"友":"敌"):"";
    return '<div class="'+side+'" title="'+esc(name(p))+'"><div>'+portrait(p)+'</div><b>'+actionSeat(g,p.id)+'</b>'+(label?'<i>'+label+'</i>':'')+'<span><strong'+(name(p).length>4?' class="wideName"':'')+'>'+esc(name(p))+'</strong></span></div>';
  }).join("")+'</div>';
}
function draft(a) {
  if(a.kind==="hero"){musicTheme("draft");primeMusic("play")}
  if (!content.querySelector(".selectionHall") || a.kind === "draw")
    crossScene(a.kind==="draw"?390:950);
  if (a.kind === "draw") {
    warmImpacts(g.ps.map(p=>p.hero));
    content.innerHTML =
      astral() +
      '<section class="setup"><h1>起手牌</h1><div id="timer"></div><div id="prompt"></div></section>';
    promptBox(a);
    return;
  }
  const hero = a.kind === "hero",
    mine = a.who === 0,
    id = focusHero || null;
  const state = !mine
    ? "等待其他玩家选择英雄"
    : hero
      ? "选择你的英雄"
      : a.kind === "rune"
        ? "选择符文和召唤师技能"
        : me.hero === 106
          ? "全符文生效 · 选择召唤师技能"
          : "选择召唤师技能";
  if(!hero){
    crossScene(500);
    content.innerHTML=astral()+'<section class="selectionHall load581"><header><b>'+state+
      '</b><div id="timer"></div></header><div class="draftRole" data-hint="'+esc(g.duo?teamGoal:goals[me.role])+'">'+
      '<span>'+(g.duo?'队伍':'身份')+' <b>'+esc(me.role)+'</b></span><span>第 <b>'+actionSeat(g,me.id)+'</b> 顺位</span>'+
      '</div>'+loadoutSeats()+'<div id="prep"></div><div id="confirmHero">'+draftCommit(a)+'</div></section>';
    prep();return;
  }
  const panel=content.querySelector(".selectionHall:not(.load581)");
  if(panel){
    panel.querySelector("header>b").textContent=state;
    if(!mine)el("timer")?.replaceChildren();
    const rows=panel.querySelectorAll(".seatList>div");
    g.draftOrder.forEach((seat,i)=>{
      const x=g.ps[seat],row=rows[i];
      row.classList.toggle("pickingNow",seat===a.who);
      if(x.hero && !row.querySelector(".heroArt"))row.firstElementChild.innerHTML=portrait(x);
      row.querySelector("b").textContent=x.hero?name(x):seat===a.who?"选择中":"待选择";
    });
    const used=new Set(g.ps.map(x=>x.hero));
    for(const tile of panel.querySelectorAll(".draftTiles button")){
      const h=+tile.dataset.hover,taken=used.has(h);
      tile.classList.toggle("fadedTile",taken);
      tile.classList.toggle("lockedPick",h===(me.hero||focusHero));
      tile.disabled=!mine||taken;
      if(tile.disabled)delete tile.dataset.do;
      else tile.dataset.do="draftPick:"+h;
    }
    el("confirmHero").innerHTML=draftCommit(a);
    if(id)renderPreview63(id);
    return;
  }
  content.innerHTML =
    astral() +
    '<section class="selectionHall"><header><b>' +
    state +
    '</b><div id="timer"></div></header><aside class="seatList"><h2>按顺序选择英雄</h2>' +
    g.draftOrder
      .map((id) => g.ps[id])
      .map(
        (x) =>
          '<div class="' +
          (x.id === a.who ? "pickingNow" : "") +
          '"><div>' +
          (x.hero ? portrait(x) : "<em>◇</em>") +
          "</div><span>" +
          (x === me ? "你 · " + actionSeat(g, me.id) + " 号位" : g.duo?(x.role===me.role?"队友":"对手")+" · "+actionSeat(g,x.id)+" 号位":"其他玩家") +
          "<b>" +
          (x.hero ? name(x) : x.id === a.who ? "选择中" : "待选择") +
          "</b></span></div>",
      )
      .join("") +
    "<p>第 " +
    actionSeat(g, me.id) +
    " 个行动　<strong>" +
    me.role +
    "</strong></p><small>" +
    (g.duo?teamGoal:goals[me.role]) +
    '</small></aside><div class="draftTiles">' +
    herb
      .map((h) => {
        const taken = g.ps.some((p) => p.hero === h.id);
        return (
          '<button class="' +
          (taken ? "fadedTile " : "") +
          (h.id === (me.hero || focusHero) ? "lockedPick" : "") +
          '" data-hover="' +
          h.id +
          '" ' +
          (hero && mine && !taken
            ? 'data-do="draftPick:' + h.id + '"'
            : "disabled") +
          ">" +
          crop(h.id, true) +
          "<span>" +
          h.n +
          "</span></button>"
        );
      })
      .join("") +
    '</div><aside id="selected" data-shown="'+id+'">' +
    (id?heroCard(id):"") +
    '</aside><div id="confirmHero">' +
    draftCommit(a) +
    "</div></section>";
  prep();
}
function draftCommit(a) {
  if (a.who) return "";
  if (a.kind === "hero")
    return (
      '<button class="enterGame" data-do="lockHero:' +
      focusHero +
      '" ' +
      (!focusHero ? "disabled" : "") +
      ">确认英雄</button>"
    );
  const ready =
    (a.kind === "spell" || loadout.rune != null) && loadout.spell != null;
  return (
    '<button class="enterGame" data-do="lockGear" ' +
    (ready ? "" : "disabled") +
    ">确认配置</button>"
  );
}
function finale(win) {
  const title = g.winner === "平局" ? "平局" : win ? "胜利" : "败北";
  return (
    astral() +
    '<section class="scoreHall"><h1>' +
    title +
    "</h1><p>第 " +
    g.round +
    " 轮　·　" +
    (g.winner === "平局"
      ? "无人幸存"
      : g.winner === "潜客"
        ? "潜客独胜"
        : g.winner + (g.duo?"获胜":"阵营获胜")) +
    "</p><table><thead><tr>" +
    ["英雄","身份","造成伤害","治愈量","使用手牌","使用神秘牌","伤转率"]
      .map((v) => "<th>" + (g.duo&&v==="身份"?"队伍":v) + "</th>")
      .join("") +
    "</tr></thead><tbody>" +
    g.ps
      .map((p, i) => {
        const t=g.stats[i],used=t.hand+t.secret;
        return (
          '<tr class="' +
          (i ? "" : "yourScore") +
          '"><td>' +
          portrait(p) +
          name(p) +
          (i ? "" : "　· 你") +
          "</td><td>" +
          p.role +
          "</td>" +
          [t.damage,t.healing,t.hand,t.secret,used?(t.damage/used).toFixed(2):"—"]
            .map((v) => "<td>" + v + "</td>")
            .join("") +
          "</tr>"
        );
      })
      .join("") +
    "</tbody></table><small>伤转率 = 造成伤害 ÷（使用手牌数 + 使用神秘牌数）</small><div>" +
    btn("home", "返回主界面") +
    btn(g.ranked?"enter54":"training54:"+Number(g.duo), "再来一局", "gold") +
    "</div></section>"
  );
}
let notes = {};
const marks = ["?", "执", "护", "反", "潜"],
  labels = ["清除备注", "执政官", "护卫", "反派", "潜客"];
function canNote(i){return i!==1 && !([2,4].includes(i) && labels[i]===me.role)}
function noteButton(j) {
  const i = canNote(notes[j]) ? notes[j] || 0 : 0;
  return (
    '<button class="roleNote mark' +
    i +
    '" data-do="note:' +
    j +
    '" aria-label="身份备注" title="身份备注 · ' +
    (i ? labels[i] : "未标记") +
    '">' +
    marks[i] +
    "</button>"
  );
}
function openNotes(j) {
  const [x, y] = spots[j],
    m = document.createElement("div");
  m.id = "noteMenu";
  m.style.left = Math.min(1310, x - 72) + "px";
  m.style.top = y - (j ? 166 : 130) + "px";
  m.innerHTML = marks
    .map((n, i) => !canNote(i) ? "" : btn("mark:" + (10 * j + i), i ? labels[i] : "×", "mark" + i))
    .join("");
  el("noteMenu")?.remove();
  world.append(m);
  if(document.body.classList.contains("phone57")){
    m.style.left=Math.max(12,Math.min(1588-m.offsetWidth,x-m.offsetWidth/2))+"px";
    m.style.top=Math.max(12,y-180)+"px";
  }
}
document.addEventListener(
  "pointerdown",
  (e) => {
    if (!e.target.closest("#noteMenu,.roleNote")) el("noteMenu")?.remove();
  },
  true,
);
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape") el("noteMenu")?.remove();
});
function iconRef(label, html, kind, desc = "") {
  return (
    '<span class="miniRef ' +
    kind +
    '" role="img" aria-label="' +
    esc(label) +
    '" data-hint="' +
    esc(label + (desc ? " · " + desc : "")) +
    '">' +
    html +
    "</span>"
  );
}
function avatar(i) {
  const p = g?.ps[i];
  return p ? iconRef(name(p), portrait(p), "person") : "";
}
const refs = new Map();
for (const [id, m] of Object.entries(M))
  refs.set(m.n, () => iconRef(m.n, crop(+id), "object", m.text));
for (const [id, h] of Object.entries(H)) {
  refs.set(h.n, () => iconRef(h.n, crop(+id, true), "person"));
  h.skills.forEach(([n, k, d], i) =>
    refs.set(n, () =>
      iconRef(
        n,
        crop(+id, true) + "<i>" + ["✦", "◆", "✧", "✹"][i % 4] + "</i>",
        "person technique slot" + i,
        d,
      ),
    ),
  );
}
spells.forEach((n, i) =>
  refs.set(n, () => iconRef(n, spellImage(i), "magic", spellText[i])),
);
runes.forEach((n, i) =>
  refs.set(n, () => iconRef(n, runeImage(i), "magic", runeText[i])),
);
for (const n of ["杀", "闪"])
  refs.set(n, () =>
    iconRef(
      n,
      n,
      "basic " + (n === "杀" ? "attack" : n === "闪" ? "dodge" : "wild"),
    ),
  );
const keywords = new RegExp(
  [...refs.keys()]
    .filter(Boolean)
    .sort((a, b) => b.length - a.length)
    .map((n) => n.replace(/[^一-龥a-zA-Z0-9]/gu, (c) => "\\" + c))
    .join("|"),
  "g",
);
function brief(v) {
  return esc(
    String(v ?? "")
      .replace(/[【】]/g, "")
      .replace(/\s*·\s*/g, " ")
      .trim(),
  );
}
function rich(v) {
  const t = String(v ?? "").replace(/[【】]/g, "");
  if (t.includes('<span class="miniRef')) return t;
  return esc(t).replace(keywords, (n, i, s) =>
    n === "杀" && /[击斩猎刺暗必]/.test(s[i - 1] || "") ? n : refs.get(n)(),
  );
}
function secretCounter(id){
  return document.querySelector('[data-seat="'+id+'"] .inventory span:last-child b');
}
function flight(a, ms) {
  const to = a.transfer ? a.target : a.who,
    zone = a.ordinary ? "hand" : "secret",
    [x, y] = a.transfer
      ? cardPoint(a.who, a.weaponMove ? "weapon" : zone)
      : a.pool
        ? [800, 383]
        : [800, 85],
    docking = to !== 0 && !a.wearable && zone === "secret",
    gap = docking ? Math.min(110/cfg.speed, ms*.42/Math.max(1,a.qty-1)) : 85/cfg.speed,
    [tx, ty] = cardPoint(to, a.wearable ? "weapon" : zone);
  return Array.from({ length: a.qty }, (_, i) => {
    const dx = i - (a.qty - 1) / 2,
      lag = gap*i;
    return (
      '<div class="flight ' +
      (a.transfer
        ? to === 0 && !a.wearable
          ? "gift localArrive"
          : "gift"
        : a.guardDraw
          ? "deliver guardMotion"
          : "deliver") +
      (!a.transfer && !a.ordinary && !a.pool && !a.departures?.[i] ? " pileFlight" : "") +
      (a.toll63 ? " tollGift63" : "")+(docking ? ' dockSecret' : '') + (docking && kaynDraw(a) ? " kaynStep" : "") + (a.why==="阶段神秘牌"?" phaseDraw47":a.fx==="deal"?" purchase51":"") +
      '" style="--sx:' +
      (a.departures?.[i]?.[0]??x) +
      "px;--sy:" +
      (a.departures?.[i]?.[1]??y) +
      "px;--tx:" +
      (docking ? tx : tx + dx * (to ? 15 : 65)) +
      "px;--ty:" +
      ty +
      "px;--mx:" +
      ((a.guardDraw ? (tx < 800 ? 555 : 1045) : 800) + dx * 127) +
      "px;--ms:" +
      (ms - (docking ? gap*(a.qty-1) : lag) - 15) +
      "ms;--lag:" +
      lag +
      'ms">' +
      (a.faces
        ? handHTML(a.fixedFace||a.faces[i])
        : a.loot
          ? smallCard(a.loot[i])
          : "<i></i>") +
      "</div>"
    );
  }).join("");
}

let promptWatcher;
function watchOptions(){
  promptWatcher?.disconnect();
  let owner, last="", active, glow;
  promptWatcher=new MutationObserver(()=>{
    const panel=el("decision")?.hasChildNodes()?el("decision"):
      el("notice")?.querySelector("button")?el("notice"):
      el("prompt")?.querySelector(":scope>.inline,:scope>.ask:not(.plantPick)");
    if(!panel || !waiting || !isMine() || page!=="match"){
      last="";active=null;glow?.cancel();return;
    }
    const key=panel.textContent+"|"+[...panel.querySelectorAll("button")].map(b=>b.dataset.do+":"+b.disabled).join(",");
    if(last===key && active===panel && owner===input)return;
    owner=input;active=panel;last=key;
    glow?.cancel();
    glow=animate(panel, [
      {filter:"none"},
      {offset:.15,filter:"brightness(2) drop-shadow(0 0 15px #65f2ff)"},
      {offset:.41,filter:"brightness(1.1) drop-shadow(0 0 3px #71e9ff)"},
      {offset:.62,filter:"brightness(1.65) drop-shadow(0 0 12px #71e9ff)"},
      {filter:"none"}
    ],{duration:880,easing:"ease-out"});
  });
  for(const id of ["decision","notice","prompt"])
    promptWatcher.observe(el(id),{childList:true,subtree:true,attributes:true,attributeFilter:["disabled"]});
}
function arena() {
  const curtain=world.querySelector(".draftCurtain");
  if(curtain){
    animate(curtain, [{opacity:1},{opacity:0}],{duration:740,delay:350,fill:"forwards"}).onfinish=()=>curtain.remove();
  }else crossScene();
  page = "match";
  g.chosenDraw = false;

  sources.secret = new WeakMap();
  world.className = "battle";
  world.insertAdjacentHTML("beforeend",'<aside id="skillDock39"></aside>');
  battleMusic(g.attr);
  primeMusic("finish");
  warmVoices(g.ps.map(p=>p.hero));
  top();
  content.innerHTML =
    table() +
    '<div id="report653"></div><div id="ground"></div><div id="decision"></div><div id="seats"></div><div id="hud"></div><div id="seatTimers"></div><div id="notice"></div><div id="history"></div><div id="palms"></div><div id="prompt"></div><div id="targetLine"></div>';
  const notice653=el("notice");
  if(notice653)new MutationObserver(()=>{
    if(!notice653.isConnected||!notice653.textContent.trim()||notice653.querySelector("button,[data-do]"))return;
    if(input?.kind==="fx" && !["request","soul","returnSlash","luxCost"].includes(input.fx))return;
    el("report653").innerHTML=notice653.innerHTML;
  }).observe(notice653,{childList:true});
  watchOptions();
  el("history").addEventListener(
    "scroll",
    () => {
      tip.innerHTML = "";
      prevTip = null;
      const board=el("history");
      if(!board)return;
      if(board.scrollTop<2)trimLog63(board);
      else if(board.scrollHeight-board.clientHeight-board.scrollTop<100)appendLog63(board);
    },
    { passive: true },
  );
  el("history").addEventListener("mouseleave", () => {
    tip.innerHTML = "";
    refreshTrail();
  });
}
const isMine = () => input?.who === 0 && !me?.dead && !g?.spectate;
function opt(test) {
  return input?.kind === "action" && isMine() ? input.opts.findIndex(test) : -1;
}
const hintOp = (o, i) =>
  i >= 0 ? ' data-do="act:' + i + '" data-op="' + i + '"' : "";
let counts = [],
  replyDrag;
function inventory(p) {
  const now = [p.hand.length, p.m.length],
    old = counts[p.id] || now;
  counts[p.id] = now;
  return (
    '<div class="inventory">' +
    now
      .map(
        (v, i) =>
          '<span class="' +
          (v !== old[i] ? "changed" : "") +
          '"><b>' +
          v +
          "</b>" +
          ["手牌", "神秘牌"][i] +
          "</span>",
      )
      .join("") +
    "</div>"
  );
}
function responseOrigin(a){
  const source=a.source??a.target, why=a.why||"杀";
  if(!g.ps[source])return "";
  const slash=why.startsWith("抵挡杀");
  const cause=slash?"杀":why;
  return avatar(source)+" 的 "+rich(cause)+(cause.length>1&&refs.has(cause)?esc(cause):"")+esc(slash?why.slice(3):"");
}
function replyHint(a){
  return a.requested?'<span class="reply646">响应 '+responseOrigin(a)+'　请打出 '+rich(a.requested)+'</span>':"";
}
function answering() {
  return (
    isMine() &&
    input.kind === "respond" &&
    (input.requested || input.ward || input.peace || input.react62 || input.title?.startsWith("先驱"))
  );
}
function respondingSeat(a) {
  if (!a) return -1;
  // Hidden opportunities such as a ward do not reveal the holder until played.
  if (a.kind === "respond" && (a.who === 0 || a.requested)) return a.who;
  if (
    a.kind === "fx" &&
    (a.reply ||
      a.hand ||
      a.fx === "request" ||
      a.requested ||
      a.fx === "rescueGold" ||
      a.fx === "revive" ||
      a.spellId === 3 ||
      (a.fx === "block" && a.spellId === 2))
  )
    return a.who;
  return -1;
}
function fireBorder(){
  const tips=[[-75,55],[-54,34],[-32,42],[-10,25],[12,32],[34,39],[55,30],[74,62]];
  return '<svg class="igniteInk" viewBox="-102 -87 204 96" role="img" aria-label="点燃">'+
    '<path fill="#fa4019" stroke="#50130c" stroke-width="3" d="M-97 -27L-68 -12L-79 -24L-12 -9L56 -15L93 -31L79 -8L98 -12L74 3L-57 5L-98 -5L-78 -6Z"/>'+
    tips.map(([x,h],i)=>'<g transform="translate('+x+' 1) scale('+(i%3===0?-1:1)+' '+h/60+')">'+
      '<g class="flareInk" style="animation-delay:-'+i*137+'ms;animation-duration:'+(420+i%3*73)+'ms">'+
      '<path fill="#ff431b" stroke="#78180c" stroke-width="2.6" d="M-14 0Q-23 -11 -16 -33L-9 -21C-13 -44 6 -39 6 -60Q15 -48 5 -32Q0 -25 10 -19L14 -35Q25 -9 14 0Z"/>'+
      '<path fill="#ff982c" d="M-12 0L-14 -19L-5 -10Q-10 -28 4 -44Q-2 -22 11 -14L14 -22L13 0Z"/>'+
      '<path fill="#ffeb60" d="M-11 0Q-2 -9 -4 -23L4 -13L5 -24Q16 -7 9 0Z"/>'+
      '<path fill="#fffde0" d="M-6 0L2 -13L7 0Z"/></g></g>').join('')+
    '<path fill="#fff997" d="M-86 -5L-48 -2L-11 -6L-22 -2L67 -5L88 -10L68 1L-54 3Z"/>'+
    tips.map(([x,h],i)=>'<path class="cinderInk" fill="'+(i%2?'#ffdf50':'#ff651c')+'" stroke="#a1250b" d="M'+x+' '+(-h*.72)+'l-3 -6 6 -8 -1 9Z" style="animation-delay:-'+i*193+'ms"/>').join('')+'</svg>';
}
const sources = { steel: [], secret: new WeakMap() };
function locationOf(node) {
  const b = node.getBoundingClientRect(),
    w = world.getBoundingClientRect();
  return [...boardPoint(w,zoom,rotated,b.left+b.width/2,b.top+b.height/2),
    (rotated?b.height:b.width)/zoom];
}
function fanSnapshot(type) {
  return [...el("palms").querySelectorAll(".fan." + type + " .leaf")].map(
    (node) => ({ node, point: locationOf(node), key: node.cardKey }),
  );
}
const cardMotions=new Set(["tollToSeat63","tollToFan63","fromOwner","coinReveal","flyFrom","showRecast","inspectPath","deckDraw","dealPurchase","gift","portraitGift","toLife","plantArc","mintTurn","prizeFlip","giftIn","deliver","guardFlight"]);
world.addEventListener("animationstart",e=>{
  if(e.animationName==="cannonFlash" && e.target.parentElement?.classList.contains("shatterShield") && !paused)sample("absorb25");
  if((e.target.classList.contains("pileFlight") && ["deliver","guardFlight"].includes(e.animationName)) ||
     (e.animationName==="springArc" && e.target.classList.contains("springing"))){
    const motion=e.target.getAnimations().find(m=>m.animationName===e.animationName);
    if(motion)pileImpact(motion,e.animationName==="guardFlight" ? 0.18 : 0);
  }
  if(e.animationName==="deliver" && !paused && e.target.classList.contains("kaynStep"))sound("draw");
  if(e.animationName==="deliver"&&!paused){if(e.target.classList.contains("phaseDraw47"))sample("confirm41");sound(e.target.classList.contains("purchase51")?"slide51":"touchCard");return}
  if(!paused && cardMotions.has(e.animationName) && !e.target.closest(".pickTail") &&
    (e.animationName!=="coinReveal" || e.target.classList.contains("flipSteel")))sound("moveCard");
});
// Both passes ride the card itself, including its stagger, pause and board rotation.
const pendingRush=new WeakSet();
function secretRush669(leaf,angle,duration,delay){
  const fx=document.createElement("span");
  fx.className="rush669";
  fx.setAttribute("aria-hidden","true");
  fx.style.setProperty("--bearing",angle+"rad");
  fx.innerHTML="<i></i><b></b>";
  leaf.append(fx);
  const clock={duration,delay,fill:"both"};
  animate(fx.firstChild,[
    {opacity:0,scale:".22 .6"},
    {opacity:1,scale:"1 1",offset:.22},
    {opacity:.88,scale:".72 .86",offset:.49},
    {opacity:0,scale:".05 .4",offset:.78},
    {opacity:0,scale:"0 .4"}
  ],clock);
  const strike=animate(fx.lastChild,[
    {opacity:0,scale:".55"},
    {opacity:0,scale:".73",offset:.63},
    {opacity:1,scale:"1",offset:.77},
    {opacity:0,scale:"1.15"}
  ],clock);
  strike.finished.then(()=>fx.remove(),()=>fx.remove());
}
function settleFan(type, previous, keys) {
  const steel = type === "steel";
  const leaves = [...el("palms").querySelectorAll(".fan." + type + " .leaf")];
  const positions=leaves.map(n=>[...locationOf(n),n.offsetWidth]);
  let sequence = 0;
  leaves.forEach((leaf, index) => {
    const key = keys[index],
      old = previous.find((item) => !item.used && item.key === key);
    leaf.cardKey = key;
    const [x, y,,leafWidth] = positions[index],
      tilt = parseFloat(leaf.style.getPropertyValue("--tilt"));
    if (old) {
      old.used = true;
      const n = old.node,
        changed =
          n.style.getPropertyValue("--dx") !==
          leaf.style.getPropertyValue("--dx");
      const prevTilt = parseFloat(n.style.getPropertyValue("--tilt"));
      n.className = "leaf";
      n.style.cssText = leaf.style.cssText;
      n.replaceChildren(
        ...leaf.childNodes,
        ...n.querySelectorAll(".arrivalBack,.healFlashFace,.rush669"),
      );
      leaf.replaceWith(n);
      if (!changed) return;
      n.getAnimations().forEach((a) => a.cancel());
      animate(n, 
        [
          {
            translate: old.point[0] - x + "px " + (old.point[1] - y) + "px",
            rotate: prevTilt - tilt + "deg",
          },
          { translate: "0px 0px", rotate: "0deg" },
        ],
        { duration: 420, easing: "cubic-bezier(.22,.65,.2,1)" },
      );
      return;
    }
    const origin = steel
      ? sources.steel.shift()
      : sources.secret.get(key) || g.secretGift;
    if (!steel) delete g.secretGift;
    if (!steel) sources.secret.delete(key);
    const [sx, sy, width] =
      origin || (steel ? [spots[0][0], spots[0][1] - 116, 66] : [800, 85, 94]);
    const timing=drawTiming(input,cfg.speed);
    const faster=!steel && input.who===0 && fastSkillDraw(input);
    const delay=sequence++ * (faster?58:timing?.step ?? (!steel && input.purchase ? 105 : 72)),
      duration=faster?(input.why==="凝汇"?688:548):(input.who===0 && kaynDraw(input) ? (steel?1010:kaynDraw(input)) : null) ?? timing?.duration ?? (input.why==="形态切换"?Math.max(720,Math.round(960/cfg.speed)):!steel&&(input.guardDraw||["巨神之力","护卫"].includes(input.why))?685:input.peacePair ? 760 : origin?.handoff63 ? 485 : origin ? 690 : 860);
    const incoming=input;
    if(!steel && timing && sequence===1 && !incoming.confirmed){
      incoming.confirmed=true;
      if(incoming.why!=="阶段神秘牌")sample("confirm41");
    }
    if(steel && origin?.handoff63)
      animate(leaf,[{opacity:0},{opacity:1}],{duration:145,easing:"ease-out",fill:"backwards"});
    const arrival=animate(leaf, 
      [
        {
          translate: sx - x + "px " + (sy - y) + "px",
          rotate: -tilt + "deg",
          scale: String(width / leafWidth),
        },
        { translate: "0px 0px", rotate: "0deg", scale: "1" },
      ],
      {
        duration,
        delay,
        fill: "backwards",
        easing: "cubic-bezier(.29,.07,.2,1)",
      },
    );
    if(steel)incoming.lastHand63=arrival;
    if(!steel){
      incoming.lastArrival51=arrival;
      if(pendingRush.delete(key)){
        if(!origin || origin.pilePick)pileImpact(arrival);
        secretRush669(leaf,Math.atan2(sy-y,sx-x),duration,delay);
      }
      if(incoming.purchase || timing){
        const table=g;
        arrival.ready.then(()=>{
          if(g===table && page==="match" && !paused){
            if(!delay && incoming.why==="阶段神秘牌")sample("confirm41");
            sound("slide51",Math.max(0,delay-(arrival.currentTime||0))/1000);
          }
        },()=>{});
      }else if(sequence===1 && !incoming.peacePair)fanSound(incoming,arrival);
    }else if(sequence===1)fanSound(incoming,arrival);
    const known=steel && input.fx==="draw" && !input.transfer && (input.fixedFace || (input.who===0 && key));
    if(!origin && known){
      const face=document.createElement("span");
      face.className="healFlashFace";face.innerHTML=handHTML(known);
      leaf.append(face);
      animate(face, [{opacity:1},{opacity:1,offset:.88},{opacity:0}],{duration,delay,fill:"both"}).onfinish=()=>face.remove();
    }else if (!origin) {
      const back = document.createElement("span");
      back.className = "pickBack arrivalBack " + type;
      leaf.append(back);
      // Keep the face completely hidden until the gold back reaches edge-on.
      if(steel){
        const flipScale=timing || input.why==="形态切换"?Math.min(1,duration/605):1;
        const front=leaf.querySelector(".held");
        animate(front, [{rotate:"y -90deg",visibility:"hidden"},{rotate:"y -90deg",visibility:"visible",offset:.52},{rotate:"y 0deg",visibility:"visible"}],
          {duration:420*flipScale,delay:delay+170*flipScale,fill:"backwards"});
        animate(back, [{transform:"perspective(900px) rotateY(0)"},{transform:"perspective(900px) rotateY(90deg)"}],
          {duration:218*flipScale,delay:delay+170*flipScale,fill:"both",easing:"ease-in"}).onfinish=()=>back.remove();
        return;
      }
      animate(back, 
        [{ transform: "rotateY(0)" }, { transform: "rotateY(90deg)" }],
        { duration: faster?168:210, delay: delay + (faster?236:295), fill: "both" },
      ).onfinish = () => back.remove();
    }
  });
}
function attacksNow(p){
  return p.dead || g.active!==p.id || g.stage==="弃牌" || g.stage==="结束" ? 0 : isFinite(attacks(p))?attacks(p):"∞";
}
const originalSpots=spots.slice();
let counts26=[];
const inventory63=new WeakMap();
function syncInventory63(p){
  const old=inventory63.get(p),m=p.m.length,h=p.hand.length,a=input;
  inventory63.set(p,{m,h,hero:p.hero});
  if(!p.id || !old || old.hero!==p.hero || p.dead || g.stage==="起手牌" || a.fx==="start")return;
  if(a.peacePair && (a.who===p.id||a.target===p.id))return;
  const match=g;
  function rise(qty,secret){
    if(qty<=0)return;
    let shown=false;
    const display=()=>{
      if(shown || match!==g || p.dead || page!=="match")return;
      shown=true;
      gain62(p.id,qty,secret);
    };
    if(a.fx==="draw" && p.id===a.who && !a.transfer && !a.purchase && !a.recast && !a.guardDraw){
      if(secret){
        a.onDock51=display;
        // Covers a fast replay/skip path that doesn't create a flight.
        setTimeout(()=>{if(a.onDock51===display){delete a.onDock51;display()}},1300);
      }else setTimeout(display,kaynDraw(a)??(["赏金","启迪助攻","悬赏令"].includes(a.why)?60:(drawTiming(a,cfg.speed)?.span??610)));
    }else if(!(a.fx==="inspect" && a.who===p.id && !a.success))display();
  }
  rise(m-old.m,true);
  rise(h-old.h,false);
}
function previewTargets(op,ids){
  for(const seat of el("seats").querySelectorAll(".seat")){
    const id=+seat.dataset.seat;
    seat.querySelector(".estimatedHit")?.remove();
    if(!ids.includes(id)||!["slash","virtual","asKill"].includes(op.action))continue;
    const tag=document.createElement("b");
    tag.className="estimatedHit";
    tag.textContent="−"+g.forecastSlash(g.ps[id]);
    tag.title="预计命中伤害（含护盾抵挡）";
    seat.querySelector(".standFrame")?.append(tag);
  }
}
// Follow the rendered card, including stagger and the invisible lead-in of 护卫.
function pileImpact(motion,hold=0){
  const pack=el("hud")?.querySelector(".pack");
  if(!pack||page!=="match")return;
  const {delay,duration}=motion.effect.getTiming();
  const launch=delay+duration*hold;
  const [x,y]=locationOf(pack.lastElementChild||pack);
  const lines=document.createElement("div");
  lines.className="drawLines";
  lines.style.cssText="left:"+x+"px;top:"+y+"px";
  lines.innerHTML="<i></i><i></i><i></i>".repeat(2);
  world.append(lines);
  const pulses=lines.getAnimations({subtree:true});
  for(const pulse of pulses){
    pulse.effect.updateTiming({delay:launch});
    pulse.playbackRate=motion.playbackRate;
    if(motion.startTime!=null)pulse.startTime=motion.startTime;
    else if(motion.currentTime!=null)pulse.currentTime=motion.currentTime;
  }
  const clear=()=>lines.remove();
  if(pulses.length)pulses[0].finished.then(clear,clear);
  else clear();
  motion.finished.catch(clear);
}
let sampling=false;
function monitorWar(){
  if(sampling)return;
  sampling=true;
  let since=0,n=0,quality=2,good=0;
  function sample(now){
    if(!world.classList.contains("war")||page!=="match"){
      sampling=false;delete world.dataset.edge;return;
    }
    if(document.hidden||!since||now-since>1800){since=now;n=0}
    else if(++n && now-since>=1000){
      const fps=n*1000/(now-since);
      if(fps<44){quality=fps<30?0:Math.min(quality,1);good=0}
      else if(fps>54&&++good>=4){quality=Math.min(2,quality+1);good=0}
      else if(fps<=54)good=0;
      world.dataset.edge=quality;
      since=now;n=0;
    }
    requestAnimationFrame(sample);
  }
  requestAnimationFrame(sample);
}
function refresh(aimOnly = false) {
  replyDrag = null;
  if(tip.querySelector(".intel62")){tip.replaceChildren();prevTip=null}
  if (page !== "match") return;
  const layout=g.duo?[originalSpots[0],originalSpots[1],g.ps[1].role===me.role?originalSpots[3]:originalSpots[2],originalSpots[4]]:originalSpots;
  spots.splice(0,spots.length,...layout);
  for(const p of g.ps)if(p.vesselSeat!=null){
    spots[p.id]=layout[p.vesselSeat];spots[p.vesselSeat]=layout[p.id];
  }
  world.classList.toggle("war", g.attr);
  if(g.attr) monitorWar();
  battleMusic(g.attr);
  if (g.attr && !g.warAnnounced) {
    g.warAnnounced = true;
    const stamp=document.createElement("div");
    stamp.className="warStamp664";
    stamp.setAttribute("aria-hidden","true");
    stamp.innerHTML="<b>消耗战！</b><small>神秘牌库耗尽</small>";
    world.querySelector(".inkTable")?.append(stamp);
    setTimeout(()=>stamp.remove(),1550);
    if (g.ps.some((p) => p.hero === 110 && !p.dead)) say(110, "进入消耗战时");
  }
  const acting = isMine() && input.kind === "action",
    a = acting ? input : null;
  const aiming =
    armed?.hire?.victims.map(target=>({target})) || armed?.op?.targets ||
    ((input?.kind === "aim" ||
      input?.kind === "target" ||
      input?.kind === "multi") &&
    isMine()
      ? input.opts.filter((o) => o.target != null)
      : []);
  const seatRows63 = g.ps
    .map((p, j) => {
      const [x, y] = spots[j],
        valid = aiming.some((o) => o.target === j),
        cur = g.active === j;
      const body=g.ps.find(owner=>owner.vesselSeat===j)?.body41;
      if(body)return '<div class="seat body41 '+(spots[j]===originalSpots[0]?"mine":"")+'" style="left:'+x+'px;top:'+y+'px">'+stand(body)+'</div>';
      const eq = (c, slot) =>
        '<span class="eq ' +
        (c ? "filled" : "") +
        (c?.copy ? " copy" : "") +

        '" ' +
        (c ? tagCard(c) : "") +
        ">" +
        (c
          ? crop(c.id) +
            (slot==="sword"
              ? '<em class="weapon32" aria-label="伤害 / 攻击距离">'+weaponStats(c).join("/")+'</em>'
              : "") + (c.faded ? '<small class="spent32">已耗</small>' : "")
          : I(slot)) +
        "</span>";
      return (
        '<div style="left:' +
        x +
        "px;top:" +
        y +
        'px" class="seat ' +
        (spots[j]===originalSpots[4]?"edge651 ":"") + (g.duo?(p.role===me.role?"ally646 ":"enemy646 "):"") + (cur ? "turn " : "") +
        (p.spirit || p.guarded || p.unlimited || p.vessel || p.hide
          ? "charged charge" + p.hero + " "
          : "") +
        (respondingSeat(input) === j ? "respondSeat " : "") +
        (valid ? "valid " : "") +
        (p.dead ? "grave " : p.hp<=0&&!p.pendingSave?"dying27 ":"") +
        (spots[j]===originalSpots[0] ? "mine" : "") +
        '" data-seat="' +
        j +
        '"><div class="ring"></div>' +
        stand(p) +
        (p.dead || g.duo ? "" : j && j !== g.boss
          ? noteButton(j)
          : '<span class="myIdentity ' +
            (j === g.boss ? "chief mark1" : "mark"+labels.indexOf(p.role)) +
            '">' +
            (j === g.boss ? "执" : esc(p.role)) +
            "</span>") +
        (j && !p.dead && !me.dead
          ? '<span class="rangeBadge">距离 <b>' +
            distance(g, me, p) +
            "</b></span>"
          : "") +
        statusRail(p) +
        (p.hero === 101 && !p.dead && (!p.ult || p.singing)
          ? '<span class="contractCount ' +
            (input.fx === "soul" && j === input.who ? "spending" : "") +
            '" data-hint="契约层数 ' +
            p.stack +
            '">契约 <b>' +
            p.stack +
            "</b></span>"
          : "") +
        (p.dead
          ? '<span class="tomb">†</span>'
          : '<div class="auras">' +
            (p.burn != null && !p.burnImpact ? fireBorder() : "") +
            (p.stasis || p.untouch || p.inside!=null
              ? '<span class="untouch">' +
                (p.stasis
                  ? "调和命运"
                  : p.inside!=null ? "裂舍影" : "阿尔法突袭") +
                "</span>"
              : "") +
            "</div>") +
        '<button class="hitbox" data-do="seat:' +
        j +
        '" data-info="' +
        j +
        '" aria-label="' +
        name(p) +
        '"></button>' +
        (p.dead
          ? ""
          : '<div class="eqlist">' +
            eq(p.weapon, "sword") +
            eq(p.armor, "hero") +
            '</div><div class="badges">' +
            '<div class="foeLimit" data-hint="剩余可用杀次数">'+crop(0)+'<b>'+attacksNow(p)+'</b></div>'+
            (j?'<span class="summonerSlot '+(p.spell?"used":"")+'">'+spellImage(p.s)+'</span>':
             '<button class="spellbtn '+(p.spell?"used":"")+'" '+(isMine() && input.spellPrompt===p.s && p.s===2 ? 'data-do="flashReply" aria-label="'+(input.counterFlash||input.threat==="闪现"?"反制闪现":"闪现抵消")+'"' : hintOp(null,opt(o=>o.action==="spell")))+'>'+spellImage(p.s)+'</button>')+
            (p.hero===106?'<span class="omni" data-hint="全知全能 · 同时拥有五种符文">✧</span>':runeImage(p.r))+
            '</div>') +
        "</div>"
      );
    });
  const seats = el("seats");
  const changedSeats=seatRows63.map((markup,i)=>{
    const node=seats.children[i];
    return !node || markup!==seats.parts63?.[i] || node.matches(".pickedTarget,.answering,.impact25,.graze25")
      || node.classList.contains("valid")!==/(?:^| )valid(?: |")/.test(markup.slice(0,165));
  });
  if(changedSeats.some(Boolean)){
    const swap=input.formChange && !input.swapped && seats.querySelector('[data-seat="'+input.who+'"] .standFrame>.heroArt');
    const old=swap?.cloneNode(true);
    if(seats.childElementCount!==seatRows63.length)seats.innerHTML=seatRows63.join("");
    else for(const [i,markup] of seatRows63.entries()){
      if(changedSeats[i])seats.children[i].outerHTML=markup;
    }
    seats.parts63=seatRows63;
    if(old){
      input.swapped=true;
      const next=seats.querySelector('[data-seat="'+input.who+'"] .standFrame>.heroArt');
      if(next){
        next.parentNode.append(old);old.style.cssText+=";position:absolute;left:"+next.offsetLeft+"px;top:"+next.offsetTop+"px;pointer-events:none;z-index:2";
        animate(old,[{opacity:1},{opacity:0}],{duration:240,fill:"forwards"}).onfinish=()=>old.remove();
        animate(next,[{opacity:0},{opacity:1}],{duration:280,easing:"ease-out"});
      }
    }
  }
  const labels63=[];
  for(const [i,changed] of changedSeats.entries())if(changed)
    labels63.push(...seats.children[i].querySelectorAll(".effectBadge b"));
  for(const label of labels63){
    if(label.clientWidth && label.scrollWidth>label.clientWidth){
      const size=parseFloat(getComputedStyle(label).fontSize);
      label.style.fontSize=Math.max(9,Math.floor(10*size*(label.clientWidth-1)/label.scrollWidth)/10)+"px";
    }
  }
  flashSigns632(seats,changedSeats);
  for(const [id,flight] of barrelFlights42){
    const badge=el("seats").children[id]?.querySelector('[aria-label^="火药桶"]');
    if(badge)landBarrel42(badge,flight);
  }
  const regular=g.normalSeat ?? g.boss;
  const upcoming=g.normalSeat==null ? g.ps[g.boss] :
    Array.from({length:g.ps.length},(_,i)=>g.ps[(regular+i+1)%g.ps.length]).find(p=>!p.dead);
  const turnPreview=upcoming && !g.finished
    ? '<div class="next29"><span>下回合</span>'+avatar(upcoming.id)+'<b>'+esc(name(upcoming))+'</b></div>' : "";
  const hud = el("hud");
  const hudMarkup = turnPreview +
    '<div class="pack" style="--layers:' +
    Math.ceil(g.pile.length / 5) +
    '">' +
    Array.from(
      { length: Math.ceil(g.pile.length / 5) },
      (_, j) => '<div style="--n:' + j + '"></div>',
    ).join("") +
    '</div><div class="deckTop ' +
    (g.pile.length <= 10 ? "low" : "") +
    '" data-do="deck">' +
    (g.attr ? '<span class="warHead664">消耗战<i>!</i></span><small>牌库耗尽 · 停止常规摸牌</small>' : "神秘牌库 · " + g.pile.length + " 张") +
    "</div>";
  if (hud.lastMarkup !== hudMarkup) hud.innerHTML = hud.lastMarkup = hudMarkup;
  if(counts26.game!==g){counts26=[];counts26.game=g}
  for(const p of g.ps){
    const count=shields(p),old=counts26[p.id]??count;
    counts26[p.id]=count;
    if(count===old||p.dead)continue;
    const node=document.createElement("div"),[x,y]=spots[p.id];
    node.className="shieldChange "+(count>old?"gain":"break");
    node.style.left=x+"px";node.style.top=(y-95)+"px";
    node.innerHTML='<svg viewBox="0 0 80 90"><path d="M40 4L73 17V43Q71 71 40 85Q9 71 7 43V17Z" fill="#325570b0" stroke="currentColor" stroke-width="4"/><path d="'+(count>old?'M22 44H58M40 26V62':'M46 6L31 37L49 46L32 81')+'" stroke="currentColor" fill="none" stroke-width="5"/></svg><b>护盾 '+(count>old?"+":"−")+Math.abs(count-old)+'</b>';
    world.append(node);setTimeout(()=>node.remove(),1150);
  }
  const actButton = (label, i, css = "") =>
    '<button class="btn ' +
    css +
    '" ' +
    (i >= 0 ? 'data-do="act:' + i + '"' : "disabled") +
    ">" +
    label +
    "</button>";
  let vals = H[me.hero],
    chase = acting && a.opts.find(o=>o.action==="slash" && o.chase!=null),
    ar = attacksNow(me),
    counted = [96, 99].includes(me.hero);
  const skill = (o, j) => {
    if (o[0] === "废料回收") return "";
    const ix = opt((z) => z.skill===j && !z.c);
    if ((!o[1] || o[1] === "可选" || o[1] === "被动") && ix < 0) return "";
    let empty = o[1] === "大招" && me.ult;
    return (
      '<button data-hint="' +
      esc(o[0] + " · " + o[1] + "　" + o[2]) +
      '" class="ability ' +
      (ix >= 0 ? "lit" : "") +
      '" ' +
      (ix >= 0 ? 'data-do="act:' + ix + '"' : "") +
      ">" +
      rich(o[0]) +
      "<small>" +
      (empty ? "已用" : me.hero===89&&j===2?"大招 "+luxPoints(g,me)+"/2":o[1]) +
      "</small></button>"
    );
  };
  const rec = opt((o) => o.action === "recast"),
    b = opt((o) => o.action === "buy"),
    endAt = opt((o) => o.action === "end"),
    exhausted = endAt>=0 && a.opts.every(o=>["end","weapon","armor","discard"].includes(o.action)),
    finishButton = endAt>=0 ? actButton(me.vessel?"结束出牌":"结束回合",endAt,"gold") : "";

  // During aiming keep live card nodes and their in-flight transitions.
  const palms = el("palms");
  // Other seats often produce several events without changing the local hand.
  // Compare both card identities and visible state before doing any layout reads.
  const passive = !isMine() || input.kind === "fx";
  const state = passive && !input.transfer && !["inspect","drop","recast"].includes(input.fx)
    ? [me.hero,me.valor,me.dead,me.ult,me.hero===89 && luxPoints(g,me),me.cycle,ar,
       useLimit(me),mystLimit(me),g.active===0 && me.spent,g.attr,me.echoGear,
       me.hand.length,...me.hand,...me.m] : null;
  const unchanged = state && palms.lastState?.length === state.length &&
    state.every((v,i)=>palms.lastState[i] === v);
  palms.lastState = state;
  if (aimOnly && acting) {
    for (const card of el("palms").querySelectorAll(".held")) {
      const secret = card.closest(".secret");
      const active = armed && (secret
        ? !!armed.op.c && armed.op.c === me.m[Number(card.dataset.do?.split(":")[1])]
        : armed.i === Number(card.dataset.op) && armed.pos === steelIndex(card));
      card.classList.toggle("aimed", !!active);
    }
  } else if (!unchanged) {
  const reply = (test) => input.peace && isMine() ? (test({card:input.peace})?0:-1) : (answering() ? input.opts.findIndex(test) : -1);
  const card = (
    s,
    i,
    other = "",
    tag = "",
    r = -1,
    pos = null,
    alternate = -1,
  ) =>
    '<button class="held ' +
    (i >= 0 || (pos!==null&&b>=0) ? "playable " : "") +
    (r >= 0
      ? "responding "
      : i >= 0 || (pos !== null && b >= 0)
        ? "live "
        : "") +
    ((i >= 0 && armed?.i === i && (pos === null || armed.pos === pos)) ||
    (alternate >= 0 && armed?.i === alternate)
      ? "aimed"
      : "") +
    '" ' +
    (r >= 0
      ? 'data-do="ans:' + r + '" data-reply="' + r + '"'
      : pos !== null && b >= 0 && i < 0
        ? 'data-do="payHand:' + pos + '"'
        : hintOp(null, i)) +
    (i < 0 && other && r < 0 ? ' data-hint="' + esc(other) + '"' : "") +
    ">" +
    s +
    "</button>" +
    tag;
  const fan = (list, type) => {
    let n = list.length,
      secret = type === "secret",
      step = Math.min(
        secret ? 140 : 103,
        (secret ? 375 : 362) / Math.max(n - 1, 1),
      );
    return (
      '<div class="fan ' +
      type +
      (secret && me.valor ? " valorDim" : "") +
      (n >= 4 ? " packed" : "") +
      '">' +
      list
        .map((s, j) => {
          const dx = step * (j - (n - 1) / 2);
          return (
            '<div class="leaf" style="--dx:' +
            dx +
            "px;--dy:" +
            (dx * dx) / (secret ? 1610 : 1530) +
            "px;--tilt:" +
            dx / (secret ? 22 : 20) +
            'deg">' +
            s +
            "</div>"
          );
        })
        .join("") +
      "</div>"
    );
  };
  const normals = me.hand.map((x, pos) =>
    card(
      handHTML(x),
      opt((o) => o.hand === x),
      x === "闪"
        ? "受到杀时可以打出闪，也可支付 1 金币"
        : x === "万能"
          ? "可作杀、闪或 1 金币"
          : "可出杀或支付 1 金币",
      "",
      reply((o) => o.hand === x),
      pos,
    ),
  );
  if (me.echoGear)
    normals.push(
      card(
        smallCard(me.echoGear),
        opt((o) => o.action === "echoGear"),
      ),
    );
  const magic = me.m.map((x, k) => {
    const i = opt((o) => o.c === x && o.action !== "asKill"),
      j = opt((o) => o.c === x && o.action === "asKill");
    return card(
      (weaponSlash(me,x)?face26({card:x,overlay:"杀"}):
       smallCard(x)),
      i,
      "",
      "",
      reply((o) => o.card === x),
      null,
      j,
    );
  });
  const extras = acting
    ? a.opts
        .map((o, i) =>
          ["armor", "weapon", "clear", "discard"].includes(o.action)
            ? actButton(rich(o.label), i, "tiny extra-"+o.action)
            : "",
        )
        .join("")
    : "";
  const mana=manaDisplay(me);
  const usage = Array.from(
    { length: mana.cap },
    (_, i) =>
      '<i class="' +
      (i < mana.cap-mana.left ? "on" : "") +
      '"></i>',
  ).join("");

  const oldSteel = fanSnapshot("steel"),
    oldSecret = fanSnapshot("secret");
  if(input?.who===0 && !input.virtual && !input.windSlash && !input.playSource &&
     (input.card || input.hand || input.fx==="slash")){
    const pending=g.localPlay;
    const secret=!!input.card, old=secret?oldSecret:oldSteel;
    if(old.length>(secret?me.m:me.hand).length){
      const key=secret?input.card:pending?.hand||input.hand||"杀";
      const chosen=pending && (secret?pending.card===key:!pending.card && pending.hand===key) && old[pending.index]?.key===key;
      const index=chosen?pending.index:old.findIndex(it=>it.key===key);
      if(index>=0){
        input.playSource=chosen?pending:playedFace(old[index].node);
        old.splice(index,1);
        delete g.localPlay;
      }
    }
  }
  if(input?.who===0&&["drop","recast"].includes(input.fx)&&!input.slot){
    input.origins??=input.cards.map(c=>{
      const old=oldSecret.find(o=>!o.marked&&typeof c!=="string"&&o.key?.id===c.id&&o.key?.color===c.color&&o.key?.uid===c.uid);
      if(!old)return null;
      old.marked=true;
      return locationOf(old.node.querySelector(".held")||old.node);
    });
  }
  if (input?.fx === "inspect" && input.who === 0)
    input.departure ??= oldSecret.find(
      (it) => it.key === input.inspection,
    )?.point;
  el("palms").innerHTML = me.dead
    ? '<div class="actions">' + btn("home", "返回主界面") + "</div>"
    : '<div class="runespace">' +
      vals.skills.map(skill).join("") +
      "</div>" +
      '<div class="meter secretMeter"><span>神秘牌 <b>' +
      me.m.length +
      '</b></span><span class="usage" data-hint="本回合已使用 ' +
      (g.active === 0 ? me.spent : 0) +
      " / " +
      useLimit(me) +
      " 张，结束时可留 " +
      mystLimit(me) +
      ' 张">' +
      usage +
      '</span></div>' +
      '<div class="meter steelMeter"><span>手牌 <b>' +
      me.hand.length +
      ' / 6</b></span><span data-hint="' + (chase ? "青龙之矛 · 可对"+name(g.ps[chase.chase])+"免费追击一次" : "剩余可用杀次数") + '" class="killLeft">' +
      crop(0) +
      "<b>" +
      (ar === Infinity ? "∞" : ar) + (chase ? " +1追击" : "") +
      "</b></span>" +
      (counted && me.hero===99 ? "连击 "+me.cycle+"/4" : "") +
      "</div>" +
      '<div class="actions">' +
      (exhausted ? "" : finishButton) +
      '</div><div class="extras">' +
      extras +
      "</div>" +
      fan(magic, "secret") +
      fan(normals, "steel");
  settleFan("steel", oldSteel, me.hand);
  settleFan("secret", oldSecret, me.m);

  if (!magic.length && !me.dead)
    el("palms").insertAdjacentHTML(
      "beforeend",
      '<div class="emptyDeck">' +
        I("cards") +
        "<span>" +
        (g.attr ? "牌库耗尽" : "暂无神秘牌") +
        "</span></div>",
    );
  if (acting)
    document.querySelectorAll(".secret .held").forEach((b, k) => {
      const c = me.m[k];
      if (!c || c.id === 97) return;
      b.dataset.do = "chooseSecret:" + k;
      if(me.hero===95)delete b.dataset.op;
      if (
        barrelAction() >= 0 || (rec >= 0 && canRecast(g, me, c)) ||
        opt((o) => o.action === "asKill" && o.c === c) >= 0
      )
        b.classList.add("live", "playable");
    });
  if(isMine() && input.kind==="respond")document.querySelectorAll(".secret .held").forEach((b,k)=>{
    if(input.opts.some(o=>o.card===me.m[k])||input.ward===me.m[k]||input.peace===me.m[k])b.classList.add("responding");
  });
  if (isMine() && (input?.ward || input?.guardGear)) {
    const c = input.ward || input.guardGear;
    document
      .querySelectorAll(".secret .held")
      [me.m.indexOf(c)]?.classList.add("live", "playable");
  }
  }
  if (!aimOnly) for(const player of g.ps)syncInventory63(player);
  refreshTrail();
  if (acting)
    el("notice").innerHTML = armed
      ? (armed.payment652?"恶意收购 · 选择发起者":armed.op.c ? "选择目标" : "选择目标 · "+brief(armed.op.label)) +
        (armed.op.action === "slash" &&
        armed.pos != null &&
        armed.pos >= 0 &&
        b >= 0
          ? btn("payArmed", lootChoice63("购买神秘牌",1), "tiny")
          : "") +
        "　" +
        btn("cancel", "取消", "tiny")
      : exhausted ? finishButton : "";
}
function isCardPick(a) {
  return (
    a?.title?.startsWith("种蘑菇") ||
    (!!a?.opts?.some((o) => o.card || o.back || o.hand) &&
      !a.requested && !a.react62 &&
      !a.ward &&
      !a.spellPrompt &&
      !["action", "drop", "aim", "target"].includes(a.kind))
  );
}
function handPick(a) {
  return (
    a.kind === "draw" || a.opts?.every((o) => o.hand || o.back === "steel")
  );
}
function clearArrows(){
  el("targetLine")?.replaceChildren();
  world.querySelectorAll(".replayArrow").forEach(n=>n.remove());
}
function picker(a) {
  clearArrows();
  const root = el("prompt");
  if (root.querySelector(".pickStage") && root.current === a) return;
  root.current = a;
  const manaBar=a.kind==="draw" && a.title?.startsWith("法力药水") && el("seats").children[0]?.querySelector(".manaStrip");
  if(manaBar)manaBar.classList.add("manaGrow");
  for(const note of world.querySelectorAll("#replayFX .quickNote,.tail63 .quickNote,#float .quickNote,.manaPopup")){
    animate(note, [{opacity:getComputedStyle(note).opacity},{opacity:0}],{duration:115,fill:"forwards"}).onfinish=()=>note.remove();
  }
  const cards=a.bladeConfirmed?a.opts.slice(0,-1):a.opts;
  const n = cards.length,
    cols = n <= 7 ? n : Math.ceil(n / Math.ceil(n / 8)),
    roomy =
      a.kind !== "draw" && a.opts.some((o) => o.card || o.back === "secret"),
    size = roomy
      ? n <= 7
        ? Math.min(222, Math.floor((1490 - 32 * (cols - 1)) / cols))
        : n <= 16
          ? 151
          : 106
      : n <= 7
        ? 180
        : n <= 16
          ? 139
          : 106;
  root.innerHTML =
    '<section class="pickStage ' +
    (roomy ? (n <= 7 ? "roomy" : "roomy rows") : "") +
    '" style="--cols:' +
    cols +
    ";--size:" +
    size +
    'px"><div class="shade"></div><div class="pickBody"><h2>' +
    brief(a.title) +
    ' <small></small><span class="pickClock"><i></i><b></b></span></h2><div class="pickCards">' +
    cards
      .map((o, i) => {
        const html = a.title.startsWith("种蘑菇")
          ? '<span class="pickBack secret"><i>' + esc(o.label) + "</i></span>"
          : o.back
            ? '<span class="pickBack ' +
              o.back +
              '"><i>' +
              (o.back === "steel" ? "手牌" : "神秘牌") +
              "</i></span>"
            : o.card
              ? smallCard(o.card)
              : o.hand
                ? '<span class="flipSpace" style="--stagger:'+((page==="draft"?510:210)+Math.min(i*55,275))+'ms"><span class="flipSteel"><span class="pickBack steel"></span>'+handHTML(o.hand)+'</span></span>'
                : '<span class="pickSkip">' + rich(o.label) + "</span>";
        return (
          '<div class="pickSlot"><button data-do="pickCard:' +
          i +
          '" aria-pressed="false" aria-label="' +
          esc(o.label) +
          '">' +
          html +
          '</button>' +
          (a.royalPick ? "" : '<button class="btn gold pickChoose" data-do="takePick:'+i+'">选择</button>') +
          '</div>'
        );
      })
      .join("") +
    "</div>" +
    (a.royalPick ? '<button class="btn gold pickChoose royalConfirm" data-do="royalConfirm" disabled>确认选择</button>' : "") +
    (page==="draft" && a.kind==="draw" ? '<div class="initialSeat"><strong>第 '+actionSeat(g,me.id)+' 顺位</strong>请根据您的顺位和战术选择初始手牌</div>' : "") +
    "</div>" +
    (a.min === 0
      ? '<button class="pickPass" data-do="pickPass">不放置</button>'
      : "") +
    '<button class="peek" data-do="peek">切换</button></section>';
  if(manaBar){
    const [x,y]=locationOf(manaBar);
    const shade=root.querySelector(".shade");
    shade.style.maskImage=shade.style.webkitMaskImage="radial-gradient(ellipse 156px 66px at "+x+"px "+y+"px,transparent 46%,#000)";
  }
  if((a.royalPick || /^(宝藏发掘|补给商店|密钥)/.test(a.title)) && a.who===0 && !a.shopOpened){a.shopOpened=true;sample("store41")}
  if(page==="draft" && a.kind==="draw" && (n===6) && !a.coinIntro){
    a.coinIntro=true;
    const stage=root.firstElementChild;
    stage.classList.add("mint","landing");
    stage.inert=true;
    stage.querySelectorAll(".flipSpace").forEach((node,i)=>{
      node.style.setProperty("--stagger",(1170+i*68)+"ms");
      node.style.setProperty("--fall",(180+i*78)+"ms");
      node.style.setProperty("--reach",(1310-i*195)+"px");
      node.insertAdjacentHTML("beforeend",'<i class="mintCoin"></i>');
    });
    const last=stage.querySelectorAll(".flipSteel")[n-1];
    const finish=()=>{
      if(!stage.isConnected || input!==a || !stage.inert)return;
      stage.inert=false;
      stage.classList.remove("landing");
      started=performance.now();
    };
    last.addEventListener("animationend",e=>{if(e.animationName==="mintTurn")finish()});
    setTimeout(finish,2400);
    setTimeout(()=>{if(stage.isConnected && !paused)sample("mint43")},607);
  }
  paintPick();
}
function paintPick() {
  const stage = el("prompt")?.querySelector(".pickStage");
  if (!stage) return;
  stage.querySelector("h2>small").textContent =
    input.max != null ? picked.length + " / " + input.max : "";
  const royal = stage.querySelector(".royalConfirm");
  if (royal) royal.disabled = picked.length !== input.max;
  stage.querySelectorAll(".pickSlot").forEach((slot, i) => {
    const selected = picked.includes(i);
    slot.classList.toggle("lit", selected);
    slot.firstElementChild.setAttribute("aria-pressed", String(selected));
    const confirm = slot.querySelector(".pickChoose");
    if(confirm)confirm.hidden = !(
      selected &&
      !handPick(input) &&
      picked.length >= (input.min ?? 1)
    );
  });
}
function pickAction(key, i) {
  const stage = el("prompt")?.querySelector(".pickStage");
  if (!stage || paused || !waiting || stage.classList.contains("leaving"))
    return;
  if (key === "pickPass" && input.min === 0) {
    next([]);
    return;
  }
  if (key === "clearPick") {
    picked = [];
    paintPick();
    return;
  }
  if (key === "peek") {
    const hide = stage.classList.toggle("peekMode");
    if(!hide)sample("store41");
    stage.querySelector(".pickBody").inert = hide;
    tip.innerHTML = "";
    return;
  }
  if (stage.classList.contains("peekMode")) return;
  if (key === "pickCard") {
    const flip=stage.querySelectorAll(".pickSlot")[i]?.querySelector(".flipSteel");
    if(flip)for(const anim of flip.getAnimations())if(anim.playState!=="finished" && Number.isFinite(anim.effect.getComputedTiming().endTime))anim.finish();
    if (picked.includes(i)) picked = picked.filter((j) => j !== i);
    else {
      if (picked.length >= (input.max ?? 1)) picked.shift();
      picked.push(i);
    }
    paintPick();
    if (!handPick(input) || picked.length !== (input.max ?? 1)) return;
  } else if(key==="royalConfirm"){
    if(!input.royalPick || picked.length!==input.max)return;
  } else if (!picked.includes(i) || picked.length < (input.min ?? 1)) return;
  if(input.who===0 && (input.royalPick || /^(宝藏发掘|补给商店|密钥)/.test(input.title)))sample("confirm41");
  const a = input,
    choice = a.min != null ? [...picked] : picked[0];
  clearTimeout(clock);

  const draw = a.kind === "draw",
    gain =
      a.kind === "secretsMulti" ||
      (a.kind === "secrets" && /宝藏发掘|补给商店|密钥/.test(a.title)),
    duration = draw || gain ? 0 : 180;
  if (draw || gain) {
    if(!a.royalPick && !a.title?.startsWith("法力药水"))sound("draw");
    for (const id of picked) {
      const pt = locationOf(
        stage.querySelectorAll(".pickSlot")[id].firstElementChild,
      );
      if (draw) sources.steel.push(pt);
      else if (a.opts[id].card){
        pt.pilePick=a.royalPick || /^(宝藏发掘|密钥)/.test(a.title);
        sources.secret.set(a.opts[id].card,pt);
      }
    }
  }
  stage.classList.add("leaving");
  if(page==="match" && !duration){
    const tail=stage.cloneNode(true);
    const current=stage.querySelector(".pickClock i");
    if(current)tail.querySelector(".pickClock i").style.transform=getComputedStyle(current).transform;
    tail.querySelectorAll(".lit").forEach(el=>el.style.visibility="hidden");
    tail.querySelectorAll(".flipSteel").forEach(el=>el.style.animation="none");
    tail.classList.add("pickTail");
    tail.inert=true;
    world.append(tail);
    animate(tail, [{opacity:1},{opacity:0}],{duration:280,fill:"both"}).onfinish=()=>tail.remove();
  }
  if (!duration) {
    if (draw) g.chosenDraw = true;
    next(choice);
    return;
  }
  setTimeout(() => {
    if (a !== input) return;
    if (paused) {
      stage.remove();
      return;
    }

    next(choice);
  }, duration);
}
// Cache board-space points, not detached DOM nodes. Removed signs still flash
// at their previous positions. Repainting a seat alone never triggers a pulse.
const signSelector632=[
  ".effectBadge",".contractCount",".critical27",".tomb",".roleNote:not(.mark0)",
  ".barrier",".fractured34",".weapon32",".spent32",".eq.filled:not(:has(.weapon32))"
].join(",");
function flashSigns632(seats,changed){
  const cache=seats.signs632??=[];
  const pulses=[];
  for(const [i,dirty] of changed.entries()){
    if(!dirty)continue;
    const seat=seats.children[i],prior=cache[i];
    const now=new Map(), copies=new Map();
    const labels=seat.querySelectorAll(signSelector632);
    for(const el of labels){
      const badge=el.classList.contains("effectBadge");
      const text=badge?el.querySelector("b")?.textContent||el.getAttribute("aria-label"):
        el.classList.contains("roleNote")?el.title:el.textContent;
      const group=badge ? text.replace(/[+×：] *\d+(?:\/\d+)?$/, "").trim()+":"+el.dataset.from :
        el.classList[0]+(el.classList.contains("lux63")?".lux":"");
      const n=copies.get(group)||0;
      copies.set(group,n+1);
      const key=group+"#"+n;
      const prev=prior?.get(key);
      const value=text+"|"+(el.getAttribute("aria-label")||"");
      const tone=el.style.getPropertyValue("--tone")||
        (el.matches(".tomb,.critical27,.fractured34")?"#ff8864":el.matches(".barrier:not(.lux63)")?"#79eeff":"#ffdf89");
      const point=prior && prev && prev.value===value && prev.order===now.size &&
        prior.size===labels.length && prev.seat===seat.style.cssText ?
        prev.point : locationOf(el);
      const item={value,tone,point,order:now.size,seat:seat.style.cssText,barrel:text==="火药桶"};
      now.set(key,item);
      if(prior && (!prev || prev.value!==value))pulses.push([item,false]);
    }
    if(prior)for(const [key,item] of prior)if(!now.has(key))pulses.push([item,true]);
    cache[i]=now;
  }
  if(!pulses.length)return;
  const fragment=document.createDocumentFragment();
  for(const [{point:[x,y,w],tone,barrel},gone] of pulses){
    if(!(w>0))continue;
    const fx=document.createElement("i");
    fx.className="signFlash632 "+(gone?"gone":"added");
    fx.setAttribute("aria-hidden","true");
    fx.style.cssText="left:"+x+"px;top:"+y+"px;width:"+Math.min(128,Math.max(42,w+14))+"px;--tone:"+tone+
      ";--time:"+Math.max(360,Math.round(630/cfg.speed))+"ms";
    fx.innerHTML="<b></b><em></em>";
    if(barrel && !gone && input.fx==="mark"){
      const lag=(490/(cfg.speed===2.5?cfg.speed:Math.sqrt(cfg.speed))+110)*.68;
      fx.style.setProperty("--sign-delay",lag+"ms");
    }
    fx.onanimationcancel=fx.onanimationend=ev=>{if(ev.target===fx && !ev.pseudoElement)fx.remove()};
    fragment.appendChild(fx);
  }
  world.append(fragment);
}
function statusRail(p) {
  if (p.dead) return p.pendingBlast?'<div class="effectRail" style="--pitch:34px"><span class="effectBadge" aria-label="火药桶" style="--tone:#ff9c47">'+portrait(g.ps[p.marks])+'<b>火药桶</b></span></div>':"";
  const tags = [];
  function tag(title, source, desc, color = "#ffbb69") {
    const from = g.ps[source] || p;
    const label = title + " · 来源 " + name(from) + " · " + desc;
    tags.push(
      '<span class="effectBadge" data-from="'+from.id+'" style="--tone:' +
        color +
        '" data-hint="' +
        esc(label) +
        '" aria-label="' +
        esc(label) +
        '">' +
        portrait(from) +
        "<b>" +
        esc(title) +
        "</b></span>",
    );
  }
  if(p.scout!=null)tag("揭露",p.scout,H[131].skills[0][2],"#69ebdc");
  if(p.hero===87&&p.hp===1)tag("镜花水月",p.id,H[87].skills[2][2],"#ff86cb");
  if(p.valor)tag("华洛",p.id,H[131].skills[2][2],"#ffda84");
  if(p.inside!=null)tag("潜行",p.id,"不可被选定，已潜入"+name(g.ps[p.inside]),"#dd9cee");
  for(const x of g.ps)if(!x.dead && x.inside===p.id)tag("裂舍影",x.id,H[130].skills[2][2],"#ff7590");
  for(const c of p.contracts||[])if(!g.ps[c.by]?.dead)tag("悬赏 +"+c.qty,c.by,M[142].text,"#f2c174");
  if(p.skipActionBy!=null)tag("击飞",p.skipActionBy,"下个常规回合跳过出牌阶段。","#ffbc76");
  
  if(p.onLoan)tag("及时救难",p.rescuer,"额外回合结束时未完成击杀，守护天使优先生效，否则直接阵亡。","#ff87ce");
  if(p.hero===134 && p.overload)tag("超载 ×"+p.overload,p.id,H[134].skills[1][2],"#ddafff");
  if(p.hunt)tag("猎手本能",p.id,H[134].skills[2][2],"#dda1ff");
  if(p.mobilize)tag("杀 +"+p.mobilize,p.id,M[140].text);
  if(p.fury)tag("无尽怒火",p.id,H[135].skills[2][2],"#ff7e59");
  if(p.hero===135 && p.hp<maxLife(p))tag("嗜血 +"+(maxLife(p)-p.hp),p.id,H[135].skills[0][2],"#ffa380");
  for(const x of g.ps)if(x.spin?.includes(p.id) && x.id===g.active)tag("旋风斩",x.id,H[135].skills[1][2],"#ff9879");
  if (p.burn != null)
    tag(
      "点燃",
      p.burn,
      "无法回复生命，回合结束受到 1 点伤害。仍可救援。",
      "#ff7657",
    );
  if (p.marks != null)
    tag(
      "火药桶",
      p.marks,
      H[103].skills.find((s) => s[0] === "枪火谈判")[2],
      "#ff9c47",
    );
  if (p.shield != null)
    tag("护盾 ×"+bonusShield(p), p.shield, "抵挡 1 点伤害，持盾期间杀的伤害 +1。", "#ffe579");
  if(p.hero===99){
    const count=input.fx==="slash"&&input.who===p.id?input.strikeNo:p.cycle;
    tag("已使用杀："+count+"/4",p.id,H[99].skills.find(x=>x[0]==="双重打击")[2],count===4?"#ffcf46":"#9ce8bc");
  }
  if(p.hero===96){
    const firing=input.who===p.id&&input.strikeNo&&(input.fx==="slash"||input.hand==="杀");
    tag(firing?"第 "+input.strikeNo+" 枪":"下一枪 · "+(p.cycle+1),p.id,"使用、响应打出和虚拟杀共用枪序。响应不扣主动次数。",p.cycle===3&&!firing?"#ffbb4f":"#ead3ab");
  }
  if(p.hero===120){
    tag("斩钢闪 "+(g.active===p.id?(p.windDue?2:p.played%2):0)+"/2",p.id,H[120].skills[0][2],"#74eaff");
    tag("浪客 "+(p.dodges||0)+"/3",p.id,H[120].skills[1][2],"#81e6b8");
    if(p.ult)tag("破甲",p.id,"杀伤害 +1 且无视防具。", "#ffcc70");
  }
  if (p.show) tag("窃听", p.revealedBy, H[91].skills[1][2], "#b4aaff");
  if (p.boost)
    tag(
      "幕刃 +" + p.boost,
      p.id,
      "攻击与距离各永久增加 " + p.boost + "。",
      "#ec97bd",
    );
  if (g.active === p.id && p.more)
    tag("法力 +" + p.more, p.id, M[45].text, "#85cfff");
  if(p.bardStacks)tag("星体束缚 ×"+p.bardStacks,p.bardSource,["","下次少摸 1 张手牌","下次少摸 1 张手牌和 1 张神秘牌","跳过下次摸牌阶段"][p.bardStacks],"#b0cdff");
  if(p.stasisPending)tag("调和命运",p.stasisSource,"常规回合结束时不可被选定。","#fdd575");
  if (p.stasis)
    tag("调和命运", p.stasisSource, "不可被选定。", "#fdd575");
  for (const s of g.ps) {
    if(s.dead)continue;
    for (const [list, title, desc, tone] of [
      [s.delays, M[34].n, "来源英雄下回合准备阶段受到 1 点伤害。", "#52e0be"],
      [s.repeat, "绝念斩", "来源英雄下回合准备阶段受到 1 点伤害。", "#ff8ea2"],
    ]) {
      const n = list.filter((i) => i === p.id).length;
      if (n) tag(title + (n > 1 ? " ×" + n : ""), s.id, desc, tone);
    }
    if(s===p && s.wall===-2)tag("禁军之墙",s.id,"与所有英雄的距离永久固定为 3。","#ecc36f");
    else if (s.wall === p.id || (s === p && s.wall >= 0))
      tag(
        "禁军之墙",
        s.id,
        "与" +
          name(s === p ? g.ps[s.wall] : s) +
          "的距离固定为 3。",
        "#ecc36f",
      );
  }
  for (const [key, title] of Object.entries({
    guarded: "新月护卫",
    untouch: "阿尔法突袭",
    spirit: "灵体",
    hide: "游击队",
    unlimited: "血统",
    vessel: "君命",
  }))
    if (p[key])
      tag(
        title,
        p.id,
        herb.flatMap((h) => h.skills).find((s) => s[0] === title)?.[2] ||
          "不可被选定",
        "#7ed5ff",
      );

  if(p.rallyRange)tag("动员大会",p.id,"本回合下一张杀无距离限制","#ffc859");
  if (p.fireNext) tag("闪现", p.id, spellText[2], "#fbdf6d");
  if (g.active === p.id && g.stage.includes("出牌"))
    for (const [key, id] of [
      ["twin", 6],
      ["power", 21],
    ])
      if (p[key]) tag(M[id].n, p.id, M[id].text, "#a5e689");
  if (!tags.length) return "";
  return (
    '<div class="effectRail" style="--pitch:' +
    Math.min(34, (p.id ? 155 : 116) / tags.length) +
    'px">' +
    tags.join("") +
    "</div>"
  );
}
function cardPoint(id, zone) {
  const [x, y] = spots[id];
  if (zone === "weapon" || zone === "armor")
    return [
      x + (spots[id]===originalSpots[0] ? -232 : -29) + (zone === "armor" ? 58 : 0),
      y + (spots[id]===originalSpots[0] ? -138 : 42),
    ];
  if (!id) return [zone === "hand" ? 855 : 290, 802];
  if(zone==="secret"){
    const counter=secretCounter(id);
    if(counter?.offsetWidth)return locationOf(counter).slice(0,2);
  }
  return [x + (zone === "hand" ? -39 : 39), y - 23];
}
function mushroomFX(a, ms) {
  const plant = a.fx === "plant",
    n = plant ? a.qty : 1;
  return Array.from({ length: n }, (_, i) => {
    const [x, y] = cardPoint(plant ? a.who : a.target, "secret"),
      off = (i - (n - 1) / 2) * 146;
    return (
      '<div class="mushFX ' +
      (plant ? "planting" : "springing") +
      '" style="--ms:' +
      ms +
      "ms;--x:" +
      x +
      "px;--y:" +
      y +
      "px;--mid:" +
      (800 + off) +
      "px;--angle:" +
      off / 26 +
      'deg"><div>' +
      smallCard({ id: 97, color: "混" }) +
      "</div><i>" +
      crop(97) +
      "</i></div>"
    );
  }).join("");
}
function bladeOffer(a){
  return a?.kind==="choose" && !a.bladeConfirmed && a.title?.startsWith("选择弃置") &&
    a.opts.at(-1)?.label==="放弃" && a.opts.at(-1).val===null;
}
function promptBox(a) {
  if(bladeOffer(a)){
    el("prompt").replaceChildren();
    a.auto=a.opts.length-1;
    el("notice").innerHTML="是否发动破败王者之刃？　"+
      btn("activateBlade","发动","gold tiny")+btn("ans:"+a.auto,"放弃","tiny");
    return;
  }
  if(a.title==="猜测这张牌的颜色"){
    el("prompt").replaceChildren();
    el("notice").innerHTML='<span>搜查令 · 猜测颜色</span>'+a.opts.map((o,i)=>
      btn("ans:"+i,o.label==="混"?"金":o.label,"tiny guess662 c"+o.label)).join("");
    return;
  }
  if(a.kind==="respond" && a.title?.startsWith("兰顿之兆 ·")){
    el("prompt").replaceChildren();
    el("notice").innerHTML="响应 "+responseOrigin(a)+"　"+rich("兰顿之兆")+"　"+btn("ans:"+a.opts.findIndex(o=>o.val===true),"发动","gold tiny")+btn("ans:"+a.auto,"放弃","tiny");
    return;
  }
  if(a.encore && a.kind==="target"){
    el("prompt").innerHTML='<div class="inline aimHint encoreHint">谢幕 · '+a.encore+' 点伤害　请选择目标并确认　超时自动选择</div>';
    return;
  }
  if(a.kind==="rps"){signChoices42(a);return}
  if(a.huntPrompt){
    el("notice").innerHTML=avatar(a.source)+" 回合结束　"+a.opts.map((o,i)=>
      btn("ans:"+i,esc(o.label),o.val?"gold tiny":"tiny")).join("　");
    return;
  }
  if(!a.ward && a.spellPrompt==null && !a.guardGear &&
     (a.kind==="respond" || a.kind==="choose") && a.min==null && a.opts.length<=5 &&
     a.opts.every(o=>o.target==null&&!o.card&&!o.hand&&!o.back)){
    el("notice").innerHTML='<span>'+(a.forcedSource!=null?'响应 '+avatar(a.forcedSource)+' 的 '+rich('强征')+'　':'')+brief(a.title)+'</span>'+a.opts.map((o,i)=>btn("ans:"+i,lootChoice63(esc(o.label==="混"?"金":o.label)),o.val==null||o.val===false?"tiny":"gold tiny")).join("");
    return;
  }
  if (
    ["aim", "target", "multi"].includes(a.kind) &&
    a.opts.some((o) => o.target != null)
  ) {
    const skip = a.opts.findIndex((o) => o.target == null);
    el("prompt").innerHTML =
      '<div class="inline aimHint">' +
      brief(a.title) +
      (skip >= 0 ? btn("ans:" + skip, "放弃") : "") +
      (backtrack ? btn("rewind", "取消") : "") +
      (a.kind === "multi"
        ? '<span class="submit">' + btn("confirm", "确定", "gold") + "</span>"
        : "") +
      "</div>";
    updateSelection();
    return;
  }
  if (isCardPick(a)) {
    picker(a);
    return;
  }
  if (a.guardGear) {
    el("notice").innerHTML =
      '<span>护卫 · 摸到</span><span ' +
      tagCard(a.guardGear) +
      ">" +
      rich(M[a.guardGear.id].n) +
      " " +
      esc(M[a.guardGear.id].n) +
      "</span>" +
      btn("ans:0", "立即装备", "gold") +
      btn("ans:1", "留在手里");
    return;
  }
  if(a.ward){
    el("notice").innerHTML=(a.title.includes(" → ")?esc(a.title.split(" → ")[0])+" → ":esc(a.title)+" · 保护 ")+avatar(a.recipient)+"　"+btn("passWard","放弃","tiny");
    return;
  }
  if (a.spellPrompt != null) {
    const i = a.spellPrompt;
    if(i===2){
      const counter=a.counterFlash || a.threat==="闪现";
      const label=counter?"反制闪现":"闪现抵消";
      const origin=counter?(a.original ? "继续结算【"+a.original+"】" : "继续原效果"):"对你使用【"+a.threat+"】";
      el("notice").innerHTML='<div class="spellAsk flashChoice">'+avatar(a.source)+
        '<span>'+esc(counter?"已闪现 · "+origin:origin)+'</span>'+
        '<button class="btn gold tiny" data-do="flashReply" aria-label="'+label+'">'+spellImage(2)+label+'</button>'+
        btn("ans:1","放弃","tiny")+'</div>';
      return;
    }
    el("notice").innerHTML =
      '<div class="spellAsk">' +
      avatar(a.source) +
      (a.threat ? " " + brief(a.threat) : "") +
      '<button class="castSpell" data-do="ans:0" aria-label="' +
      spells[i] +
      '" data-hint="' +
      esc(spells[i] + " · " + (a.healText||spellText[i])) +
      '">' +
      spellImage(i, a.healText||spellText[i]) +
      '</button><button class="btn tiny" data-do="ans:1" aria-label="放弃">放弃</button></div>';
    return;
  }

  let multi = a.min != null;
  let list = a.opts
    .map((o, i) => {
      let label =
        o.hand && multi
          ? handHTML(o.hand)
          : o.card
            ? smallCard(o.card)
            : o.target != null
              ? portrait(g.ps[o.target]) +
                (o.label === name(g.ps[o.target])
                  ? ""
                  : "<span>" + rich(o.label) + "</span>")
              : o.label === "混"
                ? "金"
                : lootChoice63(rich(o.label));
      if (o.back) label = '<i class="blindCard ' + o.back + '"></i>' + o.label;

      return (
        '<button class="choice ' +
        (o.card || (o.hand && multi) ? "hascard " : "") +
        (o.target != null ? "hasface " : "") +
        (o.val === false || o.val === null ? "pass" : "") +
        '" data-do="' +
        (multi ? "toggle" : "ans") +
        ":" +
        i +
        '" ' +
        (o.card ? tagCard(o.card) : "") +
        ">" +
        label +
        "</button>"
      );
    })
    .join("");
  el("prompt").innerHTML =
    '<section class="ask ' +
    a.kind +
    (a.title.includes("种蘑菇") ? " plantPick" : "") +
    '"><h2>' +
    brief(a.title) +
    '</h2><div class="options">' +
    list +
    "</div>" +
    (multi
      ? '<div class="submit">' +
        (backtrack ? btn("rewind", "取消") : "") +
        btn("confirm", "确定", "gold") +
        "</div>"
      : "") +
    "</section>";
  if (multi) updateSelection();
}
function updateSelection() {
  if (input.opts?.some((o) => o.target != null)) {
    const ids = picked.map((k) => input.opts[k]?.target);
    if(input.windHurricane && g.forecastSlash)previewTargets({action:"virtual"},ids);
    document
      .querySelectorAll(".seat")
      .forEach((node) =>
        node.classList.toggle("pickedTarget", ids.includes(+node.dataset.seat)),
      );
  }
  el("prompt")
    .querySelectorAll(".choice")
    .forEach((el, i) => el.classList.toggle("sel", picked.includes(i)));
  let b = el("prompt").querySelector('.submit [data-do="confirm"]');
  if (b) {
    b.disabled = picked.length < input.min;
    b.textContent =
      (input.title.startsWith("重铸 ·")
        ? "重铸"
        : picked.length === 0 && !input.min
          ? "放弃"
          : (input.windHurricane||input.lotus)?"确认":"确定") +
      "　" +
      picked.length +
      " / " +
      input.max;
  }
}
// Start and end inside the owning cue, including rapid replays and parallel skills.
// Only the animation is fitted to its slot. Game and decision timers are untouched.
function timeGuidance(host,budget=Infinity){
  const field=host?.querySelector(".rayField");
  if(!field)return;
  const scale=Math.sqrt(cfg.speed);
  const total=Math.max(1,Math.min(1880/scale,budget-42));
  const travel=Math.round(Math.min(410/scale,total*.36));
  const fade=Math.round(Math.min(440/scale,total*.31));
  const follow=field.querySelectorAll(".hireSecond");
  if(follow.length){
    const delay=travel+Math.round(80/scale);
    for(const ray of follow){
      ray.querySelector(".rayFront").style.animationDelay=delay+"ms";
      ray.style.animationDelay=Math.round(Math.min(total+delay,budget-42)-fade)+"ms";
    }
  }
  field.style.setProperty("--flight",travel+"ms");
  field.style.setProperty("--fade",fade+"ms");
  field.style.setProperty("--out",Math.round(total-fade)+"ms");
}
function line(p, targets, center = false, replyIndex = -1) {
  const layer = el("targetLine");
  if (!layer) return;
  const [x, y0] = spots[p],
    y = y0 - 88;
  const pts = center
    ? [[replyIndex<0?800:800-163-replyIndex*128, 450]]
    : [...new Set([targets].flat())]
        .filter((t) => t !== p && spots[t])
        .map((t) => [spots[t][0], spots[t][1] - 88]);
  const paths = pts
    .map(([a, b]) => {
      const d = Math.hypot(a - x, b - y);
      if (d < 45) return "";
      const ux = (a - x) / d,
        uy = (b - y) / d,
        cut = center
          ? (replyIndex<0?1:.68)*Math.min(83 / Math.abs(ux), 114 / Math.abs(uy))
          : Math.min(86 / Math.max(Math.abs(ux), Math.abs(uy)), d * 0.37);
      const beginAt = Math.min(
        87 / Math.max(Math.abs(ux), Math.abs(uy)),
        d * 0.36,
      );
      const len=Math.max(1,d-cut-beginAt);
      const sx=x+ux*beginAt,sy=y+uy*beginAt;
      // All targets launch on the same frame. Replays copy this markup, so the
      // travelling light and fog use relative animation clocks, not JS timers.
      // The shaft and point share a single outline. Slide it past the fixed origin.
      const head=Math.min(32,len*.45), wing=head*.39, neck=head*.74;
      const edge=len-1;
      return `<span class="guidance" style="left:${sx}px;top:${sy}px;width:${len}px;--distance:${len}px;transform:rotate(${Math.atan2(uy,ux)}rad)">
        <span class="rayWake"><i class="rayFront">
          <svg aria-hidden="true" width="${len}" height="48" viewBox="0 -24 ${len} 48">
            <path d="M0 0 Q${len*.4} -4.1 ${edge-neck} -2.6
              L${edge-head*1.13} ${-wing*.76} L${edge-head*.73} ${-wing*.59}
              L${edge-head*1.22} ${-wing*1.38} L${edge} 0
              L${edge-head*1.22} ${wing*1.38} L${edge-head*.73} ${wing*.59}
              L${edge-head*1.13} ${wing*.76} L${edge-neck} 2.6 Q${len*.4} 4.1 0 0Z
              M${edge-head*1.09} ${-wing*.47} l${-head*.38} ${-wing*.38} ${-head*.68} ${-wing*.13} Z
              M${edge-head*1.13} ${wing*.48} l${-head*.31} ${wing*.35} ${-head*.53} ${wing*.08} Z"/>
          </svg>
        </i></span>
      </span>`;
    })
    .join("");
  layer.innerHTML=paths?'<div class="rayField">'+paths+'</div>':"";
  timeGuidance(layer);
}
function stop() {
  promptWatcher?.disconnect();
  clearTimeout(renderPreview63.timer);
  clearTimeout(trailClock);trailClock=null;
  stopTicks();
  world.querySelector(".draftCurtain")?.remove();
  document.getElementById("noteMenu")?.remove();
  clearTimeout(autoT);
  clearTimeout(clock);
  clearTimeout(glowT);
  seq++;
  flushVisuals();
  queuedSkillCard=null;lastLogged63=null;
  barrelFlights42.clear();
  clearTimeout(dockTimer);
  el("signs42")?.remove();
  world.querySelectorAll(".turnRibbon").forEach(node=>node.remove());
  el("skillDock39")?.remove();
  el("judgmentInfo")?.remove();
  world.querySelectorAll(".drawLines,.scytheFlight,.barrelFlight,.parallel63,.gain62,.return62,.signFlash632,.slash653").forEach(node=>node.remove());
  floating.innerHTML = "";
  tip.innerHTML = "";
  armed = drag = null;
}
function snapshot(decisions = journal) {
  return {duo:g.duo,seed:g.seed, ranked:g.ranked, level:g.level, loadout, notes:{...notes}, decisions};
}
function storeGame() {
  if (!settling && g && !g.finished && journal)
    set(saveKey(g.ranked), snapshot());
}
function loadGame(saved, remaining = null, ranked = !!saved?.ranked) {
  backtrack = null;
  stop();
  close(true);
  sources.steel = [];
  started = 0;
  paused = 0;
  resumeLimit = remaining;
  spec = false;
  page = "draft";
  loadout = {};
  focusHero = null;
  if(saved && remaining===null)primeMusic("draft");
  world.className = "picking";
  if(saved)duoMode=!!saved.duo;
  g = create(saved?.seed ?? Date.now(), ranked ? 0 : (saved?.level ?? cfg.level),duoMode);
  g.ranked = ranked;
  loadout = { ...saved?.loadout };
  notes = { ...saved?.notes };
  trail = [];lastLogged63=null;
  trailQueue = [];
  clearTimeout(trailClock);
  trailClock = null;
  recent = [];
  pinned = null;
  replies = [];
  clearDecision();
  counts = [];
  it = play(g);
  me = g.ps[0];
  top();
  journal = saved?.decisions || [];
  input = null;
  picked = [];
  content.innerHTML = "";
  let n = it.next();
  for (const d of journal) {
    while (!n.done && n.value.kind === "fx") {
      rememberPlay(n.value);
      n = it.next();
    }
    if (n.done) break;
    n = it.next(d);
  }
  // Set after replay so past draws don't animate on resume.
  g.onArrival=(id,card)=>{if(id===0)pendingRush.add(card)};
  if (!saved) {
    input = n.value;
    intro();
    storeGame();
  } else dispatch(n);
}
const resolveOrigins53=new WeakMap();
function rememberXin53(c){
  const node=[...el("palms").querySelectorAll(".secret .leaf")].find(n=>n.cardKey===c);
  if(!node)return;
  const face=node.querySelector(".held")||node;
  resolveOrigins53.set(c,[...locationOf(face),parseFloat(node.style.getPropertyValue("--tilt"))||0]);
}
// Record the visible face before target selection or the hand fan changes.
function playedFace(leaf){
  const face=leaf.querySelector(".held")||leaf;
  const [x,y]=locationOf(face);
  let angle=0,scale=1;
  for(const n of [leaf,face]){
    const style=getComputedStyle(n),m=new DOMMatrixReadOnly(style.transform==="none"?"":style.transform);
    angle+=Math.atan2(m.b,m.a)*180/Math.PI+(parseFloat(style.rotate)||0);
    scale*=Math.hypot(m.a,m.b)*(parseFloat(style.scale)||1);
  }
  return {x,y,angle,width:face.offsetWidth*scale};
}
function rememberPlaySource(d){
  const op=input.opts?.[d];
  if(!op)return;
  const card=op.c||op.card, hand=op.hand;
  if(!card&&!hand)return;
  const leaves=[...el("palms").querySelectorAll(card?".secret .leaf":".steel .leaf")];
  const match=n=>n?.cardKey===(card||hand);
  const chosen=leaves[armed?.pos];
  const node=match(chosen)?chosen:leaves.find(n=>match(n)&&n.classList.contains("chosenLeaf"))||leaves.find(match);
  if(node)g.localPlay={card,hand,index:leaves.indexOf(node),...playedFace(node)};
}
function next(d) {
  if (paused || !input) return;
  stopTicks();
  clearTimeout(clock);
  clearTimeout(autoT);
  if(page==="draft" && input.kind==="draw" && input.who===0 && !world.querySelector(".draftCurtain")){
    const curtain=document.createElement("div"), pending=input;
    curtain.className="riftVeil draftCurtain";
    curtain.innerHTML=crest();
    curtain.style.pointerEvents="auto";
    world.append(curtain);
    setTimeout(()=>{
      if(input!==pending || paused || !curtain.isConnected){curtain.remove();return}
      next(d);
    },330);
    return;
  }
  if(page==="match" && input.kind!=="fx" && input.who===0){
    if(input.kind==="action"||input.kind==="respond"||input.ward)delete g.localPlay;
    rememberPlaySource(d);
    if(me.hero===95 && armed?.op?.action==="asKill")rememberXin53(armed.op.c);
    waiting=false;
    el("notice")?.replaceChildren();
  }
  clearDecision();
  if (
    input.fx === "inspect" &&
    (input.success ? input.target : input.who) === 0
  )
    sources.secret.set(input.inspection, [800, 450, 216]);
  if (input.transfer && input.target === 0 && !input.wearable) {
    const pts = [...floating.querySelectorAll(".gift")].map(locationOf);
    if (input.ordinary) {
      if(input.toll63 && pts.length){
        pts[0].handoff63=true;
        // Crossfade at the handoff point. The real card stays in the hand.
        const face=floating.querySelector(".tollGift63");
        if(face){
          const tail=face.cloneNode(true),[x,y,width]=pts[0];
          tail.style.animation="none";
          tail.style.transform="translate("+x+"px,"+y+"px) scale("+width/110+")";
          const box=document.createElement("div");
          box.append(tail);world.append(box);finishTail63(box,240);
          animate(tail,[{opacity:1},{opacity:0}],{duration:145,fill:"both"});
        }
      }
      sources.steel=pts;
    }
    else if (pts.length) g.secretGift = pts[0];
  }
  floating.innerHTML = "";
  world.querySelectorAll(".estimatedHit").forEach(n=>n.remove());
  armed = null;
  drag = null;
  picked = [];
  if (el("prompt")) el("prompt").innerHTML = "";
  if (el("targetLine")) el("targetLine").innerHTML = "";
  backtrack = input.kind==="aim" && input.title?.includes("强征") ? backtrack :
    input.kind === "action" && input.who === 0
      ? { index: journal.length, started, limit }
      : null;
  if (input.kind !== "fx") {
    if (input.kind === "hero" && input.who === 0 && input.opts[d])
      say(input.opts[d].val, "开局选择英雄确认时", input.who === 0);
    if (input.who === 0 && ["rune", "spell"].includes(input.kind))
      loadout[input.kind] = d;
    journal.push(d);
    storeGame();
  }
  const selectedCopy=input.who===0 && input.kind==="pay" && input.title.startsWith("故技重施")
    ? el("palms")?.querySelectorAll(".steel .leaf")[d?.[0]] : null;
  const tollFrom=input.who===0 && input.kind==="pay" && input.title.startsWith("讨金少女") ?
    fanSnapshot("steel")[d?.[0]]?.point:null;
  const n = it.next(d);
  if(tollFrom && n.value?.toll63)n.value.departures=[tollFrom];
  if(selectedCopy && me.m.at(-1)?.copy)sources.secret.set(me.m.at(-1),locationOf(selectedCopy));
  dispatch(n);
}
function auto(ms, fn) {

  const id = seq;
  autoT = setTimeout(() => {
    if (!paused && id === seq) fn();
  }, ms);
}
function scoutCue(a){
  const match=g;
  let shown=false;
  const show=()=>{
    if(shown || page!=="match" || match!==g)return;
    shown=true;
    const art=el("seats")?.children[a.target]?.querySelector(".standFrame .heroArt");
    if(!art)return;
    const [x,y,w]=locationOf(art);
    const mark=document.createElement("div");
    mark.className="scoutEye131";
    mark.setAttribute("aria-hidden","true");
    mark.style.cssText="left:"+x+"px;top:"+(y-26)+"px;width:"+(w*1.16)+"px";
    mark.innerHTML=`<svg viewBox="0 0 260 112" fill="#101129">
      <path fill="#ffcd43" stroke="#151125" stroke-width="3" d="M7 11L89 33 71 5 120 27 154 3 149 25 251 9 202 39 257 36 188 64 204 83 159 75 123 106 97 75 37 92 60 65 2 54 58 44Z"/>
      <path d="M4 22L95 36 135 26 245 15 206 38 238 39 171 69 107 81 36 49 67 47Z"/>
      <path fill="#ffffdf" d="M74 45Q124 56 194 31Q146 89 74 45"/>
      <g class="iris131"><circle cx="135" cy="47" r="22" fill="#42f6e3" stroke="#111327" stroke-width="5"/><circle cx="135" cy="47" r="13"/><circle cx="142" cy="40" r="5" fill="white"/></g>
      <path stroke="#111327" stroke-width="5" fill="#fff5ba" d="M46 19L125 32 220 11 179 34 124 44Z"/>
      <path fill="white" d="M161 19L164 32 181 35 164 38 161 52 158 38 143 35 158 32Z"/>
      <path d="M76 77L178 67 167 78 191 78 174 99 67 106 84 94 63 95Z"/>
      <text x="130" y="97" text-anchor="middle" fill="#fff6b8" font-size="27" font-weight="1000" transform="rotate(-5 130 89)">揭露</text>
    </svg>`;
    world.append(mark);
    mark.onanimationend=e=>{if(e.target===mark)mark.remove()};
    setTimeout(()=>mark.remove(),1250);
  };
  voiceEvent(a,show);
  if(!shown)setTimeout(show,180);
}
const lotusFirst=new WeakMap();
function dispatch(n) {
  while(!n.done && n.value.fx==="scout"){
    if(page==="match")scoutCue(n.value);
    n=it.next();
  }
  if (n.done) {
    stop();
    if(g.ranked){
      const id=String(g.seed),book=settle(ledger(),id,breakdown(me.role,g.winner,me.kills).total);
      g.scoreAfter=bestTen(book);
      set(pointsKey(),book);
      if(ledger().entries[id]!=null)set(saveKey(true),null);
    }else set(saveKey(false),null);
    page = "finish";
    top();
    let win =
      g.winner === me.role || (g.winner === "执政官" && me.role === "护卫");
    if(!win)sound("lose");
    world.className = "finished";
    musicTheme("finish");
    content.innerHTML = finale(win);
    return;
  }
  const previous=input;
  input = n.value;
  if(input.fx==="ability" && input.skillName==="死亡莲华"){
    if(input.recipients?.length===2)lotusFirst.set(g,input);
    else lotusFirst.delete(g);
  }
  if(input.originSkill==="死亡莲华" && (input.fx==="hit" || input.fx==="absorb")){
    const cast=lotusFirst.get(g);
    if(cast && input.who===cast.who && input.target!==cast.who){
      input.lotusFollow=input.target===cast.recipients[0];
      lotusFirst.delete(g);
    }
  }
  if (input.fx === "endTurn") {
    if(page==="match" && input.hero===106 && !g.extra && g.pile.length && !g.ps[input.who].dead){
      const node=document.createElement("strong"),id=input.who;
      node.className="turnRibbon "+(id===0?"turnCenter":"seatTurn");
      node.dataset.turn="回合结束";node.textContent=(id===0?"你的":"")+"回合结束";
      const host=id===0?floating:el("seats").querySelector('[data-seat="'+id+'"]');
      const frame=id!==0&&host.querySelector(".standFrame");
      if(frame){const [x,y,w]=locationOf(frame);node.style.left=x+"px";node.style.top=y+"px";node.style.width=w+"px"}
      node.style.zIndex=75;
      world.append(node);world.dataset.dragonEnd=String(id);
      animate(node,[{opacity:0},{opacity:1,offset:.17},{opacity:1,offset:.8},{opacity:0}],{duration:1660/cfg.speed}).finished.then(()=>node.remove(),()=>node.remove());
    }
    // Keep the journal in order while teleport determines the next seat.
    waiting=false;
    rememberPlay(input);
    return next();
  }
  if (page === "match" && me.dead && !g.ranked) return quick54();
  // Present the conversion with the actual strike/response, retaining the log entry.
  if(page==="match" && input.hero===95 && input.fx==="ability" && input.text==="果决"){
    configureCue(input);
    rememberPlay(input);
    return next();
  }
  if(page==="match" && input.hero===95 && input.overlay && input.card){
    input.skillName="果决";
    if(input.who===0){
      if(!resolveOrigins53.has(input.card))rememberXin53(input.card);
      input.xinStart=resolveOrigins53.get(input.card);
      resolveOrigins53.delete(input.card);
    }
  }
  if(input.barrelNo){
    const badge=el("seats")?.children[input.target]?.querySelector('[aria-label^="火药桶"]');
    if(badge)input.blastOrigin=locationOf(badge);
  }
  // Submit the existing card decision so saves and replay retain the exact card.
  if(queuedSkillCard && input.kind==="secrets" && input.who===0 && /^(枪火谈判|橘子疗法|恶意收购)/.test(input.title)){
    const choice=input.opts.findIndex(o=>o.card===queuedSkillCard);
    queuedSkillCard=null;
    if(choice>=0)return next(choice);
  }
  if(input.kind==="action")queuedSkillCard=null;
  if(input.ordinary && input.transfer && !input.departures && input.who===0 && el("palms")){
    const before=fanSnapshot("steel");
    input.departures=input.faces.map(face=>{
      const i=before.findIndex(b=>b.key===face||b.key==="万能");
      return i>=0?before.splice(i,1)[0].point:null;
    });
  }
  if(input.fx==="returnSlash")prepareReturn62(input);
  if(el("seatTimers"))el("seatTimers").replaceChildren();
  if(page==="match"){
    world.classList.toggle("gestureStage",input.kind==="rps"||input.fx==="roll"||input.fx==="judgeWin");
    if(input.kind==="rps"||input.fx==="roll"){
      clearArrows();
      world.classList.add("judging");
      showJudgment(input);
      if(input.kind==="rps"&&!input.secondRoll){
        el("signs42")?.remove();
        if(input.who!==0 && input.opponent!==0)signChoices42(input,true);
      }
    }else if(!input.title?.startsWith("先驱") && !input.text?.startsWith("先驱") && input.fx!=="judgeWin" &&
      !(input.fx==="drop" && previous?.title?.startsWith("先驱"))){
      if(world.classList.contains("judging"))el("skillDock39")?.replaceChildren();
      el("signs42")?.remove();
      el("judgmentInfo")?.remove();
      world.classList.remove("judging");
    }else if(input.title?.includes("先驱")||input.fx==="drop")el("signs42")?.remove();
  }
  responseDue = previous?.fx === "request" && previous.who === input.who && input.kind === "respond" && !!input.requested;
  waiting = false;
  started = performance.now();
  if (
    input.who !== 0 ||
    !(
      ["pay", "multi"].includes(input.kind) &&
      /^(强征 · |购买 |选择目标 · |重铸 · )/.test(input.title)
    )
  )
    backtrack = null;
  if (
    page === "draft" &&
    (input.fx === "start" || (g.stage !== "选将" && g.stage !== "起手牌"))
  )
    arena();
  if (page === "match") {
    // Hold the previous health strip until its impact can be presented.
    if (busyVisual && (input.fx==="turn" || input.barrelNo || ["hit","absorb","heal","equip","revive","death"].includes(input.fx))) {
      input.awaitPresentation=true;
      resumeTask();
      return;
    }
    const localPick = input.who===0 && (input.kind!=="fx" || isCardPick(input) || (input.fx==="draw" && (input.purchase || input.chosen)));
    const lastPlay=el("ground")?.last;
    if(busyVisual && localPick && isCardPick(input) && lastPlay?.playSource && landing644(lastPlay)?.playState==="running"){
      input.awaitPresentation=true;
      resumeTask();
      return;
    }
    if(busyVisual && !localPick && (input.ward || ["draw","secrets","secretsMulti"].includes(input.kind) ||
       ["draw","refill","deal","trap"].includes(input.fx))){
      input.awaitPresentation=true;
      resumeTask();
      return;
    }
    refresh();
    if (me.dead && !spec && !(g.ranked&&result(g.ps))) {
      spec = true;
      storeGame();
      open(
        '<div class="roleIntro"><h1>你已阵亡</h1><p>'+(g.duo?'可继续观战队友的对局。':'其余玩家身份仍然保密。')+'</p>' +
          btn("quick54","快速结算","gold")+btn("close","观战") +
          "</div>",
        "compact",
      );
      return;
    }
  }
  if(page==="draft" && previous?.kind==="hero" && ["rune","spell"].includes(input.kind)){
    waiting=false;
    draft({kind:"hero",who:-1});
    content.querySelector(".selectionHall header>b").textContent="英雄选择完毕";
    auto(1800,()=>{started=performance.now();resumeTask()});
    return;
  }
  resumeTask();
}
function turnLabel(a) {
  return a.fx==="turn" ? "回合开始" : a.fx==="endTurn" ? "回合结束" : "";
}
// Both ribbons use the same animation clock. Nothing can advance the generator
// until both finish, including the first preparation trigger and AI prompts.
function turnTransition(a) {
  el("report653")?.replaceChildren();
  const token = a.transition = (a.transition || 0)+1;
  if(world.dataset.dragonEnd===String(a.previousSeat))a.previousSeat=null;
  delete world.dataset.dragonEnd;
  const same = a.previousSeat===a.who;
  const duration = Math.round(1660/cfg.speed);
  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const animations=[];
  waiting=false;
  clearArrows();
  dockSkill("");
  el("notice").replaceChildren();
  world.querySelectorAll(".turnRibbon").forEach(n=>n.remove());
  rememberPlay(a);
  for (const [id,start] of [[a.previousSeat,false],[a.who,true]]) {
    if (id==null) continue;
    const seat = el("seats").querySelector('[data-seat="'+id+'"]');
    const node=document.createElement("strong");
    node.dataset.turn=start?"回合开始":"回合结束";
    node.textContent=(id===0?"你的":"")+node.dataset.turn;
    node.className="turnRibbon "+(id===0?"turnCenter":"seatTurn");
    if (same) node.style.marginTop=(start?1:-1)*(id===0?46:27)+"px";
    const host=id===0 ? floating : seat;
    const frame=id!==0 && seat.querySelector(".standFrame");
    if(frame){
      node.style.left=(frame.offsetLeft+frame.offsetWidth/2)+"px";
      node.style.top=(frame.offsetTop+frame.clientTop+68)+"px";
      node.style.width=frame.clientWidth+"px";
    }
    host.append(node);
    const entry=start?"inset(0 100% 0 0)":"inset(0 0 0 100%)";
    const frames=[
      {opacity:0,clipPath:reduced?"inset(0)":entry},
      {offset:.23,opacity:1,clipPath:"inset(0)",filter:reduced?"none":"brightness(1.45)"},
      {offset:.43,opacity:1,filter:"none"},
      {offset:.8,opacity:1},
      {opacity:0,clipPath:"inset(0)"}
    ];
    animations.push(animate(node,frames,{duration,fill:"both"}).finished);
  }
  if(!a.alerted){
    a.alerted=true;
    sound("turn");
    if(a.who===0)sample("attention27");
  }
  Promise.allSettled(animations).then(()=>{
    if(input!==a || token!==a.transition || paused || settling || page!=="match")return;
    world.querySelectorAll(".turnRibbon").forEach(n=>n.remove());
    next();
  });
}
// Private response windows share a clock so nobody can infer a hidden card.
function seatClocks(duration = 0) {
  const root = el("seatTimers");
  if (!root) return;
  const a = input;
  const shared = a.fx==="wardWait" || a.ward || a.race || a.rescueTarget != null;
  const ids = shared ? g.ps.filter(p=>!p.dead).map(p=>p.id) : [a.who];
  const label = a.kind==="rps" ? "猜拳" : shared ? "等待响应"
    : a.kind==="action" ? "出牌" : a.kind==="draw" ? "摸牌"
    : a.kind==="drop" ? "弃牌" : a.kind==="respond" || a.requested ? "响应" : "选择";
  root.innerHTML = [...new Set(ids)].filter(id=>spots[id]).map(id=>{
    const [x,y]=spots[id];
    const mine=id===0 && isMine();
    return '<div class="seatTime '+(mine?'personal':'')+'" style="left:'+(x-87)+'px;top:'+(y-(spots[id]===originalSpots[0]?176:212))+'px"><i></i><span>'+
      (mine ? (shared?"请响应":"请"+label) : shared ? label : label+" · 思考中")+
      '</span><b></b></div>';
  }).join("");
  root.classList.toggle("rpsTime",a.kind==="rps"||world.classList.contains("judging"));
  root.classList.remove("urgent");
  if(duration) root.querySelectorAll("i").forEach(n=>animate(n, 
    [{transform:"scaleX(1)"},{transform:"scaleX(0)"}],{duration,fill:"forwards"}));
}
function syncPowerClocks(){
  for(const bar of document.querySelectorAll(".seatTime i,.pickClock i")){
    if (waiting) {
      bar.getAnimations().forEach(a=>a.cancel());
      bar.style.removeProperty("transform");
    }
  }
}
function runClock(bar,left,total){
  if(cfg.eco){
    bar.style.transform="scaleX("+Math.min(1,Math.max(0,left/total))+")";
    return;
  }
  if(bar.getAnimations().length)return;
  animate(bar, [{transform:"scaleX("+Math.min(1,Math.max(0,left/total))+")"},{transform:"scaleX(0)"}],{duration:Math.max(0,left*1000),fill:"both"});
}
function updateClocks(left,total){
  const root=el("seatTimers");
  if(!root)return;
  root.classList.toggle("urgent",left<=3);
  for(const row of root.children){
    runClock(row.firstElementChild,left,total);
    const time = Math.max(0,Math.ceil(left))+"s";
    if(row.lastElementChild.textContent!==time) row.lastElementChild.textContent=time;
  }
}
function resumeTask() {
  if (!input || !g || page === "finish") return;
  clearTimeout(clock);
  clearTimeout(autoT);
  const a = input;
  const pending=pendingPlays.get(a);
  if(pending && pending.stamp===seq){
    if(!pending.landed || paused)return;
    pendingPlays.delete(a);
    next();
    return;
  }
  if(a.awaitPresentation){
    if(busyVisual){waitForVisual();return}
    delete a.awaitPresentation;
    started=performance.now();
    refresh();
    if(a.kind!=="fx")storeGame();
  }
  if (a.kind === "fx") {
    if(a.fx==="turn")return turnTransition(a);
    if(a.fx==="flashResolved"){rememberPlay(a);auto(0,()=>next());return}
    if(a.formChange){
      if(busyVisual){waitForVisual();return}
      configureCue(a);rememberPlay(a);voiceEvent(a);
      dockSkill(abilityPanel(a));
      el("notice").innerHTML=summary(a);
      floating.innerHTML=heroFX(a,g);
      const span=Math.max(760,Math.round(1050/cfg.speed));
      for(const anim of floating.getAnimations({subtree:true}))anim.playbackRate=1050/span;
      auto(span,()=>{floating.replaceChildren();next()});return;
    }
    if(a.fx==="nextTarget"){
      if(busyVisual){waitForVisual();return}
      auto(0,()=>next());return;
    }
    if(a.fx==="ability" && a.hero===101 && a.skillName==="安魂曲" && !busyVisual)voiceEvent(a);
    if(a.fx==="returnSlash"){
      el("notice").innerHTML=summary(a);
      if(!a.who && a.returned)sample("confirm41");
      rememberPlay(a);
      auto(a.returned?720:310,()=>next());return;
    }
    if(a.peacePair){
      rememberPlay(a);
      const ids=[a.who,a.target];
      floating.innerHTML=ids.filter(id=>id!==0).map(id=>flight({...a,who:id},775)).join("");
      sample("confirm41");
      el("notice").innerHTML=summary(a);
      auto(765,()=>{for(const id of ids)gain62(id,1,true);next()});return;
    }
    if(a.hero===103 && a.skillName==="枪火谈判" && a.fx==="ability" && !a.text.includes("引爆"))voiceEvent(a);
    if((a.royalPick || /^(宝藏发掘|补给商店|密钥)/.test(a.title)) && a.who===0){
      configureCue(a);
      dockSkill(abilityPanel(a));
      rememberPlay(a);
      voiceEvent(a);
      next();
      return;
    }
    if(a.fx==="armorGuard"){
      if(busyVisual){waitForVisual();return}
      rememberPlay(a);
      const slot=el("seats").children[a.who]?.querySelector(".eqlist .eq:last-child");
      if(slot){
        const [x,y,w]=locationOf(slot);
        const pulse=document.createElement("div");
        pulse.className="armorGuard36";
        pulse.style.cssText="left:"+x+"px;top:"+y+"px;width:"+w+"px;height:"+w+"px";
        pulse.innerHTML="<b>减伤 "+a.reduced+"</b>";
        world.append(pulse);
        setTimeout(()=>pulse.remove(),1200);
      }
      auto(440,()=>next());return;
    }
    if(a.fx==="wardWait"){
      if(busyVisual){waitForVisual();return}
      const span=wardDelay(cfg.speed);
      seatClocks(span);
      auto(span,()=>next());return;
    }
    if(a.converting){voiceEvent(a);auto(0,()=>next());return}
    if(a.fx==="judgeWin"){voiceEvent(a);auto(0,()=>next());return}
    if(["bounty","death"].includes(a.fx)&&busyVisual){waitForVisual();return}
    if(a.fx==="coin"&&!a.purchasePlayed){a.purchasePlayed=true;purchaseSound();if(a.hero===94)say(94,"1号技能发动时")}
    if (a.resolved) {
      rememberPlay(a);
      auto(0, () => next());
      return;
    }
    if(a.fx==="draw" && a.triggerType && a.who===0)voiceEvent(a);
    if (a.ordinary && !a.transfer && a.who === 0 && g.chosenDraw) {
      a.pickedUp = true;
      g.chosenDraw = false;
    }
    if(a.fx==="draw" && a.ordinary && ["赏金","启迪助攻","悬赏令"].includes(a.why) && (!a.who || !a.faces)){
      rememberPlay(a);
      if(a.who) sound("moveCard");
      auto(a.who?60:610,()=>next());
      return;
    }
    if(a.luxStage===2){
      rememberPlay(a);
      el("skillDock39")?.replaceChildren();
      el("notice").innerHTML=a.holders.map(([id,n])=>avatar(id)+" 护盾 −"+n).join("　");
      for(const [id] of a.holders){
        const frame=el("seats").children[id]?.querySelector(".standFrame");
        if(frame)animate(frame,[{filter:"drop-shadow(0 0 16px #ffd84a) brightness(1.4)"},{filter:"none"}],{duration:430});
      }
      auto(Math.max(410,650/cfg.speed),()=>next());return;
    }
    if (a.fx === "draw" && a.why === "护卫" && !a.ordinary) {
      rememberPlay(a);
      auto(0, () => next());
      return;
    }
    if (a.who === 0 && ["deal", "refill"].includes(a.fx)) {
      rememberPlay(a);
      if(a.fx!=="deal")sound("draw");
      if (a.fx === "deal") el("notice").innerHTML = summary(a);
      auto(0, () => next());
      return;
    }
    const timing=drawTiming(a,cfg.speed);
    if(a.fx==="draw" && a.why==="形态切换" && a.who===0){
      rememberPlay(a);
      auto(Math.max(720,Math.round(960/cfg.speed)),()=>next());return;
    }
    if(a.who===0 && (timing || (a.fx==="draw" && a.why==="摸牌" && !g.attr))){
      rememberPlay(a);
      if(a.ordinary && a.hero===91 && a.why==="摸牌"){
        configureCue(a);voiceEvent(a);dockSkill(abilityPanel(a));
      }
      auto(timing?.span??0,()=>next());return;
    }
    if (a.fx==="draw" && a.who===0 && (a.purchase || a.recast || (a.pickedUp && a.why==="摸牌"))) {
      rememberPlay(a);
      next();
      return;
    }
    if (a.purchase || a.recast) {
      if(a.fx==="draw")rememberPlay(a);
      auto(0, () => next());
      return;
    }
    if (page === "match") {
      if (busyVisual && a.fx!=="coin") { waitForVisual(); return; }
      effect(a);
    } else auto(40, () => next());
    return;
  }
  let human = a.who === 0 && !me.dead;
  if (page === "draft") {
    if (human && ["rune", "spell"].includes(a.kind) && loadout.locked) {
      auto(10, () => next(loadout[a.kind] ?? a.auto));
      return;
    }
    if (a.kind === "hero" || human) draft(a);
    else {
      auto(24, () => next(a.def));
      return;
    }
  }
  if (!human) {
    if(responseDue || (a.kind==="rps" && (a.opponent===0 || a.secondRoll))){
      auto(0,()=>next(a.def));
      return;
    }
    if(page==="match" && a.kind==="draw" && a.title?.startsWith("法力药水")){
      auto(0,()=>next(a.def));return;
    }
    const botDelay = a.kind==="hero" ? Math.max(1400,thinkTime(a,cfg.speed)) : thinkTime(a,cfg.speed);
    if (page === "match") {
      seatClocks(botDelay);
      el("targetLine").innerHTML = "";
    }
    auto(botDelay, () => next(a.def));
    return;
  }
  waiting = true;
  if (page === "match") seatClocks();
  if (page === "match" && a.kind !== "action") {
    el("notice").textContent = "";
    if (directMode()) {
      directPanel();
    } else if(a.peace || a.react62){
      el("notice").innerHTML=esc(a.title)+"　"+btn("ans:"+a.auto,"放弃","tiny");
    } else if (a.kind==="respond" && a.title?.startsWith("先驱")){
      el("notice").innerHTML='<span>先驱 · 选择一张神秘牌重判</span>'+btn("ans:"+a.auto,"放弃","tiny");
    } else if (a.ward) {promptBox(a);
    } else if (answering()) {
      el("notice").innerHTML =
        (replyHint(a)||rich(a.title)) +
        "　" +
        btn("ans:" + a.auto, "放弃", "tiny");
    } else promptBox(a);
  }
  if(page==="match"&&!a.alerted&&(["respond","rps","choose"].includes(a.kind))){a.alerted=true;sample("attention27")}
  // Only cancellation resumes the previous decision. A new prompt owns its full budget.
  limit =
    a.kind === "action"
      ? (resumeLimit ?? 20)
      : page === "draft" && a.kind === "rune"
        ? 30
        : page==="match"?responseTime(a,g.active):a.time;
  resumeLimit = null;
  let ticking27=false;
  const tick = () => {
    if (paused || a!==input || el("prompt")?.querySelector(".landing")) return;
    let left = limit - (performance.now() - started) / 1000;
    const timerRoot = el("timer");
    if (timerRoot && !el("prompt")?.querySelector(".pickStage")) {
      if (!timerRoot.firstElementChild)
        timerRoot.innerHTML = '<div class="timebar"><div></div><b>'+I("clock")+'<span></span></b></div>';
      const bar = timerRoot.firstElementChild;
      bar.classList.toggle("urgent",left<3);
      bar.firstElementChild.style.width = Math.min(100, Math.max(0, left/(a.kind==="action"?20:limit)*100))+"%";
      const label = bar.querySelector("b span");
      const seconds = String(Math.max(0, Math.ceil(left)));
      if (label.textContent !== seconds) label.textContent = seconds;
    }
    const pickClock=el("prompt")?.querySelector(".pickClock");
    if(pickClock){
      const bar=pickClock.firstElementChild;
      runClock(bar,left,limit);
      pickClock.classList.toggle("lastTicks",left<=3);
      const seconds = Math.max(0,Math.ceil(left))+"s";
      if (pickClock.lastElementChild.textContent !== seconds) pickClock.lastElementChild.textContent=seconds;
    }
    if(page==="match") updateClocks(left,a.kind==="action"?20:limit);
    if(!ticking27&&left<=5&&left>0){
      ticking27=true;
      tickLast(left);
    }
    if (left <= 0 && backtrack) {
      rewind(true);
      return;
    }
    if (left <= 0 || (a.race && performance.now() - started > a.race)) {
      if (a.race && left > 0) notify("其他英雄抢先获得了传送回合");
      if (page === "draft" && human && ["rune", "spell"].includes(a.kind)) {
        loadout.locked = true;
        next(loadout[a.kind] ?? a.auto);
      } else next(a.auto);
    }
  };
  const runTick = () => {
    if (a !== input || paused || !waiting) return;
    tick();
    if (a !== input || paused || !waiting) return;
    const remaining = Math.min(limit*1000, a.race || Infinity) - (performance.now()-started);
    clock = setTimeout(runTick,Math.max(12, Math.min(cfg.eco?250:100,remaining)));
  };
  runTick();
}
let trail = [];

function observedToll(a){
  return a.toll63 && a.who!==0 && a.target!==0;
}
function summary(a,tableOnly=false) {
  if(a.armorBreakBy!=null)return avatar(a.armorBreakBy)+" 钢铁弩炮 · 击碎 "+avatar(a.who)+"【"+esc(M[a.cards[0].id].n)+"】";
  if(a.why && a.target!=null && a.why!=="清除火药桶" && (a.hand || a.requested) && ["counter","block","pass"].includes(a.fx))
    return avatar(a.who)+" 响应 "+responseOrigin(a)+(a.fx==="pass"?" 未打出 ":" 打出 ")+(a.as?rich(a.as)+" 作 ":a.virtual?"虚拟 ":"")+rich(a.hand||a.requested);
  if(a.tollFull || a.toll63){
    const giver=a.tollFull?a.target:a.who, receiver=a.tollFull?a.who:a.target;
    const face=a.offered||a.faces[0];
    if(tableOnly===true && observedToll(a)){
      const received=a.faces[0];
      const from=name(g.ps[giver]),to=name(g.ps[receiver]);
      const compact=from.length+to.length+face.length>7 || face!==received;
      return '<strong class="tollNotice'+(compact?' compactToll':'')+'">讨金少女</strong>'+
        avatar(giver)+esc(from)+(compact?'':' 交出')+'【'+esc(face)+'】 → '+avatar(receiver)+esc(to)+
        (face===received?'':' 获得【'+esc(received)+'】');
    }
    const choice=avatar(giver)+" 选择交出 "+rich(face)+" → "+avatar(receiver);
    return choice+(a.tollFull?" · "+esc(a.limit)+"已满，未转移":
      face!==a.faces[0]?" 获得 "+rich(a.faces[0]):"");
  }
  if(a.fx==="draw" && a.ordinary && !a.transfer && a.fixedFace){
    return avatar(a.who)+" "+esc(a.why)+" · 摸 "+a.qty+" 张"+rich(a.fixedFace);
  }
  if(a.peacePair)return avatar(a.who)+" 与 "+avatar(a.target)+" 各摸 1 张神秘牌";
  if(a.fx==="bounty" && a.rewards)return bountyText63(a);
  if(a.fx==="returnSlash")return avatar(a.who)+esc(name(g.ps[a.who]))+(a.returned?" 摸回了【杀】":a.virtual?" 的虚拟杀被取消":" 的杀未回手");
  if(a.fracture)return damageText(a)+" · "+rich(M[122].n)+" 破碎血槽 ×"+a.fracture;
  if(a.shop)return avatar(a.who)+" 通过 "+rich("补给商店")+" 获得 1 张神秘牌";
  if(a.treasure)return avatar(a.who)+" 通过 "+rich("宝藏发掘")+" 获得 1 张神秘牌";
  if(a.counterWard!=null)return avatar(a.who)+rich(M[48].n)+" 反制 "+avatar(a.counterWard)+rich(M[48].n);
  if(a.wardAlly)return avatar(a.who)+" 打出 "+rich(M[48].n)+" 保护 "+avatar(a.target);
  if (a.fx==="refill" && a.text.includes("重铸")) return avatar(a.who)+" 重铸补摸 1 张神秘牌";
  if(a.hireTargets)return avatar(a.who)+rich("强征")+" → "+avatar(a.target)+" → "+a.hireTargets.map(avatar).join("");

  if(a.spellId===2){
    if(a.flashMode==="counter" || a.fx==="block" && a.target!=null)
      return avatar(a.who)+" 反制 "+avatar(a.target)+" 的 "+rich("闪现")+(a.original?" · 继续结算 "+rich(a.original):"");
    if(a.fx==="ability")return avatar(a.who)+" 主动 "+rich("闪现")+" · 下次无视距离";
    return avatar(a.who)+" 使用 "+rich("闪现")+(a.original?" 应对 "+rich(a.original):" 防守");
  }
  if(a.spellId!=null)return avatar(a.who)+" 发动"+spells[a.spellId]+" "+rich(spells[a.spellId])+(a.target!=null&&a.target!==a.who?" → "+avatar(a.target):"")+(a.detail?" "+esc(a.detail):"");
  if (a.fx === "draw" && ["巨神之力", "凝汇"].includes(a.why))
    return (
      avatar(a.who) +
      " " +
      a.why +
      " · 补 " +
      a.qty +
      " 张" +
      (a.ordinary ? "手牌" : "神秘牌") +
      "，共 " +
      (a.ordinary ? g.ps[a.who].hand : g.ps[a.who].m).length +
      " 张"
    );
  if(a.overlay && a.card)return avatar(a.who)+" "+rich(M[a.card.id].n)+" 作 "+rich(a.overlay)+" → "+(a.answerTo?rich(M[a.answerTo].n):(a.recipients||[a.target]).map(avatar).join(""));
  if (a.answerTo)
    return (
      avatar(a.who) +
      " 打出 " +
      rich(a.as || a.hand || M[a.card.id].n) +
      " → " +
      rich(M[a.answerTo].n)
    );
  if (a.inspection)
    return (
      avatar(a.target) +
      " 搜查 " +
      avatar(a.who) +
      " " +
      rich(M[a.inspection.id].n) +
      (a.success ? " 猜中并获得" : " 猜错归还")
    );
  if (a.cardOwner != null)
    return (
      avatar(a.cardOwner) + " " + rich(M[a.card.id].n) + " · " + esc(a.text)
    );
  if(a.shieldBreak)return avatar(a.who)+"【钢铁弩炮】摧毁 "+avatar(a.target)+" 的 "+a.num+" 点护盾";
  if(a.fx==="absorb")return avatar(a.target)+" 护盾抵挡 "+a.num+" 点伤害";
  if (a.fx === "hit") return damageText(a);
  if (a.fx === "draw" && a.why === "护卫")
    return avatar(a.who)+" 护卫 · 摸 "+a.qty+" 张"+(a.ordinary?"手牌":"神秘牌");
  if (a.fx === "soul")
    return (
      avatar(a.who) +
      " 安魂曲 → " +
      avatar(a.target) +
      " 剩余 " +
      a.remaining +
      " 层"
    );
  if (a.fx === "ability" && a.who != null) {
    const who = name(g.ps[a.who]),
      text = String(a.text || "")
        .replace(who, "")
        .trim();
    return (
      avatar(a.who) +
      " " +
      brief(text) +
      (a.target != null &&
      a.target !== a.who &&
      !text.includes(name(g.ps[a.target]))
        ? " → " + avatar(a.target)
        : "")
    );
  }
  if (a.fx === "endTurn") return avatar(a.who) + " 回合结束";
  if (a.fx === "deal")
    return (
      avatar(a.who) +
      " 购买了 " +
      a.qty +
      ' 张 <img class="deckThumb" src="art/60.webp" alt="神秘牌">'
    );
  if (a.fx === "trap")
    return (
      avatar(a.target) +
      " " +
      brief(a.reason) +
      "摸到 " +
      avatar(a.who) +
      " 的蘑菇"
    );
  const what = a.card
    ? M[a.card.id].n
    : a.hand ||
      (a.fx === "slash" ? "杀" : a.fx === "recast" ? "重铸 ×" + a.qty : "");
  if (a.fx === "drop")
    return (
      avatar(a.who) +
      " 弃置 " +
      a.cards.map((c) => rich(typeof c === "string" ? c : M[c.id].n)).join("")
    );
  if (a.fx === "counter" && a.why === "清除火药桶")
    return avatar(a.who) + rich("使用杀清除火药桶");
  if (a.fx === "recast")
    return (
      avatar(a.who) + " 重铸 " + a.cards.map((c) => rich(M[c.id].n)).join("")
    );
  if (a.transfer)
    return (
      avatar(a.who) +
      rich((a.faces || a.loot.map((c) => M[c.id].n)).join("")) +
      " → " +
      avatar(a.target)
    );
  if (!what) return rich(a.text);
  const targets = [...new Set(a.recipients || [a.target])].filter(
    (i) => i != null && i !== a.who,
  );
  const to = targets.length
    ? " → " + targets.map(avatar).join("")
    : a.card?.id === 26
      ? " → 全场"
      : "";
  return avatar(a.who) + rich(what) + to;
}
let pinned = null,
  replies = [],
  recent = [],
  selection = [],
  accept = null;
function textTip(title, html) {
  return (
    '<div class="infobox">' +
    (title ? "<strong>" + esc(title) + "</strong>" : "") +
    html +
    "</div>"
  );
}
function cardHint(a) {
  return (
    (a.text || "") +
    (a.detail
      ? " · " + a.detail
      : a.spellId != null
        ? " · " + spellText[a.spellId]
        : "") +
    (a.hand && a.why && a.target!=null && ["block","counter"].includes(a.fx)? " · 响应"+name(g.ps[a.target])+"的【"+a.why.replace("抵挡杀","杀")+"】":a.hand === "闪"
      ? " · 响应杀，抵挡一次攻击。"
      : a.hand === "杀" || a.fx === "slash"
        ? " · 主动攻击目标，也可打出响应武斗等效果。"
        : "")
  );
}
function face26(c){
  if(!c.card)return handHTML(c.hand||"杀");
  return smallCard(c.card)+(c.overlay?'<span class="over26">'+c.overlay+'</span>':"");
}
function fadeReply(node){
  const [x,y,w]=locationOf(node),h=node.getBoundingClientRect()[rotated?"width":"height"]/zoom;
  node.getAnimations().forEach(a=>a.cancel());
  node.classList.add("leaving41");
  node.classList.remove("responseCard");
  world.append(node);
  node.style.cssText="position:absolute;pointer-events:none;animation:none;transition:none;z-index:8;left:"+x+"px;top:"+y+"px;width:"+w/.68+"px;height:"+h/.68+"px;margin:0;translate:-50% -50%";
  animate(node, [{transform:"scale(.68)",opacity:1},{transform:"translate(-32px,-16px) scale(.51)",opacity:0}],{duration:380,easing:"ease-out",fill:"both"}).onfinish=()=>node.remove();
}
function ignite41(a){
  const [x,y]=a.blastOrigin||spots[a.target];
  const burst=document.createElement("div");
  burst.className="burst41";
  burst.style.cssText="left:"+x+"px;top:"+y+"px";
  burst.innerHTML='<b>火药桶</b><i></i>';
  world.append(burst);
  for(let i=0;i<(cfg.eco?8:22);i++){
    const spark=document.createElement("em"),angle=i*2.4,r=42+i%6*13;
    burst.append(spark);
    animate(spark, [{opacity:1,transform:"scale(1)"},{opacity:0,transform:"translate("+Math.cos(angle)*r+"px,"+(Math.sin(angle)*r+20)+"px) rotate("+i*71+"deg) scale(.3)"}],{duration:480+i*13,easing:"ease-out",fill:"both"});
  }
  setTimeout(()=>burst.remove(),850);
}
function flyXin53(node,a,end,duration){
  const [x,y,w,angle]=a.xinStart;
  const start="translate("+(x-800)+"px,"+(y-450)+"px) rotate("+angle+"deg) scale("+w/node.offsetWidth+")";
  node.style.setProperty("animation","none","important");
  animate(node, [{transform:start},{transform:end}],{duration,easing:"cubic-bezier(.22,.62,.24,1)"});
  animate(node.querySelector(".mini"), [{filter:"brightness(1)"},{filter:"brightness(.47)"}],{duration:duration*.45});
  animate(node.querySelector(".over26"), [{opacity:0},{opacity:1}],{duration:duration*.45,fill:"backwards"});
  sound("moveCard");
}
function updateGround() {
  const b = el("ground"),
    a = recent[0];
  if (!b) return;
  if(b.last!==a)b.querySelectorAll(".responseCard").forEach(fadeReply);
  if(b.last!==a)b.latest=null;
  if(!a){b.replaceChildren();b.last=null;return;}
  if (b.last === a) {
    renderReplies(b);
    return;
  }
  const returning=b.last?.barrel && !a.barrel && recent.includes(a) && b.last.previous===a;
  const previous=returning ? [...b.querySelectorAll(".played:not(.responseCard)")].slice(1).map(n=>getComputedStyle(n).transform) : [];
  b.last = a;
  const owner = a.cardOwner ?? a.who;
  const [x, y] = cardPoint(
    owner,
    a.card || a.as || a.fromSecret ? "secret" : "hand",
  );
  b.style.setProperty("--travel", cfg.speed === 1 ? "912ms" : cfg.speed===2.5?"365ms":"675ms");
  const source = el("seats")?.children[owner];
  if(!returning)animate(source, 
    [
      { filter: "brightness(1)" },
      { filter: "brightness(1.8) drop-shadow(0 0 16px #ffce62)", offset: 0.2 },
      { filter: "brightness(1)" },
    ],
    { duration: 920 },
  );
  const start=(owner===0||a.fromRanduin)&&!returning&&!a.xinStart?a.playSource:null;
  b.style.setProperty("--gx",(start?.x??x)-800+"px");
  b.style.setProperty("--gy",(start?.y??y)-450+"px");
  b.innerHTML =
    recent
      .map(
        (c, i) =>
          '<div class="played ago' +
          i +
          '" ' +
          (c.card ? tagCard(c.card) : 'data-hint="' + esc(cardHint(c)) + '"') +
          ">" +
          face26(c) +
          (c.barrel?'<strong class="barrelLabel">火药桶</strong>':"")+
          '<div class="playedOwner">' +
          avatar(c.cardOwner ?? c.who) +
          "</div>" +
          "</div>",
      )
      .join("") +
    "";
  if(start){
    const played=b.querySelector(".ago0");
    played.style.setProperty("--launchScale",start.width/played.offsetWidth);
    played.style.setProperty("--launchAngle",start.angle+"deg");
    played.style.setProperty("--liftScale",Math.max(.82,start.width/played.offsetWidth));
    played.style.setProperty("--launchLight",1);
  }
  if(a.xinStart&&!returning)flyXin53(b.querySelector(".ago0"),a,"none",cfg.speed===1?780:560);
  if(returning){
    [...b.querySelectorAll(".played")].forEach((node,i)=>{
      node.style.setProperty("animation","none","important");
      const end=getComputedStyle(node);
      animate(node, [
        {transform:previous[i]||"translateX(330px) scale(.55)",opacity:previous[i]?1:0,filter:"brightness(.68)"},
        {transform:end.transform,opacity:1,filter:end.filter}
      ],{duration:460,easing:"cubic-bezier(.2,.7,.24,1)"});
    });
  }
  renderReplies(b);
}
function renderReplies(b) {
  if(!replies.length){
    b.latest=null;
    b.querySelectorAll(".responseCard").forEach(fadeReply);
    return;
  }
  if (b.latest === replies[0]) return;
  b.latest = replies[0];
  const old = [...b.querySelectorAll(".responseCard")];
  for (const node of old) if (!replies.includes(node.play)) fadeReply(node);
  replies.forEach((c, i) => {
    let node = old.find((n) => n.play === c);
    const end = "translateX(" + (-163 - i * 128) + "px) scale(.68)";
    if (!node) {
      node = document.createElement("div");
      node.className = "played responseCard";
      node.play = c;
      node.innerHTML =
        face26(c) +
        '<div class="playedOwner">' +
        avatar(c.cardOwner ?? c.who) +
        "</div>";
      if (!c.card) node.dataset.hint = cardHint(c);
      b.append(node);
      const [x, y] = cardPoint(
        c.cardOwner ?? c.who,
        c.card || c.as ? "secret" : "hand",
      );
      if(c.xinStart){
        node.style.transform=end;
        flyXin53(node,c,end,cfg.speed===1?760:490);
        return;
      }
      sound("moveCard");
      animate(node, 
        [
          {
            transform:
              c.playSource ? "translate("+(c.playSource.x-800)+"px,"+(c.playSource.y-450)+"px) rotate("+c.playSource.angle+"deg) scale("+c.playSource.width/node.offsetWidth+")" :
              "translate(" + (x - 800) + "px," + (y - 450) + "px) scale(.32)",
            filter: "brightness(1.7)",
          },
          { transform: end, filter: "brightness(1)" },
        ],
        {
          duration: cfg.speed === 1 ? 760 : 490,
          easing: "cubic-bezier(.25,.05,.18,1)",
        },
      );
    }
    node.style.transform = end;
  });
}
function directMode() {
  if (!waiting || !isMine() || page !== "match") return "";
  if (
    input.kind === "drop" ||
    (input.kind === "pay" && /^(买活|弃置|故技重施|讨金少女)/.test(input.title))
  )
    return "pick";
  if (input.kind === "respond" && input.title.startsWith("救援 ·"))
    return "save";
  if (input.title === "弃置哪种牌？") return "discardType";
  return "";
}
function directPanel() {
  const mode = directMode(),
    a = input,
    save = mode === "save",
    type = mode === "discardType",
    max = save ? a.rescueCost : type ? 1 : a.max;
  const gold = a.opts.findIndex((o) => o.val === 2),
    potion = a.opts.findIndex((o) => o.card?.id===21);
  let title = save
    ? (a.songRescue ? "安魂曲  " : "") +
      "救援 " +
      name(g.ps[a.rescueTarget]) +
      "  " +
      [gold >= 0 ? "选"+max+"张手牌" : "", potion >= 0 ? "腐败药水" : ""]
        .filter(Boolean)
        .join("或")
    : type
      ? "点选要弃置的牌"
      : a.title;
  const valid = save
    ? (gold >= 0 && picked.length === max) || (potion >= 0 && picked[0] < 0)
    : picked.length === max;
  el("notice").innerHTML =
    brief(title) +
    "　" +
    btn(
      "directOK",
      save && (gold < 0 || picked[0] < 0)
        ? "使用腐败药水"
        : (save ? "买活" : type || a.kind === "drop" ? "弃置" : "确认") +
            " " +
            picked.length +
            "/" +
            max,
      "gold tiny",
    ) +
    (save ? btn("ans:" + a.auto, "放弃", "tiny") : "");
  el("notice").querySelector('[data-do="directOK"]').disabled = !valid;
  for (const field of ["steel", "secret"]) {
    const magic = field === "secret";
    document.querySelectorAll("." + field + " .leaf").forEach((leaf, i) => {
      const c = magic ? me.m[i] : me.hand[i];
      let k = save
        ? magic
          ? potion >= 0 && a.opts.some(o=>o.card===c)
            ? -1-i
            : null
          : gold >= 0
            ? i
            : null
        : type
          ? magic
            ? me.m.filter((v) => v.id !== 97).indexOf(c)
            : i
          : magic
            ? a.opts.findIndex((o) => o.card === c)
            : a.opts[0]?.hand
              ? i
              : null;
      if (c == null || k == null || (!save && k < 0)) return;
      const code = type && magic ? 100 + k : k;
      leaf.dataset.direct = code;
      leaf.classList.toggle("eligible",!a.title.startsWith("故技重施")||!picked.length||picked.includes(code));
      leaf.classList.toggle("chosenLeaf", picked.includes(code));
    });
  }
}
function directTap(k) {
  const mode = directMode(),
    max = mode === "save" ? input.rescueCost : mode === "discardType" ? 1 : input.max;
  if (picked.includes(k)) picked = picked.filter((i) => i !== k);
  else if (k < 0 || picked[0] < 0 || max === 1) picked = [k];
  else if (picked.length < max) picked.push(k);
  else return notify("已选满，点击已选牌可撤选");

  directPanel();
}
function submitDirect() {
  const mode = directMode(),
    list = [...picked];
  if (mode === "save") {
    const use = list[0] < 0;
    next(input.opts.findIndex(o=>use ? o.card===me.m[-1-list[0]] : o.val===2));
    if (!use && input.kind === "pay") next(list);
  } else if (mode === "discardType") {
    next(list[0] >= 100 ? 1 : 0);
    if (input.kind === "drop") next([list[0] % 100]);
  } else if (mode === "pick") next(list);
}
let payment = null;
function showPayment() {
  const costs = input.opts.filter((o) => o.action === "buy").map((o) => o.n),
    min = Math.min(...costs);
  const indices = payment.slice(),
    n = indices.length,
    ix = opt((o) => o.action === "buy" && o.n === n);
  el("palms").classList.add("paying");
  el("hud").classList.toggle("goldDeck",n>0);
  document
    .querySelectorAll(".steel .leaf")
    .forEach((b, i) => b.classList.toggle("chosenLeaf", indices.includes(i)));
  const attack =
    n === 1
      ? opt((o) => o.action === "slash" && o.hand === me.hand[indices[0]])
      : -1;
  armed =
    attack >= 0 ? { op: input.opts[attack], i: attack, pos: indices[0] } : null;
  document.querySelectorAll(".seat").forEach((node) => {
    node.querySelector(".estimatedHit")?.remove();
    node.classList.remove("pickedTarget");
    node.classList.toggle(
      "valid",
      !!armed?.op.targets?.some((t) => t.target === +node.dataset.seat),
    );
  });
  offerDecision(n ? "已选 " + n + " 张" : "点选手牌支付", [
    ...(attack >= 0 && rune(me, 3)
      ? [["杀", () => activate(attack, indices[0])]]
      : []),
    [
      ix < 0 ? "再选 " + (min - n) + " 张可购买" : "购买神秘牌 ×" + n,
      ix < 0
        ? null
        : () => {
            next(ix);
            if (input.kind === "pay" && input.title.startsWith("购买 "))
              next(indices);
          },
      n,
    ],
  ]);
}
function clearDecision() {
  takeoverPick=-1;
  el("palms")?.classList.remove("takeoverPick");
  choosingBarrel=false;
  el("palms")?.querySelectorAll(".barrelReady").forEach(n=>n.classList.remove("barrelReady"));
  el("hud")?.classList.remove("goldDeck");
  payment = null;
  el("palms")?.classList.remove("paying");
  selection = [];
  accept = null;
  if (el("decision")) el("decision").innerHTML = "";
  document
    .querySelectorAll(".chosenLeaf")
    .forEach((n) => n.classList.remove("chosenLeaf"));
}
function lootChoice63(label,qty){
  const pick=label==="摸两张神秘牌"||label==="摸两张手牌";
  if(!pick && !(qty>0))return label;
  const n=pick?2:qty, type=label==="摸两张手牌"?"steel":"secret";
  const mode=n>4?"stack":"fan"+n;
  const backs=Array.from({length:n>4?1:n},(_,i)=>
    `<i class="pickBack ${type}" style="--index:${i}"></i>`).join("");
  return `<span class="loot63"><i class="${mode}" aria-hidden="true">${backs}</i>${label}</span>`;
}
function offerDecision(title, actions) {
  let owner = input;
  accept = (i) => {
    if (input !== owner || paused || !waiting) return;
    let fn = actions[i]?.[1];
    if (fn) {
      clearDecision();
      fn();
    }
  };
  el("decision").innerHTML =
    (title ? "<strong>"+(title.includes('<span class="miniRef') ? title : brief(title))+"</strong>" : "") +
    actions
      .map(([label, fn, qty], i) =>
        fn
          ? btn("commit:" + i, lootChoice63(label,qty), "gold")
          : '<button disabled class="btn">' + lootChoice63(label,qty) + "</button>",
      )
      .join("") +
    btn(
      "dismiss",
      title.includes("miniRef magic") || spells.includes(title) ? "×" : "取消",
    );
}
let takeoverPick=-1;
let choosingBarrel=false, queuedSkillCard=null;
function barrelAction(){
  return me.hero===103 ? opt(o=>o.action==="skill" && o.skill===0) : -1;
}
function beginBarrel(card=null){
  const i=barrelAction();
  if(i<0 || !waiting)return;
  unarm();
  if(!card){
    choosingBarrel=true;
    el("palms").querySelectorAll(".secret .held").forEach((node,k)=>{
      if(me.m[k]?.id!==97)node.classList.add("barrelReady");
    });
    offerDecision("火药桶 · 选择神秘牌",[]);
    return;
  }
  const index=me.m.indexOf(card);
  if(index<0 || card.id===97)return;
  armed={i,op:input.opts[i],barrelCard:card};
  selection=[index];
  refresh(true);
  el("palms").querySelectorAll(".secret .leaf")[index]?.classList.add("chosenLeaf");
  offerDecision("火药桶 · 选择目标",[]);
}
// Build the toolbar exclusively from the actions legal for the selected cards.
// Target selection is a preview. Only a confirmed action enters the journal.
function chooseSecret(k) {
  if (!waiting || !isMine() || input.kind!=="action" || paused) return;
  const card=me.m[k];
  if(!card || card.id===97)return;
  if(takeoverPick>=0 || armed?.payment652){
    if(M[card.id].type!=="消耗品")return notify("请选择消耗品");
    const i=takeoverPick>=0?takeoverPick:armed.i;
    unarm(false);
    armed={op:input.opts[i],i,payment652:card};
    selection=[k];refresh(true);
    el("palms").querySelectorAll(".secret .leaf")[k]?.classList.add("chosenLeaf");
    return;
  }
  if(choosingBarrel || (armed?.barrelCard && !armed.resetOptions)) {
    if(armed?.barrelCard===card)unarm();
    else beginBarrel(card);
    return;
  }
  const multi=me.hero===110 && opt(o=>o.action==="recast")>=0;
  const list=selection.includes(k)
    ? selection.filter(i=>i!==k)
    : multi ? [...selection,k] : [k];
  if(!list.length)return unarm();
  secretOptions(list);
}
function secretOptions(list, preferred=null){
  const cards=list.map(i=>me.m[i]), c=cards[0], single=list.length===1;
  const cast=single?opt(o=>o.action==="cast" && o.c===c):-1;
  const strike=single?opt(o=>o.action==="asKill" && o.c===c):-1;
  const barrel=single?barrelAction():-1;
  const orange=single && me.hero===103 && M[c.id].type==="奇策"
    ? opt(o=>o.action==="skill" && o.skill===1) : -1;
  const recast=cards.every(x=>canRecast(g,me,x))?opt(o=>o.action==="recast"):-1;
  const aimed=preferred ?? (input.opts[cast]?.targets ? cast : strike>=0 ? strike : barrel);
  const op=input.opts[aimed];
  unarm(false);
  if(op?.targets) armed={i:aimed,op,barrelCard:aimed===barrel?c:null};
  selection=list;
  refresh(true);
  el("notice").replaceChildren();
  document.querySelectorAll(".secret .leaf").forEach((leaf,i)=>leaf.classList.toggle("chosenLeaf",list.includes(i)));
  const actions=[];
  let title=single?"":"已选 "+cards.length+" 张";
  const switchTo=(label,i)=>actions.push([label,()=>secretOptions(list,i)]);
  if(armed){
    if(aimed===barrel)title="火药桶 · 选择目标";
    else if(aimed===strike)title=op.multi?"作杀 · 最多 2 人":"作杀 · 选择目标";
    else if(c.id===72)title="选择持刀者";
    else if(c.id===32)title=(me.hero===130?"免疫自伤":"受到 1 点伤害")+" · 选择目标";
    else title=c.id===142?("选择一名目标 · 悬赏 3"):op.multi?"选择一名或多名目标":"选择目标";
  }
  if(cast>=0){
    if(input.opts[cast].targets){
      if(aimed!==cast)switchTo(M[c.id].n,cast);
      else if(c.id===32)actions.push(["永久强化",()=>{
        selection=list;
        el("palms").querySelectorAll(".secret .leaf")[list[0]]?.classList.add("chosenLeaf");
        seatClick(0);
      }]);
    }else if(c.id===68){
      actions.push(["伤害 +1",()=>next({index:cast,mode:"攻"})],
                   ["距离 +1",()=>next({index:cast,mode:"距"})]);
    }else if(c.id===30){
      actions.push(["摸两张神秘牌",()=>next({index:cast,mode:"secret"})],
                   ["摸两张手牌",()=>next({index:cast,mode:"hand"})]);
    }else{
      const label=M[c.id].atk || M[c.id].type==="防具" ? "装备" :
        ({6:"强化下一杀",18:"回复生命",21:"下次杀 +1",26:"发掘宝藏",28:"选取神秘牌",45:"补充法力"})[c.id] || "确认";
      actions.push([label,()=>next(cast)]);
    }
  }
  if(strike>=0 && aimed!==strike)switchTo("作杀",strike);
  if(barrel>=0 && aimed!==barrel)switchTo("火药桶",barrel);
  if(orange>=0)actions.push(["橘子疗法",()=>{queuedSkillCard=c;next(orange)}]);
  if(recast>=0)actions.push([single?"重铸":"重铸 ×"+cards.length,()=>{
    next(recast);
    if(input?.title?.startsWith("重铸 ·"))
      next(cards.map(x=>input.opts.findIndex(o=>o.card===x)));
  }]);
  if(!actions.length && !armed){
    title=c.id===48?"受到奇策影响时可打出"
      : me.spent>=useLimit(me)&&c.id!==45?"本回合神秘牌次数已用完"
      : c.id===68?"请先装备武器"
      : c.id===18&&me.burn!=null?"禁疗期间无法回复生命"
      : "当前没有合法目标或不满足使用条件";
  }
  if(armed)armed.resetOptions=()=>secretOptions(list,aimed);
  offerDecision(title,actions);
}
let trailQueue = [],
  trailClock = null;
function logRow(a) {
  const row = document.createElement("button");
  row.dataset.do = "log";
  if (a.inspection)
    row.dataset.card = a.inspection.id + "_" + a.inspection.color;
  else if (a.card)
    row.dataset.card = [
      a.card.id,
      a.card.color,
      +!!a.card.faded,
      a.card.forge || "",
    ].join("_");
  else row.dataset.hint = cardHint(a);
  const source = a.source;
  if(source.barrelNo || source.barrel || source.fx==="ability" || source.spellId!=null || source.fx==="mark")
    row.dataset.tone="skill";
  else if(source.fx==="slash" || source.why==="清除火药桶")
    row.dataset.tone="slash";
  else if(source.fx==="card" || source.overlay || source.as || source.fromSecret)
    row.dataset.tone="secret";
  else if(source.skillName)row.dataset.tone="skill";
  let text = a.caption;
  if(source.fx==="heal"){
    const recipient=source.target??source.who;
    const origin=source.angel ? rich(M[25].n)+" " : source.skillName ? esc(source.skillName)+" " : "";
    text=(source.who!==recipient ? avatar(source.who)+" → " : "") + avatar(recipient)+" "+origin+
      (source.num>0 ? "回复 "+source.num+" 点生命" : "生命已满");
  }else if(source.shieldGain){
    const recipient=source.shieldTo??source.target??source.who;
    const cause=source.gear ? rich(M[source.gear].n) : esc(source.skillName||source.text);
    text=avatar(source.who)+" "+cause+(recipient!==source.who?" → "+avatar(recipient):"")+
      (source.restored?" 回复 ":" 获得 ")+source.shieldGain+" 点护盾";
  }else if(source.fx==="revive"){
    text+=" · 回复 "+source.num+" 点生命";
  }else if(source.barrel){
    text=avatar(source.who)+" 将 "+rich(M[source.card.id].n)+" 作为火药桶 → "+avatar(source.target);
  }else if (turnLabel(source)) text = avatar(source.who) + " " + turnLabel(source);
  else if (
    source.fx === "card" &&
    source.card &&
    !source.answerTo && !source.wardAlly &&
    source.cardOwner == null
  )
    text =
      avatar(source.who) +
      " 使用 " +
      rich(M[source.card.id].n) +
      " " +
      esc(M[source.card.id].n) +
      (source.recipients?.length
        ? " → " + source.recipients.map(avatar).join("")
        : "");
  else if (source.fx === "ability" && source.skillName && source.spellId==null)
    text =
      avatar(source.who) +
      " 发动 " +
      esc(source.skillName) + (source.guardText ? " · "+esc(source.guardText) : "") +
      (source.recipients?.length
        ? " → " + source.recipients.map(avatar).join("")
        : "");
  else if (source.hand && source.why && !source.answerTo && !["block","counter"].includes(source.fx))
    text += " · " + esc(source.why);
  const e=source;
  const who=e.who==null?"":avatar(e.who);
  const to=e.target==null?"":avatar(e.target);
  const hue=c=>c==="混"?"金":c;
  if(e.fx==="turn" && e.turnNo)text=who+" 第 "+e.roundNo+" 轮 · "+(e.extraTurn?"额外":"常规")+"回合 "+e.turnNo;
  if(e.fx==="draw" && !e.transfer && !e.peacePair){
    const cause=e.purchase?"购买":e.recast?"重铸":e.why==="阶段神秘牌"?"摸牌阶段":e.why;
    const total=e.ordinary?e.total:e.secretTotal;
    text=who+" "+(cause?esc(cause)+" · ":"")+(e.fixedFace?"【"+esc(e.fixedFace)+"】":e.ordinary?"手牌":"神秘牌")+" +"+e.qty+
      (total!=null?"<small>现有 "+total+" 张"+(e.ordinary?"手牌":"神秘牌")+"</small>":"");
  }
  if(e.fx==="slash"){
    const sourceCard=e.card?esc(M[e.card.id].n)+" 作 ":e.virtual?"虚拟 ":e.hired?"强征 · ":"";
    const targets=e.damagePreview?.map(x=>avatar(x.id)+" 预计 "+x.n+" 点").join("、");
    text=who+" "+sourceCard+rich("杀")+(e.four?" · 第四击":"")+" → "+(targets||to);
  }
  if(e.shieldBreak || e.armorBreakBy!=null)text=summary(e);
  else if(e.fx==="absorb")text=(who?who+" → ":"")+to+" 护盾抵挡 "+e.num+" 点"+(e.overflow?" · 仍有伤害":"");
  if(e.fx==="roll")text=(e.why?esc(e.why)+" · ":"")+esc(e.text);
  if(e.fx==="contract")text=who+" 悬赏 "+to+" · "+(e.qty??esc(e.text.split(" ").at(-1)))+" 张";
  if(e.fx==="inspect")text=who+" 被 "+to+" 搜查 · 猜"+hue(e.guess)+"，实际为"+hue(e.inspection.color)+"色【"+esc(M[e.inspection.id].n)+"】"+(e.success?"，获得":"，归还");
  if(e.fx==="flashResolved")text=who+" 闪现生效 · 抵消【"+esc(e.original)+"】";
  if(e.fx==="ability" && e.skillName && !e.shieldGain && e.target!=null && e.target!==e.who && !e.recipients?.length && e.spellId==null)text+=" → "+to;
  if(e.formChange)text=who+" "+esc(e.text);
  if(e.fx==="ability" && e.skillName==="死亡莲华" && e.recipients?.length)
    text=who+" 死亡莲华 → "+e.recipients.map(avatar).join("");
  else if(e.fx==="ability" && e.detail && e.spellId==null)text+=" · "+esc(e.detail);
  if(e.fx==="hit" && e.originSkill && !e.cause?.includes(e.originSkill))text+=" · "+esc(e.originSkill);
  if(e.afterHP!=null)text+="<small>剩余 "+e.afterHP+" 血 · "+e.afterShield+" 盾</small>";
  row.innerHTML = '<span class="eventRow">' + text + "</span>";
  return row;
}
// Keep the full history as data. Mount earlier rows only on scroll.
function trimLog63(board){
  while(board.childElementCount>48)board.lastElementChild.remove();
}
function appendLog63(board){
  const cut=trailQueue.length+board.childElementCount;
  const chunk=document.createDocumentFragment();
  for(const item of trail.slice(cut,cut+40))chunk.append(logRow(item));
  board.append(chunk);
}
function refreshTrail() {
  const board = el("history");
  if (!board || page !== "match") return;
  updateGround();
  if (trailClock) return;
  if (board.matches(":hover") && board.children.length) return;
  if (!trailQueue.length) {
    if (!board.children.length)
      appendLog63(board);
    return;
  }
  const reading = board.scrollTop > 2;
  const before = reading?board.scrollHeight:0;
  const entry=trailQueue.shift();
  const row = logRow(entry);
  if (!reading) row.className = "logArrival";
  board.prepend(row);
  if (reading) board.scrollTop += board.scrollHeight - before;
  else trimLog63(board);
  trailClock = setTimeout(() => {
    trailClock = null;
    refreshTrail();
  }, entry.source.fx==="heal"?1200:Math.max(90,Math.round(380/Math.max(1,cfg.speed,trailQueue.length/2))));
}
let lastLogged63=null;
function tableReport653(a){
  const bar=el("report653");
  if(!bar || !a || a.resolved)return;
  if(["equip","card"].includes(a.fx)&&M[a.gear??a.card?.id]?.type==="武器"){
    bar.replaceChildren();
    return;
  }
  if(a.spellId!=null || (!a.skipDraw && ["start","roll","turn","request","pass","endTurn","nextTarget","wardWait","judgeWin","deal","draw","refill","drop","recast","coin","mana","purchase"].includes(a.fx) && !a.tollFull && !a.toll63))return;
  let text;
  if(a.skillName){
    const ids=[...new Set(a.recipients?.length?a.recipients:[a.target])].filter(id=>id!=null&&id!==a.who);
    text=(a.who!=null?avatar(a.who):"")+esc(a.skillName)+(ids.length?" → "+ids.map(avatar).join(""):"");
    if(a.shieldGain)text+=" · 护盾 +"+a.shieldGain;
    if(a.failedBail)text+=" · 未击杀，阵亡";
    if(a.mirrorBlock)text+=" · 伤害无效";
  }else if(a.fx==="luxCost")text=a.holders.map(([id,n])=>avatar(id)+" 护盾 −"+n).join("　");
  else if(a.shieldBreak)text=summary(a);
  else if(a.fx==="absorb")text=avatar(a.target)+" 护盾 −"+a.num;
  else text=summary(a,true);
  if(text && text!==bar.innerHTML)bar.innerHTML=text;
}
function rememberPlay(a) {
  if(a?.fromRanduin){
    const slot=el("seats")?.children[a.who]?.querySelector(".eqlist .eq.filled:nth-child(2)");
    if(slot){
      const [x,y,width]=locationOf(slot);
      if(width>0)a.playSource={x,y,width,angle:0};
    }
  }
  if(a?.fx==="judgeWin"||a?.fx==="wardWait"||a?.fx==="nextTarget") return;
  if (!a || a === lastLogged63) return;
  tableReport653(a);
  if (a.resolved || a.endDuel) {
    if (pinned?.card.id === (a.endDuel ? 16 : a.resolved) || (!pinned && a.resolved && replies.some(r=>r.wardRoot===a.resolved))) {
      pinned=null;
      replies=[];
      updateGround();
    }
    if(a.resolved)return;
  }
  if (a.fx === "request" || a.fx === "start") return;
  if (
    !a.converting && a.fx !== "trap" && a.fx !== "trapReturn" &&
    (a.card || a.hand || (a.fx === "slash"))
  ) {
    if(a.wardRoot){
      const root=recent.find(item=>item.card?.id===a.wardRoot);
      if(root && root!==recent[0])recent=[root,...recent.filter(e=>e!==root)].slice(0,3);
      if(!a.wardAlly)a.answerTo=a.counterWard!=null?48:a.wardRoot;
      replies=[a,...replies].slice(0,3);
    } else if (pinned && !a.pin) {
      if (a.replyCard === pinned.card) a.answerTo = pinned.card.id;
      replies = [a, ...replies].slice(0, 3);
    } else {
      pinned = a.pin ? a : null;
      replies = [];
      if(a.barrel)a.previous=recent[0];
      recent = [a, ...recent].slice(0, 3);
    }
    updateGround();
  }
  // Do not pin detached hand fans, their animations, and arrival callbacks in the history.
  const {lastArrival51,lastHand63,onPairDock,onDock51,impact,previous,...record}=a;
  const entry={...record,source:record,caption:summary(a)};
  lastLogged63=a;
  trail.unshift(entry);
  if (page === "match") trailQueue.push(entry);

  refreshTrail();
}
function finishTail63(box,remaining){
  if(remaining<=0 || !box.childElementCount){box.remove();return}
  box.removeAttribute("id");
  box.className="parallel63 tail63";
  setTimeout(()=>box.remove(),remaining);
}
let visuals = [],
  busyVisual = false,
  visualClock, deferredInput;
function waitForVisual() {
  deferredInput = input;
}
function flushVisuals() {
  deferredInput = null;
  clearTimeout(visualClock);
  visuals = [];
  busyVisual = false;
  el("replayFX")?.remove();
  world.querySelectorAll(".tail63").forEach(node=>node.remove());
}
function enqueueVisual(a, html, ms) {
  visuals.push({ a, html, ms });
  playVisual();
}
function forgePulse(a){
  if(a.forgePlayed || !(a.enhance || a.gainAtk || a.gainRange))return;
  a.forgePlayed=true;
  if(a.enhance==="攻"||a.enhance==="距")sample("forge32");
  const slot=el("seats")?.children[a.who]?.querySelector(".eqlist .eq");
  if(!slot)return;
  const [x,y]=locationOf(slot);
  const tag=document.createElement("b");
  tag.className="forgeRise32";
  tag.style.top=y+"px";
  const atk=a.gainAtk || Number(["攻","双"].includes(a.enhance));
  const range=a.gainRange || Number(["距","双"].includes(a.enhance));
  tag.textContent=[atk && "伤害 +"+atk,range && "攻击距离 +"+range].filter(Boolean).join("　");
  tag.style.left=Math.max(130,Math.min(1470,x))+"px";
  world.append(tag);
  tag.onanimationend=()=>tag.remove();
  animate(slot, [{filter:"brightness(1)"},{filter:"brightness(2.2) drop-shadow(0 0 10px #ffca50)",scale:1.13,offset:.22},{filter:"brightness(1)",scale:1}],{duration:950});
}
function playCue(a){
 if(a.armorBreakBy!=null || a.shieldBreak || kaynDraw(a))return "silent26";
 if(["blast","revive","rescueGold"].includes(a.fx))return "silent26";
 if(a.fx==="equip")return a.acquired?"equip":"silent26";
 if(a.fx==="card"&&!a.barrel&&["武器","防具"].includes(M[a.card?.id]?.type))return "equip";
 return a.hand==="杀"?"slash":a.fx==="refill"?"draw":a.fx;
}
function settlementWait(box,a,ms){
  // Only trim idle time after finite settlement effects have finished.
  const settle=!a.card && !a.hireTargets && ["hit","absorb","heal","equip","ability"].includes(a.fx);
  const end=settle?Math.max(0,...box.getAnimations({subtree:true}).map(m=>m.effect.getComputedTiming().endTime)):0;
  return end>0 && end<ms?Math.max(Math.ceil(end),ms-45):ms;
}
// Match the actual landing, including playback-rate and pause changes.
function replyKill(a){
  return a.fx==="counter" && a.hand==="杀" && a.target!=null && !a.barrel;
}
// One completion per play, even if the settings panel opens during flight.
const pendingPlays=new WeakMap();
function followPlay(a,motion){
  const state={stamp:seq,landed:false};
  pendingPlays.set(a,state);
  const done=()=>{
    if(state.stamp!==seq || input!==a || pendingPlays.get(a)!==state)return;
    state.landed=true;
    if(!paused && page==="match"){
      pendingPlays.delete(a);
      next();
    }
  };
  motion.finished.then(done,done);
}
function landing644(a){
  const board=el("ground");
  if(!board || !a)return;
  const node=board.last===a ? board.querySelector(".played.ago0") :
    [...board.querySelectorAll(".responseCard")].find(n=>n.play===a);
  if(!node)return;
  return node.getAnimations().find(m=>m.animationName==="fromOwner" ||
    (!m.animationName && m.effect.getKeyframes().some(k=>k.transform)));
}
function playVisual() {
  if (busyVisual || !visuals.length) return;
  const { a, html, ms } = visuals.shift();
  busyVisual = true;
  const box = document.createElement("div");
  box.id = "replayFX";
  box.innerHTML = html;
  const single=box.querySelector(".singleHit663");
  if(single)single.style.setProperty("--ms",ms+"ms");
  timeGuidance(box,ms);
  if(world.querySelector(".pickStage"))box.querySelector(".quickNote")?.remove();
  if(world.matches(".judging,:has(.pickStage,.ask,#layer.on)"))box.querySelector(".replayArrow")?.remove();
  dockSkill(box.querySelector(".skillFlash")?.outerHTML||"");
  world.append(box);
  rememberPlay(a);
  forgePulse(a);
  if(a.fx!=="coin")sound(playCue(a));
  voiceEvent(a);
  const wait=settlementWait(box,a,ms);
  const finish=(landed=false)=>{
    if(!box.isConnected || box.id!=="replayFX")return;
    clearTimeout(visualClock);
    if(landed){
      box.removeAttribute("id");box.className="parallel63";
      setTimeout(()=>box.remove(),wait);
    }else box.remove();
    busyVisual = false;
    playVisual();
    if (!busyVisual && deferredInput === input && !paused) {
      deferredInput = null;
      resumeTask();
    }
  };
  const flight=landing644(a);
  if(flight){
    const landed=()=>finish(true);
    flight.finished.then(landed,landed);
  }else visualClock=setTimeout(finish,wait);

}
function damageText(a) {
  const source =
    a.who != null && a.who !== a.target ? avatar(a.who) + " → " : "";
  return source + avatar(a.target) + " " + brief(a.cause) + " −" + a.num + (a.absorbed?"（盾 −"+a.absorbed+"，血 −"+a.dealt+"）":"");
}
let dockTimer;
function dockSkill(html){
  const dock=el("skillDock39");
  if(!dock || !html.includes("skillFlash"))return;
  clearTimeout(dockTimer);
  dock.innerHTML=html;
  dockTimer=setTimeout(()=>{if(!world.classList.contains("judging"))dock.replaceChildren()},3800);
}
function abilityPanel(a) {
  if (a.fx === "trap")
    return (
      '<div class="plantCount trapCount">' +
      avatar(a.target) +
      " " +
      brief(a.reason) +
      "摸到蘑菇</div>"
    );
  if (a.fx === "plant")
    return (
      '<div class="plantCount">' +
      avatar(a.who) +
      " 埋入 <b>" +
      a.qty +
      "</b> 张蘑菇</div>"
    );
  const p = g.ps[a.who],
    spell = a.spellId;
  if (!p || a.fx === "soul") return "";
  const title = spell != null ? spells[spell] : a.skillName;
  if (!title) return "";
  const targets = [
    ...new Set(a.recipients?.length ? a.recipients : [a.target]),
  ].filter((id) => id != null && id !== p.id);
  const text = title==="死亡莲华"?"自身与所选目标各受 1 点伤害":a.mirrorBlock?"本次伤害无效":a.failedBail?"未完成击杀，直接阵亡":a.layers
    ? "契约累计 " + a.layers + " 层"
    : a.fx === "draw"
        ? "摸 " + a.qty + " 张" + (a.ordinary ? "手牌" : "神秘牌")
        : title === "安魂曲"
          ? "逐层释放 " + p.stack + " 层契约"
          : title === "巨神之力"
            ? "首次摸牌，手牌补至 6 张或神秘牌补至 4 张"
            : title === "护卫"
              ? (a.guardText || "成为杀的目标，先摸一张神秘牌")
              : title === "点燃"
                ? "禁止回血，回合结束受到 1 点伤害"
                : title === "契约"
                  ? ""
                  : brief(a.detail || (spell != null ? spellText[spell] : "")).split(
                      /[。；]/,
                    )[0];
  return (
    '<div class="skillFlash compactSkill ' +
    (spell != null ? "summon glow" + spell : "") +
    '">' +
    (spell != null ? spellImage(spell, a.detail) : portrait(p)) +
    "<div><strong>" +
    esc(title) +
    (targets.length ? " → " + targets.map(avatar).join("") : "") +
    "</strong>" +
    (text ? "<p>" + text + "</p>" : "") +
    "</div></div>"
  );
}
function cannonBreak(a){
  const shield=!!a.shieldBreak, id=shield?a.target:a.who;
  const seat=el("seats")?.children[id];
  const anchor=seat?.querySelector(shield?".healthStrip":".eqlist .eq:nth-child(2)");
  const [x,y]=anchor?.offsetWidth?locationOf(anchor):cardPoint(id,"armor");
  const shards=Array.from({length:cfg.eco?5:10},(_,i)=>
    '<i style="--angle:'+(i*137+11)+'deg;--reach:'+(51+i%4*13)+'px"></i>').join("");
  return '<div class="cannonBreak'+(shield?' shatterShield':'')+'" aria-hidden="true" style="left:'+x+'px;top:'+y+'px;--ink:'+
    (shield?"#5beeff":"#ffb430")+';--span:'+Math.round(1100/Math.sqrt(cfg.speed))+'ms">'+
    '<em></em>'+shards+'<b>'+(shield?"破盾 −"+a.num:"破甲")+'</b></div>';
}
function recastView(a, ms) {
  const [x, y] = cardPoint(
    a.who,
    a.slot || (typeof a.cards[0] === "string" ? "hand" : "secret"),
  );
  return (
    '<div class="recastStage'+(a.fx==="drop"?" discard663":"")+'" style="--ms:' +
    ms +
    "ms;--fromX:" +
    (x - 800) +
    "px;--fromY:" +
    (y - 435) +
    'px"><strong>' +
    (a.armorBreakBy!=null?summary(a):avatar(a.who)+(a.fx === "drop" ? " 弃置 " : " 重铸 · ")+a.qty+" 张") +
    "</strong><div>" +
    a.cards
      .map(
        (c) =>
          "<div>" +
          (typeof c === "string" ? handHTML(c) : smallCard(c)) +
          "</div>",
      )
      .join("") +
    "</div></div>"
  );
}
function goldRescue(a, ms) {
  const [x, y] = cardPoint(a.who, "hand"),
    [tx, ty] = spots[a.target];
  return Array.from({length:a.qty},(_,i)=>i-(a.qty-1)/2)
    .map(
      (i) =>
        '<div class="rescueFlight" style="--ms:' +
        ms * 0.9 +
        "ms;--delay:" +
        ms * (i + (a.qty-1)/2) * 0.045 +
        "ms;--sx:" +
        x +
        "px;--sy:" +
        y +
        "px;--mid:" +
        (800 + i * 150) +
        "px;--tx:" +
        tx +
        "px;--ty:" +
        (ty - 86) +
        'px"><i></i><b>₵</b></div>',
    )
    .join("");
}

const barrelFlights42=new Map();
function landBarrel42(tag,{start,duration}){
 const elapsed=performance.now()-start;
 if(elapsed>=duration)return;
 animate(tag, [{opacity:0,scale:".65"},{opacity:0,scale:".65",offset:.65},{opacity:1,scale:"1.18",filter:"brightness(2)",offset:.84},{opacity:1,scale:"1"}],{duration,delay:-elapsed});
}
function flyBarrel(a){
 const card=el("ground")?.querySelector(".ago0:has(.barrelLabel)"),tag=el("seats")?.children[a.target]?.querySelector('[aria-label^="火药桶"]');
 if(!card||!tag||a.flown)return;
 a.flown=true;
 const [x,y,w]=locationOf(card),[tx,ty]=locationOf(tag);
 const ghost=card.cloneNode(true);
 ghost.className="barrelFlight";
 ghost.querySelector(".playedOwner")?.remove();
 ghost.style.cssText="left:"+x+"px;top:"+y+"px;width:"+w+"px;height:"+card.offsetHeight+"px";
 world.append(ghost);
 card.style.visibility="hidden";
 const duration=490/(cfg.speed===2.5?cfg.speed:Math.sqrt(cfg.speed));
 sound("moveCard");
 animate(ghost, [{translate:"-50% -50%"},{translate:"calc(-50% + "+(tx-x)*.52+"px) calc(-50% + "+((ty-y)*.52-85)+"px)",scale:".75",offset:.48},{translate:"calc(-50% + "+(tx-x)+"px) calc(-50% + "+(ty-y)+"px)",scale:".18"}],{duration,easing:"cubic-bezier(.32,.04,.22,1)",fill:"both"}).onfinish=()=>ghost.remove();
 const flight={start:performance.now(),duration:duration+110};
 barrelFlights42.set(a.target,flight);
 landBarrel42(tag,flight);
 setTimeout(()=>{if(barrelFlights42.get(a.target)===flight)barrelFlights42.delete(a.target)},flight.duration);
 recent=recent.filter(c=>!c.barrel);
 updateGround();
}
function gain62(id,qty,secret){
  if(id===0 || !qty || page!=="match")return;
  const field=secret?"secret":"steel";
  const anchor=el("seats")?.querySelector('[data-seat="'+id+'"] .inventory>span:'+(secret?"last":"first")+"-child");
  const [x,y]=anchor?.getClientRects().length?locationOf(anchor):cardPoint(id,secret?"secret":"hand");
  const tag="gain63-"+id+"-"+field, last=el(tag);
  if(last && performance.now()-last.since<300)qty+=last.amount;
  last?.remove();
  const badge=document.createElement("div");
  badge.className="handCountFX gain62 "+field+"63";
  badge.id=tag;badge.since=performance.now();badge.amount=qty;
  badge.style.left=x+"px";badge.style.top=(y-19)+"px";
  const duration=Math.max(620,1200/cfg.speed);
  badge.style.setProperty("--gain-time",duration+"ms");
  badge.innerHTML="<b>+"+qty+"</b>";
  world.append(badge);
  badge.onanimationend=ev=>{if(ev.animationName==="gainRise63")badge.remove()};
  setTimeout(()=>badge.remove(),duration+160);
}
function prepareReturn62(a){
  const idx=recent.findIndex(c=>c.fx==="slash" && c.who===a.who);
  const node=idx<0?null:el("ground")?.querySelector(".ago"+idx);
  const [x,y,w]=node?locationOf(node):[800,400,148];
  if(idx>=0)recent.splice(idx,1);
  if(node)node.style.visibility="hidden";
  if(!a.returned)return;
  if(!a.who){
    if(a.original)sources.secret.set(a.original,[x,y,w]);
    else sources.steel.push([x,y,w]);
    return;
  }
  const [tx,ty]=cardPoint(a.who,a.original?"secret":"hand");
  const flying=document.createElement("div");
  flying.className="return62";
  flying.innerHTML=a.original?smallCard(a.original):handHTML("杀");
  flying.style.cssText="left:"+x+"px;top:"+y+"px";
  world.append(flying);
  sound("slide51");
  const motion=animate(flying,[
    {transform:"translate(-50%,-50%) scale("+w/144+")"},
    {transform:"translate(calc(-50% + "+(tx-x)*.47+"px),calc(-50% + "+((ty-y)*.47-44)+"px)) scale(.83) rotate(6deg)",offset:.45},
    {transform:"translate(calc(-50% + "+(tx-x)+"px),calc(-50% + "+(ty-y)+"px)) scale(.14)",opacity:0}
  ],{duration:680,easing:"cubic-bezier(.26,.05,.24,1)",fill:"both"});
  motion.finished.then(()=>{if(flying.isConnected && !paused)sample("confirm41")},()=>{}).finally(()=>flying.remove());
}
function bountyText63(a){
  return a.rewards.map(r=>avatar(r.id)+(r.base?(r.id===a.killerId?" 启迪击杀":" 启迪助攻"):"")+
    " 赏金 ×"+r.coins+(r.bonus?"（悬赏令 +"+r.bonus+"）":"")+
    (r.accepted<r.coins?" · 可入手 "+r.accepted+" 张":"")).join("　");
}
function bountyFlight63(a){
  const [x,y]=spots[a.target],count=a.qty;
  const gap=Math.min(95,620/Math.max(1,count-1)),spacing=Math.min(108,970/Math.max(1,count-1));
  let index=0,html="";
  for(const r of a.rewards){
    const counter=r.id===0?el("palms")?.querySelector(".steelMeter>span:first-child"):
      el("seats").children[r.id]?.querySelector(".inventory b");
    const [tx,ty]=counter?.offsetWidth?locationOf(counter):cardPoint(r.id,"hand");
    const delay=Math.round(gap*index),end=gap*(index+r.coins-1);
    if(r.accepted && counter)animate(counter,[{filter:"none"},{filter:"brightness(2.4) drop-shadow(0 0 10px #ffbd32)"},{filter:"none"}],
      {delay:(1980+delay)*1.16/cfg.speed,duration:(600+end-delay)*1.16/cfg.speed});
    const label="赏金 ×"+r.coins+(r.bonus?" · 悬赏令 +"+r.bonus:"");
    const bounded=Math.min(1450,Math.max(150,tx));
    html+='<div class="reward31" style="left:'+bounded+'px;top:'+ty+'px;animation-delay:'+(2000+delay)+'ms">'+label+'</div>';
    for(let j=0;j<r.coins;j++,index++){
      const lag=Math.round(gap*index),mid=800+(index-(count-1)*.5)*spacing;
      const bonus=j>=r.base,valid=j<r.accepted;
      html+='<div class="prize25'+(bonus?' bonus63':'')+(valid?'':' overflow63')+'" style="--lag:'+lag+'ms;--sx:'+x+'px;--sy:'+(y-98)+'px;--mid:'+mid+'px;--tx:'+tx+'px;--ty:'+ty+'px;animation-delay:'+lag+'ms"><i>◆</i>'+
       (valid?'<span class="pickBack steel"></span>':'')+'</div>';
    }
  }
  return html;
}
function fanSound(a,arrival){
  if(!kaynDraw(a))return sound("moveCard");
  const table=g;
  arrival.ready.then(()=>{
    if(table===g && page==="match" && !paused){
      if(!a.ordinary)sound("draw");
      sound("moveCard");
    }
  },()=>{});
}
function fastSkillDraw(a){
  if(a.ordinary || a.transfer)return false;
  return (a.hero===94 && (a.guardDraw || (a.fx==="draw" && a.why==="护卫"))) ||
    (a.hero===106 && a.fx==="draw" && (a.why==="巨神之力" || a.why==="凝汇"));
}
function kaynDraw(a){
  if(a?.fx!=="draw" || a.hero!==130 || a.transfer || !a.qty)return;
  if(a.why==="暗裔魔镰" && a.fixedFace==="闪")return Math.max(630,Math.round(940/cfg.speed));
  if(a.why==="掠影步" && !a.ordinary)return a.who===0?650:cfg.speed===1?1100:cfg.speed===2.5?610:800;
}
function scytheFlight(a){
  const id=a.who;
  const counter=id===0?el("palms")?.querySelector(".steelMeter>span:first-child"):
    el("seats").children[id]?.querySelector(".inventory b");
  const [x,y]=counter?.offsetWidth?locationOf(counter):cardPoint(id,"hand");
  const dx=x<800?116:-116, dy=y<420?134:-134;
  const face=document.createElement("span");
  face.className="healFlashFace scytheFlight";
  face.style.left=x+"px";
  face.style.top=y+"px";
  face.innerHTML=handHTML(a.fixedFace);
  world.append(face);
  const duration=kaynDraw(a)??Math.max(530,800/cfg.speed);
  const flight=face.animate([
    {transform:"translate("+dx+"px,"+dy+"px) scale(.35)",opacity:0},
    {transform:"translate("+dx+"px,"+dy+"px) scale(1)",opacity:1,offset:.2},
    {transform:"translate("+dx+"px,"+(dy-12)+"px) scale(1)",opacity:1,offset:.48},
    {transform:"translate(0,0) scale(.16)",opacity:1,offset:.93},
    {transform:"scale(.1)",opacity:0}
  ],{duration,easing:"ease-in-out"});
  if(kaynDraw(a))flight.ready.then(()=>{
    if(face.isConnected && !paused)sound("draw");
  },()=>{});
  flight.onfinish=flight.oncancel=()=>face.remove();
}
function effect(a) {
  const { fx, who, target } = a;
  configureCue(a);
  let ms =
    {
      start: 1080,
      slash: 1900,
      block: 1630,
      counter: 1630,
      request: 650,
      pass: 1350,
      card: 3500,
      equip: 1360,
      ability: 1400,
      roll: 3650,
      plant: 1670,
      revive: 1120,
      death: 1170,
      draw: 510,
      hit: 980,
    }[fx] || 620;
  const panel = abilityPanel(a);
  const shortCue = !a.locked && !a.pin && !pinned && !a.barrelNo && !a.barrel &&
    !a.transfer && !a.wardRoot && !a.hireTargets && !a.angel && !g.ps[who]?.singing &&
    (["hit","absorb","heal","equip"].includes(fx) || a.spellId === 0 || a.spellId === 1 ||
      (fx === "ability" && ["光束","风暴","热诚","谢幕"].includes(a.skillName)));
  const quick = shortCue || !replyKill(a) && !a.luxStage && !a.barrelNo && !a.locked && !a.wardRoot && a.spellId==null && !(a.hero===96&&a.strikeNo) && !a.barrel && a.skillName!=="橘子疗法" && !["mark","bounty","absorb","hit","death","curtainCall"].includes(fx) &&
    !a.hireTargets && !["inspect", "mana"].includes(fx) &&
    !a.pin &&
    !pinned &&
    ![
      "deal",
      "plant",
      "trap",
      "trapReturn",
      "recast",
      "refill",
      "rescueGold",
      "revive",
      "drop",
    ].includes(fx) &&
    !a.transfer &&
    !g.ps[who]?.singing &&
    !(a.fx === "ability" && a.skillName === "安魂曲") &&
    !a.angel &&
    fx !== "soul" &&
    g.active === 0 &&
    (g.stage.includes("出牌") || (fx==="draw" && g.stage==="摸牌")) &&
    !me.dead &&
    ![
      "roll",
      "request",
      "pass",
      "dying",
      "death",
      "start",
    ].includes(fx) &&
    who === 0;
  if(!quick)dockSkill(panel);
  if (panel) ms = a.skillName ? 3250 : 2450;
  const parallel63=fx==="coin" || (fx==="ability" && a.hero===89 && a.spellId==null &&
    a.skillName==="护盾屏障");
  if (fx === "pass" && a.why === "结束出牌") {
    rememberPlay(a);
    auto(0, () => next());
    return;
  }
  if (fx === "hit") ms = 2250;
  if(fx==="mark"){flyBarrel(a);rememberPlay(a);auto(who===0?0:520,()=>next());return}
  if(fx==="bounty")ms=(2850+Math.min(620,(a.qty-1)*95))*1.16/cfg.speed;
  if(fx==="absorb")ms=1650;
  if (a.transfer || fx === "deal") ms = (a.transfer ? 2150 : 980) + 85 * a.qty;
  const refTime=ms;
  ms = Math.max(ms / cfg.speed, fx === "roll" ? 2300 : a.card ? 2070 : 0);
  if (fx === "drop")
    ms = Math.round(.92 * Math.max(2200, (2500 + 250 * a.qty) / cfg.speed));
  if (fx === "plant" || fx === "trap") ms = Math.max(2200, 2800 / cfg.speed);
  if (fx === "deal") ms = Math.max(ms, 1700);
  if(a.spellId!=null)ms=Math.max(ms,a.spellId===3?2550:1900);
  if (fx === "refill") ms = Math.max(780, 1100 / cfg.speed);
  if (fx === "rescueGold") ms = Math.max(2650, 3350 / cfg.speed);
  if (fx === "revive") ms = Math.max(1450, 1850 / cfg.speed);
  if (!quick && !["request", "roll", "deal", "refill", "coin"].includes(fx))
    ms = Math.max(ms, 1800);
  if(panel && a.skillName && a.spellId==null) ms=Math.max(ms,2550);
  if(a.hireTargets)ms=Math.max(2900,ms);
  if (fx === "inspect") ms = cfg.speed === 1 ? 3450 : 2650;
  if (a.ordinary && !a.transfer && who !== 0)
    ms = Math.max(ms, 950 + 68 * a.qty);
  if(who!==0 && fx==="deal")ms=Math.max(1020,1130/cfg.speed)+65*a.qty;
  if(who!==0 && fx==="draw"&&!a.ordinary&&!a.transfer&&!a.skillName)ms=Math.min(ms,cfg.speed===1?1260:940);
  if (a.angel) ms = 2600;
  if (fx === "soul") ms = 1550;
  if(cfg.speed===2.5)ms=Math.max(160,Math.round(Math.max(refTime,ms)/cfg.speed));
  if(fx==="rescueGold")ms=Math.round(ms*.74);
  if(fx==="revive" && a.text?.includes("金币买活"))ms=Math.round(ms*.84);
  if(fx==='recast')ms=Math.max(1150,Math.round((1950+Math.min(a.qty,6)*100)/cfg.speed));
  if(observedToll(a))ms=Math.round(2450/cfg.speed);
  else if(a.toll63)ms=Math.max(530,Math.round((a.target===0?940:1390)/cfg.speed));
  if(fx==="coin")ms=Math.max(440,Math.round(750/cfg.speed));
  const timing=drawTiming(a,cfg.speed);
  if(timing)ms=timing.span;
  else if(fx==="heal")ms=Math.max(1460,ms);
  else if(a.guardDraw || fx==="draw"&&!a.ordinary&&["巨神之力","护卫"].includes(a.why))ms=Math.round(ms*.82);
  else if(["drop","hit","absorb","ability","draw"].includes(fx)&&!a.transfer&&!a.purchase)ms=Math.round(ms*.955);
  if(a.why==="形态切换" && fx==="draw")ms=Math.max(850,Math.round(1150/cfg.speed));
  if((a.lotusFollow && !quick) || (who!==0 && fastSkillDraw(a)))ms=Math.round(ms*.8);
  if(kaynDraw(a) && !a.ordinary)ms=kaynDraw(a);
  if(fx==="trapReturn")ms=Math.max(650,1050/cfg.speed);
  if(fx==="drop")ms=Math.round(ms*.965);
  if(fx==="block" && a.hand==="闪" && !panel && !a.skillName && a.spellId==null)
    ms-=Math.min(90,Math.round(ms*.06));
  if(a.luxStage===1)ms=Math.max(880,1470/cfg.speed);
  if(fx==="request"){ms=Math.max(950,1550/cfg.speed);seatClocks(ms);}
  el("notice").innerHTML =
    a.card ||
    fx === "roll" ||
    fx === "pass" ||
    fx === "request" ||
    a.hand ||
    ["recast", "slash", "start", "drop"].includes(fx)
      ? a.card || a.hand || fx === "slash"
        ? summary(a)
        : ""
      : rich(a.text);
  if (fx === "deal") el("notice").innerHTML = summary(a);
  
  if(fx==="bounty")el("notice").innerHTML=bountyText63(a);
  if(fx==="request" && a.requested)el("notice").innerHTML=avatar(a.who)+" "+replyHint(a).replace("请打出","需打出");
  if (fx === "soul")
    el("notice").innerHTML = "安魂曲　剩余 " + a.remaining + " 层契约";
  if (
    panel ||
    a.card ||
    a.hand ||
    ["slash","hit","absorb","start"].includes(fx) ||
    (fx==="mana" && who!==0)
  )
    el("notice").innerHTML = "";
  if(fx==="trapReturn")el("notice").textContent=a.text;
  if (fx !== "roll" && !quick) rememberPlay(a);
  if(fx==="equip")el("notice").replaceChildren();
  if(fx==="counter"&&a.hero===96&&a.hand==="杀")voiceEvent(a);
  if(fx==="roll"){
    revealSigns42(a);
  } else if (!quick && fx!=="coin")
    sound(
      playCue(a),
    );
  let q = target ?? who,
    hit = ["hit", "heal", "revive", "death", "dying"].includes(fx);

  let html = panel + heroFX(a, g);
  if(!a.cuePlayed){
    if(a.spellId!=null)sample("spell"+a.spellId);
    if(a.barrelNo){ignite41(a);voiceEvent(a);}
    if(fx==="death" && a.firstBlood)sample("first25");
    if(fx==="bounty")purchaseSound();
    a.cuePlayed=true;
  }
  if(fx==="heal"&&a.num>0 || fx==="revive"){
    const full=[...el("seats").children[q].querySelectorAll(".healthStrip .full")];
    for(const cell of full.slice(-(a.num||1))){
      const [x,y,w]=locationOf(cell);
      const glow=document.createElement("div");
      glow.className="fill41";
      glow.style.cssText="left:"+(x-w/2)+"px;top:"+y+"px;width:"+w+"px;height:"+cell.getBoundingClientRect()[rotated?"width":"height"]/zoom+"px";
      world.append(glow);
      glow.onanimationend=()=>glow.remove();
    }
  }
  if(a.fracture){
    const strip=el("seats").children[target].querySelector(".healthStrip");
    const [x,y]=locationOf(strip);
    [...strip.querySelectorAll(".fractured34")].slice(0,a.fracture).forEach((cell,i)=>{
      cell.style.setProperty("--lag",i*115+"ms");
      cell.classList.add("cracking34");
      const [cx,cy]=locationOf(cell);
      for(let k=0;k<(cfg.eco?2:5);k++){
        const shard=document.createElement("i");
        shard.className="chip34";
        shard.style.cssText="left:"+cx+"px;top:"+cy+"px;--dx:"+(k-2)*10+"px;--dy:"+(17+7*(k%3))+"px;animation-delay:"+(180+i*115+k*16)+"ms";
        world.append(shard);
        shard.onanimationend=()=>shard.remove();
      }
    });
    html+='<div class="cap33" style="left:'+x+'px;top:'+(y-100)+'px">破碎血槽 ×'+a.fracture+'<small>无法回复</small></div>';
  }
  let impact;
  if(fx==="hit" || fx==="absorb"){
    const seat=el("seats").querySelector('[data-seat="'+target+'"]');
    const frame=seat?.querySelector(".standFrame");
    if(frame){
      seat.classList.add(fx==="absorb"?"graze25":"impact25");
      if(a.shieldBreak)seat.classList.add("shieldBreakCut25");
      else{
        const [cx,cy]=locationOf(frame.querySelector(".heroArt") || frame);
        const cut=document.createElement("div");
        cut.className="slashCut23";
        cut.style.cssText="left:"+cx+"px;top:"+cy+"px";
        const power=Math.min(7,a.num??1);
        cut.style.width=(112+power*32)+"px";
        cut.style.marginLeft=-(56+power*16)+"px";
        cut.innerHTML='<i style="height:'+(8+power*2.5)+'px"></i>';
        world.append(cut);
        if(fx==="hit" && a.cause==="提莫的蘑菇" && a.dealt>0){
          const puff=document.createElement("div");
          puff.className="sporeBlast";
          puff.style.cssText="left:"+cx+"px;top:"+cy+"px";
          puff.innerHTML='<b></b><i>'+crop(97)+'</i>'+Array.from({length:12},(_,j)=>'<em style="--angle:'+j*30+'deg;--reach:'+(j%2?93:125)+'px"></em>').join("");
          world.append(puff);setTimeout(()=>puff.remove(),850);
        }
        setTimeout(()=>cut.remove(),800);
      }
      // Animate translation independently of the current turn's glowing border.
      const amount=Math.max(1,a.num||1,a.slashExtra>0?a.slashTotal||1:1);
      const kick=fx==="absorb"?5+Math.min(16,3*(amount-1)):18+Math.min(36,6*(amount-1));
      const shake=[0,-1,.86,-.58,.33,-.15,0].map((v,i)=>({
        translate:(kick*v)+"px "+(i%2?2:0)+"px"
      }));
      const motion={duration:cfg.speed===1?320:260,easing:"ease-out"};
      frame.hitMotion663?.cancel();
      impact=frame.hitMotion663=animate(frame,shake,motion);
      if(fx==="hit" && a.num>0 && impact && seat.classList.contains("dying27")){
        const banner=frame.querySelector(".critical27");
        seat.classList.remove("dying27");
        banner?.style.setProperty("display","none","important");
        const reveal=()=>{
          if(!frame.isConnected || frame.hitMotion663!==impact)return;
          seat.classList.add("dying27");
          banner?.style.removeProperty("display");
        };
        impact.finished.then(reveal,reveal);
      }
      if(a.slashExtra>0){
        const tag=document.createElement("div");
        const [x,y]=locationOf(frame);
        tag.className="slash653";
        tag.style.cssText="left:"+x+"px;top:"+(y+14)+"px";
        tag.innerHTML="<b>杀 · 造成伤害 <em style='position:relative'>"+a.slashTotal+"<span style='display:inline-block;width:0;position:relative;left:3px;top:5px;text-align:left;vertical-align:baseline;font:inherit;line-height:inherit;color:inherit;paint-order:stroke fill'>!</span></em></b>";
        world.append(tag);
        animate(tag,shake,motion);
        tag.onanimationend=e=>{if(e.animationName==="slashInk653")tag.remove()};
        setTimeout(()=>tag.remove(),2400);
      }
    }
  }
  if(fx==="bounty")html+=bountyFlight63(a);
  if(a.spellId!=null){
    const [sx,sy]=spots[who],i=a.spellId;
    html+='<div class="summonPulse pulse'+i+'" style="left:'+sx+'px;top:'+(sy-(who?106:88))+'px;--t:'+ms+'ms;--tint:'+["#ff712d","#64ffc2","#ffe458","#73ceff"][i]+'"><i></i><i></i><div>'+spellImage(i)+'<strong>'+esc(i===2?(a.fx==="ability"?"无视距离":a.target!=null?"反制闪现":"防守闪现"):spells[i])+'</strong></div></div>';
  }
  if(fx==="curtainCall"){
    el("notice").innerHTML="";
    ms=2200;
    html='<div class="encoreIntro">'+avatar(who)+'<strong>第四枪 · 谢幕</strong><span>第 '+(a.count??a.encore)+' 次发动　·　'+a.encore+' 点伤害</span></div>';
  }
  if (fx === "mana") {
    el("seats").children[who]?.querySelector(".manaStrip")?.classList.add("manaGrow");
    if (who !== 0) {
      const [x, y] = spots[who];
      html +=
        '<b class="manaPopup" style="left:' +
        x +
        "px;top:" +
        (y - 95) +
        'px">神秘牌上限 +1</b>';
    }
  }
  if (fx === "inspect") {
    const [x, y] = a.departure || cardPoint(who, "secret"),
      [tx, ty] = cardPoint(a.success ? target : who, "secret");
    el("notice").innerHTML =
      avatar(target) +
      " 猜测 · " +
      (a.guess === "混" ? "金色" : a.guess === "黑" ? "黑色" : "红色");
    html =
      '<div class="inspectCard ' +
      (a.success ? "right" : "wrong") +
      ((a.success ? target : who) === 0 ? " localArrive" : "") +
      '" style="--sx:' +
      (x - 800) +
      "px;--sy:" +
      (y - 450) +
      "px;--ex:" +
      (tx - 800) +
      "px;--ey:" +
      (ty - 450) +
      "px;--ms:" +
      ms +
      'ms">' +
      smallCard(a.inspection) +
      "<strong>" +
      (a.success ? "✓︎" : "✘") +
      "</strong></div>";
    setTimeout(() => {
      if (input === a && !paused) sound(a.success ? "correct" : "wrong");
    }, ms * 0.39);
  }
  if (!quick) {forgePulse(a);voiceEvent(a);}
  if(fx==="revive")sound("heal");
  if (fx === "plant" || fx === "trap") html += mushroomFX(a, ms);
  if(fx==="trapReturn"){
    const [x,y]=cardPoint(a.target,"secret"),[u,v]=cardPoint(a.who,"secret");
    const leaf=document.createElement("div");
    leaf.style.cssText="position:absolute;pointer-events:none;z-index:88;left:"+x+"px;top:"+y+"px";
    leaf.innerHTML=smallCard(a.card);
    world.append(leaf);
    animate(leaf,[{transform:"translate(-50%,-50%) scale(.75)"},{transform:"translate(-50%,-50%) translate("+((u-x)/2)+"px,"+((v-y)/2-105)+"px) rotate(-14deg) scale(1.15)"},{transform:"translate(-50%,-50%) translate("+(u-x)+"px,"+(v-y)+"px) scale(.35)",opacity:0}],{duration:Math.min(920,ms),easing:"ease-in-out"}).finished.then(()=>leaf.remove(),()=>leaf.remove());
  }
  if (
    a.transfer ||
    (who !== 0 &&
      (a.guardDraw ||
        fx === "deal" ||
        fx === "refill" ||
        (fx === "draw" && !a.ordinary)))
  )
    html += flight(a, ms);
  if (fx === "rescueGold") html += goldRescue(a, ms);
  if(a.hireTargets || a.duelTargets){
    line(who,target);
    const first=el("targetLine").firstElementChild;
    line(target,a.hireTargets||a.duelTargets);
    if(first){
      const second=el("targetLine").firstElementChild;
      if(a.hireTargets && second){
        for(const ray of second.children)ray.classList.add("hireSecond");
      }
      if(second)second.prepend(...first.children);else el("targetLine").append(first);
    }
  } else if(a.hired) el("targetLine").innerHTML="";
  else if(a.counterWard!=null)line(who,[],true,1);
  else if(a.wardAlly)line(who,target);
  else if (a.wardRoot || a.answerTo) line(who, [], true);
  else if(a.hand && a.why && a.fx!=="slash") el("targetLine").innerHTML="";
  else if (
    who != null &&
    (a.recipients?.length || (target != null && who !== target)) &&
    ["slash", "card", "ability", "counter"].includes(fx)
  )
    line(who, a.recipients?.length ? a.recipients : target);
  if (q != null) {
    let [x, y] = spots[q];
    if (hit || fx === "block") {
      if (fx === "block") [x, y] = spots[who];
      html +=
        '<div class="burst ' +
        fx + (fx==="hit" && a.num===1?" singleHit663":"") +
        '" style="left:' +
        x +
        "px;top:" +
        (y - 64) +
        "px;--ms:" +
        ms +
        'ms">' +
        (a.num
          ? (fx === "hit" ? "−" : "+") + a.num
          : a.wasted?"0":fx==="heal"?"+0":fx === "block"
            ? "抵消"
            : fx === "revive"
              ? "买活"
              : "") +
        Array.from(
          { length: cfg.eco ? 4 : 14 },
          (_, i) => '<i style="--a:' + i * 25.714 + 'deg"></i>',
        ).join("") +
        "</div>";
    }
    if(fx==="draw" && a.ordinary && !a.transfer && a.why==="暗裔魔镰" && a.fixedFace==="闪" && a.qty>0){
      scytheFlight(a);
    }else if (a.ordinary && !a.transfer && who !== 0 && (!["赏金","启迪助攻","悬赏令"].includes(a.why)||a.faces)) {
      html +=
        Array.from(
          { length: a.qty },
          (_, i) =>
            ((a.fixedFace||a.faces?.[i])?'<span class="deckDraw healFlashFace" style="left:':'<span class="pickBack steel deckDraw" style="left:') +
            spots[who][0] +
            "px;top:" +
            (spots[who][1] - 132) +
            "px;--offset:" +
            (i - (a.qty - 1) / 2) * 25 +
            "px;animation-delay:" +
            (i*(timing?.step??68)) +
            (timing?"ms;animation-duration:"+timing.duration:"") +
            'ms">'+((a.fixedFace||a.faces?.[i])?handHTML(a.fixedFace||a.faces[i]):"")+'</span>',
        ).join("");
      const count = document.querySelector(
        '[data-seat="' + who + '"] .inventory b',
      );
      if (count) {
        count.textContent = String(a.total - a.qty);
        setTimeout(() => {
          count.textContent = a.total;
        }, timing?.span??610);
      }
    }
    if (!a.ordinary && !a.transfer && who != null && fx === "coin") {
      let [sx, sy] = fx === "draw" ? [800, 85] : spots[who];
      if (fx === "coin") {
        x = 800;
        y = 85;
      }

      let n = a.qty ?? (fx === "revive" ? 3 : 1);
      for (let j = 0; j < n; j++)
        html +=
          '<span class="bolt ' +
          fx +
          '" style="left:' +
          sx +
          "px;top:" +
          (sy - 70) +
          "px;--x:" +
          (x - sx) +
          "px;--y:" +
          (y - sy) +
          "px;--ms:" +
          ms * 0.72 +
          "ms;animation-delay:" +
          ms * j * 0.052 +
          'ms"></span>';
    }
  }
  if (fx === "pass") {
    html +=
      '<div class="answerFX ' +
      fx +
      '" style="--ms:' +
      ms +
      'ms">' +
      portrait(g.ps[who]) +
      "<span>" +
      (a.tollFull?esc(a.text):brief(a.text.replace(name(g.ps[who]), ""))) +
      "</span></div>";
    el("seats").children[who].classList.add("answering");
  }
  if (fx === "recast" || fx === "drop") html += recastView(a, ms);
  if(a.armorBreakBy!=null || a.shieldBreak)html+=cannonBreak(a);
  if (fx === "start")
    html+='<strong class="turnCenter">对局开始 · '+(g.duo?avatar(g.boss)+' 先手':'执政官先手')+'</strong>';
  if(fx==="absorb")html+='<div class="damageNote">'+avatar(target)+(a.shieldBreak?" 破盾 −":" 护盾 −")+a.num+"</div>";
  if (fx === "hit")
    html += '<div class="damageNote">' + damageText(a) + "</div>";
  if(a.hero===96 && a.strikeNo && (fx==="slash"||a.hand==="杀")){
    const [sx,sy]=spots[who];
    html+='<b class="shotCount" style="left:'+sx+'px;top:'+(sy-85)+'px">第 '+a.strikeNo+' 枪</b>';
  }
  if(parallel63){
    if(quick){
      rememberPlay(a);
      if(fx!=="coin")sound(playCue(a));
      voiceEvent(a);
      dockSkill(panel);
    }
    const layer=document.createElement("div");
    layer.className="parallel63";
    if(fx==="ability" && el("targetLine").innerHTML)
      html+='<div class="replayArrow">'+el("targetLine").innerHTML+'</div>';
    layer.innerHTML=html;
    world.append(layer);
    const duration=fx==="coin"?Math.max(850,ms+140):Math.max(1050,1650/cfg.speed);
    timeGuidance(layer,duration);
    setTimeout(()=>layer.remove(),duration);
    auto(fx==="coin"?Math.round((who===0?45:230)/cfg.speed):0,()=>next());
    return;
  }
  if (quick) {
    if (el("targetLine").innerHTML)
      html +=
        '<div class="replayArrow">' + el("targetLine").innerHTML + "</div>";
    el("targetLine").innerHTML = "";
    if (!html && !a.card && !a.hand && fx !== "slash" && fx!=="equip" && a.text){
      el("notice").replaceChildren();
      html = '<div class="quickNote">' + rich(a.text) + "</div>";
    }
    enqueueVisual(
      a,
      html,
      fx==="heal"?ms:shortCue ? (Math.min(ms,910/cfg.speed)+(fx==="hit"&&a.num===1?115:0))*(a.lotusFollow ? .8 : 1) : cfg.speed===2.5 ? Math.max(310,ms) : a.hero===103 && a.skillName==="枪火谈判" ? 680 : fx==="block" && a.hand==="闪" && !panel ? Math.max(1350,Math.min(1850,ms)) : Math.max(1450, Math.min(ms, panel ? 3250 : a.card ? 1700 : 1950)),
    );
    const travel=landing644(a);
    if(travel){
      followPlay(a,travel);
      return;
    }
    // A quick event normally advances immediately and replaces the seat DOM.
    // Keep the damaged frame mounted through its last shake, within the hit cue.
    if(impact){
      a.impact=impact;
      const resume=()=>{
        if(input===a && a.impact===impact && !paused && !settling && page==="match"){
          delete a.impact;
          next();
        }
      };
      impact.finished.then(resume,resume);
    }else next();
    return;
  }
  if(fx==="bounty"){
    const layer=document.createElement("div");layer.className="parallel63 tail63";
    layer.innerHTML=html;world.append(layer);
    for(const motion of layer.getAnimations({subtree:true}))motion.playbackRate=cfg.speed/1.16;
    setTimeout(()=>layer.remove(),ms+100);
    auto((2110+Math.min(620,(a.qty-1)*95))*1.16/cfg.speed,()=>next());
    return;
  }
  floating.innerHTML = html;
  if(fx==="rescueGold"&&!a.goldSound){a.goldSound=true;purchaseSound()}
  if(a.onDock51){
    const show=a.onDock51;
    a.onDock51=null;
    const last=floating.querySelector(".dockSecret:last-of-type")||[...floating.querySelectorAll(".dockSecret")].at(-1);
    const arrival=last?.getAnimations().find(m=>m.animationName==="deliver");
    if(arrival){
      const end=arrival.effect.getComputedTiming().endTime;
      let done=false;
      const pulse=()=>{if(!done){done=true;show()}};
      const pulseTimer=setTimeout(pulse,Math.max(0,end-170-(arrival.currentTime||0)));
      arrival.finished.then(pulse,pulse).finally(()=>clearTimeout(pulseTimer));
    }else show();
  }
  const receiver = fx==="inspect" ? (a.success?target:who) : a.transfer?target:who;
  for(const card of floating.querySelectorAll(".dockSecret,.inspectCard:not(.localArrive)")){
    const counter=secretCounter(receiver);
    if(!counter)continue;
    const style=getComputedStyle(card);
    const end=parseFloat(style.getPropertyValue("--ms"))+(parseFloat(style.getPropertyValue("--lag"))||0);
    animate(counter, [{filter:"none"},{filter:"brightness(2) drop-shadow(0 0 9px #64eaff)"},{filter:"none"}],
      {delay:Math.max(0,end-155),duration:225});
  }
  if(fx==="recast" || a.armorBreakBy!=null){
    const origin=cardPoint(who,a.armorBreakBy!=null?"armor":"secret");
    shatter(floating.querySelector(".recastStage > div"),a,ms,cfg.eco,locationOf,origin,()=>input===a && !paused);
  }
  else if(a.origins?.some(Boolean)){
    const row=floating.querySelector(".recastStage > div");
    row.style.animation="none";
    [...row.children].forEach((n,i)=>{
      const [tx,ty,w]=locationOf(n);
      const [sx,sy,width]=a.origins[i]||[855,815,140];
      sound("moveCard");
      animate(n, [
        {translate:(sx-tx)+"px "+(sy-ty)+"px",scale:String(width/w)},
        {translate:"0px 0px",scale:"1",offset:.28},
        {translate:"0px 0px",scale:"1",opacity:1,offset:.8},
        {translate:"0px 64px",scale:".78",opacity:0}
      ],{duration:ms,fill:"both",easing:"cubic-bezier(.25,.08,.25,1)"});
    });
  }
  if(a.barrel){
    const played=el("ground")?.querySelector(".ago0:has(.barrelLabel)");
    const arrival=played?.getAnimations().find(anim=>anim.animationName==="fromOwner");
    ms=arrival?Math.max(0,arrival.effect.getTiming().duration-(arrival.currentTime||0)):(cfg.speed===1?912:cfg.speed===2.5?365:675);
  }
  if(fx==="roll")ms=cfg.speed===1?2090:cfg.speed===2.5?Math.round(2090/cfg.speed):1640;
  if(a.hireTargets)ms=Math.max(ms,Math.ceil(2370/Math.sqrt(cfg.speed))+44);
  timeGuidance(el("targetLine"),ms);
  const landingMotion=landing644(a);
  if(landingMotion){
    const layer=el("targetLine");
    if(layer.firstElementChild){
      const rays=document.createElement("div");
      rays.className="replayArrow";
      rays.append(layer.firstElementChild);
      world.append(rays);
      setTimeout(()=>rays.remove(),ms);
    }
    followPlay(a,landingMotion);
    return;
  }
  auto(fx==="mana" ? (who===0?0:Math.round(280/cfg.speed)) : settlementWait(floating,a,ms), () => {
    if (fx === "roll") rememberPlay(a);
    next();
  });
}

function rewind(timeout = false) {
  if (settling || !backtrack || paused) return;
  const { index, started: prev, limit: amount } = backtrack;
  const seconds = Math.max(0.05, amount - (performance.now() - prev) / 1000);
  loadGame(
    snapshot(journal.slice(0,index)), seconds,
  );
  if (timeout && input.kind === "action") next(input.auto);
}
function unarm(redraw = true) {
  clearDecision();
  world.querySelectorAll(".estimatedHit").forEach(n=>n.remove());
  armed = null;
  drag = null;
  tip.innerHTML = "";
  if (el("targetLine")) el("targetLine").innerHTML = "";
  if (redraw && page === "match") refresh(true);
}
function activate(i, pos = null) {
  if (!waiting || input?.kind !== "action") return;
  let op = input.opts[i];
  if (!op) return;
  if(me.hero===132 && op.action==="skill" && op.skill===1){
    unarm();
    takeoverPick=i;
    el("palms").classList.add("takeoverPick");
    el("palms").querySelectorAll(".secret .held").forEach((node,k)=>{
      if(M[me.m[k]?.id]?.type==="消耗品")node.classList.add("barrelReady");
    });
    offerDecision("恶意收购 · 选择一张消耗品",[]);
    return;
  }
  if (i===barrelAction())return beginBarrel();
  unarm(!op.targets);
  if (op.targets) {
    armed = { op, i, pos };
    refresh(true);

    if(op.hurricane)offerDecision("卢安娜的飓风 · 选择 1 至 "+Math.min(op.limit,op.targets.length)+" 名目标",[]);
  } else next(i);
}
function showHire(){
  const h=armed.hire;
  document.querySelectorAll(".seat").forEach(node=>{
    node.classList.toggle("pickedTarget",h.target===+node.dataset.seat||h.chosen.includes(+node.dataset.seat));
  });
  el("notice").innerHTML="";
  offerDecision('<span class="hire29">'+avatar(h.target)+'</span>'+(h.duel?' 选择武斗之约目标 ':' 选择被杀目标 ')+h.chosen.length+" / "+h.cap,h.chosen.length ? [
    ["确认",()=>{
      const op=armed.i, index=armed.op.targets.indexOf(h);
      if(h.duel)queuedSkillCard=armed.payment652;
      next(op);
      if(input.kind==="aim") next(index);
      if(h.duel && input.kind==="target")next(input.opts.findIndex(o=>o.target===h.chosen[0]));
        else if(input.kind==="multi") next(h.chosen.map(id=>input.opts.findIndex(o=>o.target===id)));
    }]
  ] : []);
}
function undoHire(){
  const h=armed.hire;
  if(h.chosen.length){h.chosen.pop();showHire();return}
  delete armed.hire;
  if(armed.resetOptions)return armed.resetOptions();
  accept=null;
  el("decision").innerHTML="";
  refresh(true);
}
function seatClick(j, committed = false) {
  if(armed?.hire){
    const h=armed.hire;
    if(!h.victims.includes(j))return targetWarning("该英雄不是合法目标");
    if(h.chosen.includes(j))h.chosen.splice(h.chosen.indexOf(j),1);
    else if(h.cap===1)h.chosen=[j];
    else if(h.chosen.length<h.cap)h.chosen.push(j);
    else return targetWarning("已达到目标上限");
    showHire();return;
  }
  if (armed) {
    if(!waiting || paused || input?.kind!=="action" || !isMine())return;
    let o = armed.op,
      idx = o.targets.findIndex((x) => x.target === j);
    if (idx < 0) {
      targetWarning("不满足距离或目标条件");
      return;
    }
    if(!committed && (o.action==="cast" && o.c?.id===72 || o.targets[idx].duel)){
      const h=o.targets[idx];
      if(h.victims?.length){
        h.chosen=[];
        armed.hire=h;
        refresh(true);
        showHire();
        return;
      }
      return targetWarning("没有可选的被杀目标");
    }
    if (!committed && o.multi) {
      const indices = (armed.targets ??= []);
      if (indices.includes(idx)) indices.splice(indices.indexOf(idx), 1);
      else if (indices.length < (o.limit || o.targets.length))
        indices.push(idx);
      else return targetWarning("已达到目标上限");
      if (!indices.length && armed.resetOptions){previewTargets(o,[]);return armed.resetOptions()}
      const ids = indices.map((i) => o.targets[i].target);

      document
        .querySelectorAll(".seat")
        .forEach((s) =>
          s.classList.toggle("pickedTarget", ids.includes(+s.dataset.seat)),
        );
      previewTargets(o,ids);
      offerDecision((o.hurricane?"飓风　"+ids.length+"/"+Math.min(o.limit,o.targets.length)+"　":o.c?"":brief(o.label)+"　")+ids.map(id=>avatar(id)).join(""), [
        [
          "确认",
          ids.length
            ? () => {
                const i = armed.i;
                next(i);
                if (input.kind === "multi") next(indices);
              }
            : null,
        ],
      ]);
      return;
    }
    if (!committed && !o.multi) {
      if(armed.selected===j && armed.resetOptions)return armed.resetOptions();
      armed.selected=j;
      previewTargets(o,[j]);
      document
        .querySelectorAll(".seat")
        .forEach((node) =>
          node.classList.toggle("pickedTarget", +node.dataset.seat === j),
        );
      offerDecision(
        brief(
          o.action==="cast" && o.c?.id === 32
            ? j === 0
              ? (me.hero===130?"免疫自伤":"受到 1 点伤害")+" · 永久强化"
              : (me.hero===130?"免疫自伤":"受到 1 点伤害")+" · 杀不计次数"
            : o.action==="asKill" ? "作杀" : o.c ? "" : o.label,
        ) +
          "　" +
          avatar(j),
        [["确认", () => seatClick(j, true)]],
      );
      return;
    }
    let i = armed.i;
    if(armed.barrelCard)queuedSkillCard=armed.barrelCard;
    next(i);
    if (input.kind === "aim") next(idx);
    else if (input.kind === "multi") {
      let k = input.opts.findIndex((o) => o.target === j);
      if (k >= 0) {
        picked = [k];
        updateSelection();
      }
    }
  } else if (
    isMine() &&
    ["target", "multi", "aim"].includes(input.kind) &&
    input.opts.some((o) => o.target === j)
  ) {
    let k = input.opts.findIndex((o) => o.target === j);
    if (input.kind === "multi") toggle(k);
    else if(input.title.startsWith("斩钢闪")&&!committed){
      document.querySelectorAll(".seat").forEach(n=>n.classList.toggle("pickedTarget",+n.dataset.seat===j));
      offerDecision("斩钢闪 → "+avatar(j),[["确认目标",()=>seatClick(j,true)],["放弃",()=>next(input.opts.findIndex(o=>o.target==null))]]);
    }
    else if(input.encore && !committed){
      document.querySelectorAll(".seat").forEach(n=>n.classList.toggle("pickedTarget",+n.dataset.seat===j));
      offerDecision("谢幕 · "+input.encore+" 点伤害 → "+avatar(j)+esc(name(g.ps[j])),[["确认目标",()=>seatClick(j,true)]]);
      input.auto=k;
    }
    else next(k);
  }
}
function toggle(i) {
  if (picked.includes(i)) picked = picked.filter((x) => x !== i);
  else {
    if((input.windHurricane||input.lotus) && picked.length>=input.max)return targetWarning("已达到目标上限");
    if (picked.length >= input.max) picked.shift();
    picked.push(i);
  }
  updateSelection();
}
function control(key, val) {
  switch (key) {
    case "sound":
      cfg.sound = !cfg.sound;
      soundOn(cfg);
      top();
      break;
    case "eco":
      cfg.eco=!cfg.eco;
      syncPowerClocks();
      top();notify(cfg.eco?"30 帧省电模式已开启":"省电模式已关闭");break;
    case "speed":
      cfg.speed = speeds[(speeds.indexOf(cfg.speed)+1) % speeds.length];
      syncSpeed43();
      break;
    case "full":
      if (document.fullscreenEnabled)
        (document.fullscreenElement
          ? document.exitFullscreen()
          : document.documentElement.requestFullscreen()
        ).catch(() => notify("可使用 F11 进入全屏"));
      else notify("可使用 F11 进入全屏");
      break;
    case "heroes":
    case "cards":
      filters = "全部";
      selected = 0;
      library(key === "heroes");
      break;
    case "filter":
      filters = JSON.parse(modal.dataset.types)[val];
      library(modal.classList.contains("heroes"));
      break;
    case "item":
      selected = val;
      modal
        .querySelectorAll(".tile")
        .forEach((t) =>
          t.classList.toggle("chosen", t.dataset.do === "item:" + val),
        );
      readCard();
      break;
    case "rules":
      rules();
      break;
    case "pause":
      pause();
      break;
    case "settings":
      settings();
      break;
    case "scenery":
      cfg.scenery=+val;
      setBackdrop();
      modal.querySelectorAll(".scenery button").forEach((b,i)=>b.setAttribute("aria-pressed",i===cfg.scenery));
      break;
    case "rate":
      cfg.speed = speeds[val];
      modal.querySelectorAll('[data-do^="rate:"]').forEach(b=>b.classList.toggle("selected",b.dataset.do==="rate:"+val));
      syncSpeed43();
      break;
    case "inspectPlay":
      if (input?.card) {
        open(
          heading("出牌详情") +
            '<div class="holdCard"><p>' +
            summary(input) +
            "</p>" +
            mystCard(input.card) +
            btn("close", "继续", "gold") +
            "</div>",
          "compact",
        );
      }
      break;
    case "log":
      open(
        heading("对局记录") +
          '<div class="records">' +
          (input?.fx === "roll" ? g.log.slice(1) : g.log)
            .map((t) => "<p>" + rich(t) + "</p>")
            .join("") +
          "</div>",
        "compact",
      );
      break;
    case "close":
      if (page === "finish") home();
      else close();
      break;
    case "home":
      home();
      break;
    case "start":
      primeMusic("draft");
      open('<section class="fanNotice"><h1>免责声明</h1><p>出于对英雄联盟的热爱，我们制作了《符文杀》。这是一款非官方粉丝作品，<b>免费供大家游玩，不以盈利为目的。</b></p><p>本作只为重温多年前的青春回忆，和个人娱乐。</p><p>相关商标、音乐和素材的权利归原权利人所有。我们尊重原作，无意侵犯他人权益。</p><aside><b>谨防受骗</b><br>如果你付费才玩到这款游戏，说明你已经受骗！</aside>'+btn("acceptNotice","我已阅读并确认","gold")+'</section>',"compact");
      break;
    case "format651":format651(val);break;
    case "acceptNotice":modes54();break;
    case "rank54":
      duoMode=val===1;
      if(read("warn54",false))rank54();
      else {
        open(heading("积分模式")+'<div class="warning54">每 10 局为一组，只保留最高的整组总分。首组未满 10 局时显示「待定」。训练模式不计分。</div><div class="rankActions">'+btn("enter54","继续","rank54")+btn("training54:"+Number(duoMode),"训练模式","train54")+'</div>',"compact");
        set("warn54",true);
      }
      break;
    case "out55":case "in55":transfer55(key==="out55");break;
    case "copy55":{
      const box=el("code55"),msg=el("status55");
      box.focus();box.select();
      msg.textContent="已选中，请手动复制";
      navigator.clipboard?.writeText(box.value).then(()=>msg.textContent="继承码已复制").catch(()=>{});
      break;
    }
    case "preview55":case "apply55":{
      const box=el("code55"),msg=el("status55");
      try{
        if(read(saveKey(true)))throw Error("请先完成本机积分对局");
        const code=box.value.trim();
        if(code.startsWith("DUO.")!==duoMode)throw Error("积分码与当前模式不匹配");
        const next=importPoints(duoMode?code.slice(4):code);
        if(key==="preview55"){
          box.readOnly=true;
          msg.textContent="本机 "+bestTen(ledger())+" → 导入 "+bestTen(next)+"（"+Object.keys(next.entries).length+" 局），将覆盖本机记录";
          modal.querySelector('[data-do="preview55"]').outerHTML=btn("apply55","确认替换","gold");
        }else{
          localStorage.setItem("fws.release.v1."+pointsKey(),JSON.stringify(next));
          rank54();notify("积分已继承");
        }
      }catch(e){msg.textContent=e.name==="Error"?e.message:"无法保存，请检查浏览器存储空间"}
      break;
    }
    case "return56":format651(Number(duoMode));break;
    case "enter54":rank54();break;
    case "go54":loadGame(null,null,true);break;
    case "continue54":loadGame(read(saveKey(true)));break;
    case "confirmQuick":
      open(heading("快速结算")+'<div class="lobby"><p>AI 将代打至终局，并按实际结果结算积分。</p>'+
        btn("quick54","确认结算","gold")+btn("pause","取消")+"</div>","compact");
      break;
    case "quick54":quick54();break;
    case "training54":
      duoMode=val===1;
      start();
      break;
    case "difficulty":
      cfg.level = val ? 2 : 0;
      modal.querySelectorAll('[data-do^="difficulty:"]').forEach((b,i)=>b.classList.toggle("selected",i===Number(val)));
      break;
    case "resume":
      loadGame(read(saveKey(false)));
      break;
    case "go":
      loadGame();
      break;
    case "draft":
      close(true);
      enterHeroes();
      break;
    case "directOK":
      submitDirect();
      break;
    case "lockGear":
      if (
        waiting &&
        isMine() &&
        ["rune", "spell"].includes(input.kind) &&
        loadout.spell != null &&
        loadout[input.kind] != null
      ) {
        loadout.locked = true;
        next(loadout[input.kind]);
      }
      break;
    case "prerune":
    case "prespell": {
      if (!me.hero) return;
      const k = key.slice(3);
      loadout[k] = loadout[k]===val?null:val;
      prep();
      el("confirmHero").innerHTML = draftCommit(input);
      storeGame();
      break;
    }
    case "draftPick": {
      if (!waiting || input?.kind !== "hero" || !isMine()) return;
      focusHero = val;
      document
        .querySelectorAll(".draftTiles button")
        .forEach((b) =>
          b.classList.toggle("lockedPick", +b.dataset.hover === val),
        );
      renderPreview63(val);
      prep();
      el("confirmHero").innerHTML = draftCommit(input);
      break;
    }
    case "lockHero": {
      const o = input.opts.findIndex((x) => x.val === val);
      if (o >= 0) next(o);
      break;
    }
    case "seat":
      seatClick(val);
      break;
    case "act":
      activate(val);
      break;
    case "deck":
    case "buy": {
      let ix = opt((o) => o.action === "buy");
      if (ix < 0) {
        notify(g.attr ? "消耗战，神秘牌已耗尽" : "当前无法购买神秘牌");
        break;
      }
      unarm();
      payment = [];
      showPayment();
      break;
    }
    case "passWard":
      if(waiting && isMine() && input.ward){
        const pass=input.opts.findIndex(o=>o.val===null);
        if(pass>=0)next(pass);
      }
      break;
    case "flashReply":
      if(waiting && isMine() && input.kind==="respond" && input.spellPrompt===2)next(0);
      break;
    case "activateBlade":
      if(waiting && !paused && bladeOffer(input)){
        input.bladeConfirmed=true;
        input.auto=input.def<input.opts.length-1?input.def:0;
        started=performance.now();
        resumeTask();
      }
      break;
    case "ans":
      if (waiting) next(val);
      break;
    case "toggle":
      if (waiting) toggle(val);
      break;
    case "confirm":
      if (picked.length >= input.min) next([...picked]);
      break;
    case "rewind":
      rewind();
      break;
    case "cancel":
      unarm();
      break;
  }
  set("cfg", cfg);
}
document.addEventListener("input", (e) => {
  let k = e.target.dataset.opt;
  if (k) {
    cfg[k] = +e.target.value;
    soundOn(cfg);
    e.target.nextElementSibling.textContent = cfg[k];
    set("cfg", cfg);
  }
});
function steelIndex(b) {
  return [...document.querySelectorAll(".steel .leaf")].indexOf(
    b.closest(".leaf"),
  );
}
let suppressDragClick = false;
function suppressReleaseClick(){
  suppressDragClick=true;
  setTimeout(()=>{suppressDragClick=false},0);
}
document.addEventListener("click", (e) => {
  if(suppressDragClick){suppressDragClick=false;return;}
  if(e.target.closest(".leaf")&&!paused)sound("touchCard");
  const pick = el("prompt")?.querySelector(".pickStage");
  if (pick && !modal.children.length) {
    const target = e.target.closest("[data-do]");
    if (target && pick.contains(target)) {
      const [cmd, id] = target.dataset.do.split(":");
      tip.innerHTML = "";
      sound(cmd==="pickCard"?"touchCard":"click");
      pickAction(cmd, +id);
      return;
    }
    if (!target && !pick.classList.contains("peekMode"))
      pickAction("clearPick", 0);
    if (!target?.closest("#top")) return;
  }
  if (!paused && !modal.children.length && directMode()) {
    const leaf = e.target.closest("[data-direct]");
    if (leaf) return directTap(+leaf.dataset.direct);
    if (e.target.closest(".leaf")) return;
  }
  if (payment && !paused && waiting && !modal.children.length) {
    const leaf = e.target.closest(".steel .leaf");
    if (leaf) {
      const i = [...document.querySelectorAll(".steel .leaf")].indexOf(leaf);
      if (i < 0 || i >= me.hand.length) return;
      if (payment.includes(i)) payment = payment.filter((k) => k !== i);
      else if (
        input.opts.some((o) => o.action === "buy" && o.n > payment.length)
      )
        payment.push(i);
      else return notify("已达到本次购买上限");
      sound("click");
      if (payment.length) showPayment();
      else unarm();
      return;
    }
  }
  let b = e.target.closest("[data-do]");
  if (
    !b &&
    page === "match" &&
    waiting &&
    !paused &&
    !modal.children.length &&
    !e.target.closest("button,.leaf,.seat,#top")
  ) {
    if (directMode()) {
      picked = [];
      directPanel();
    } else if (input.kind === "multi") {
      picked = [];
      updateSelection();
    } else unarm();
    return;
  }
  if (
    !b ||
    b.disabled ||
    (modal.children.length && !b.closest("#layer") && b.closest("#content"))
  )
    return;
  soundOn(cfg);
  if(!b.closest(".leaf"))sound("click");
  tip.innerHTML = "";
  let [key, v] = b.dataset.do.split(":");
  document.getElementById("noteMenu")?.remove();
  const leaf = b.closest(".leaf");
  if (
    leaf &&
    key !== "chooseSecret" &&
    (leaf.classList.contains("chosenLeaf") || b.classList.contains("aimed"))
  ) {
    unarm();
    return;
  }
  if(key==="act" && input?.kind==="action" && +v===barrelAction()){
    if(choosingBarrel || armed?.barrelCard)unarm();
    else beginBarrel();
    return;
  }
  if(key==="act"&&b.classList.contains("ability")&&input?.opts?.[+v]?.action==="skill"){
    if(armed?.i===+v)return unarm();
    const op=input.opts[+v];
    if(op.targets)activate(+v);
    else {unarm();offerDecision(op.label,[["发动",()=>activate(+v)]])}
    return;
  }
  if (key === "act" && input?.opts?.[+v]?.action === "clear") {
    unarm();
    const index = me.hand.includes("杀")
      ? me.hand.indexOf("杀")
      : me.hand.indexOf("万能");
    if (index < 0) return;
    el("palms")
      .querySelectorAll(".steel .leaf")
      [index]?.classList.add("chosenLeaf");
    offerDecision("使用杀清除火药桶", [["确认", () => next(+v)]]);
    return;
  }
  if (key === "payHand") {
    unarm();
    payment = [+v];
    showPayment();
    return;
  }
  if (key === "payArmed") {
    const pos = armed?.pos;
    if (pos >= 0) {
      unarm();
      payment = [pos];
      showPayment();
    }
    return;
  }
  if (key === "note") {
    openNotes(+v);
    return;
  }
  if (key === "mark") {
    const j = Math.floor(+v / 10);
    if(j===g.boss || !canNote(+v%10))return;
    notes[j] = +v % 10;
    el("noteMenu")?.remove();
    storeGame();
    const node = document.querySelector('[data-do="note:' + j + '"]');
    if(node){
      node.outerHTML=noteButton(j);
      flashSigns632(el("seats"),g.ps.map(p=>p.id===j));
    }
    return;
  }
  if (
    key === "act" &&
    ["slash", "asKill", "virtual"].includes(input?.opts?.[+v]?.action)
  ) {
    const idx = steelIndex(b);
    if (idx >= 0 && opt((o) => o.action === "buy") >= 0) {
      unarm();
      payment = [idx];
      showPayment();
      return;
    }
    activate(+v, idx);
    return;
  }
  if (key === "commit") {
    accept?.(+v);
    return;
  }
  if (key === "dismiss") {
    if (armed) {
      unarm();
      return;
    }
    clearDecision();
    return;
  }
  if (key === "chooseSecret") {
    chooseSecret(+v);
    return;
  }
  if (
    key === "act" &&
    (b.closest(".leaf") || b.classList.contains("spellbtn"))
  ) {
    unarm();
    if (b.classList.contains("spellbtn") && input.opts?.[+v]?.targets) {
      activate(+v);
      return;
    }
    b.closest(".leaf")?.classList.add("chosenLeaf");
    if(b.classList.contains("spellbtn") && me.s===2){
      offerDecision("主动闪现 · 下一张牌或伤害技能无视距离", [["确认使用",()=>activate(+v)]]);
      return;
    }
    offerDecision(input.opts[+v].c?"":input.opts[+v].label, [
      [b.classList.contains("spellbtn") ? "✓" : "确认", () => activate(+v)],
    ]);
    return;
  }
  if (
    key === "ans" &&
    page === "match" &&
    (b.hasAttribute("data-reply") ||
      input.opts?.[+v]?.back ||
      input.opts?.[+v]?.card ||
      input.opts?.[+v]?.hand)
  ) {
    clearDecision();
    b.closest(".leaf")?.classList.add("chosenLeaf");
    confirmReply53(+v);
    return;
  }
  if (key !== "seat") clearDecision();
  control(key, +v);
});
function confirmReply53(i){
  const o=input.opts[i];
  const converted=me.hero===95 && o.card && ["杀","闪"].includes(input.requested);
  offerDecision(replyHint(input)||(o.card?"":o.label),[[converted?"作"+input.requested:"确认",()=>next(i)]]);
}
function at(e) {
  let r = world.getBoundingClientRect();
  return boardPoint(r,zoom,rotated,e.clientX,e.clientY);
}
document.addEventListener("pointerdown", (e) => {
  if (payment || directMode()) return;
  if (e.button === 0 && !paused && waiting && answering()) {
    const b = e.target.closest("[data-reply]");
    if (b) replyDrag = { b, i: +b.dataset.reply, start: at(e) };
    return;
  }
  if (e.button !== 0 || paused || !waiting || input?.kind !== "action") return;
  let b = e.target.closest("[data-op]");
  if (b && input.opts[b.dataset.op]?.targets)
    drag = {
      id: +b.dataset.op,
      pos: steelIndex(b),
      x: e.clientX,
      y: e.clientY,
    };
});
document.addEventListener("pointerup", (e) => {
  if (replyDrag) {
    const d = replyDrag;
    replyDrag = null;
    if (d.moved) {
      suppressReleaseClick();
      el("targetLine").innerHTML = "";
      if (answering() && !paused && at(e)[1] < d.start[1] - 50){
        if(me.hero===95&&input.opts[d.i]?.card&&input.requested)confirmReply53(d.i);
        else offerDecision(input.opts[d.i].label, [["确认打出", () => next(d.i)]]);
      }
    }
    return;
  }
  if (!drag) return;
  let a = drag;
  drag = null;
  if (!a.moved) return;
  suppressReleaseClick();
  let [x, y] = at(e),
    j = spots.findIndex(([sx, sy]) => Math.hypot(x - sx, y - sy + 70) < 100);
  if (j >= 0) seatClick(j);
  else unarm();
});
let prevTip, lastHoverFrame = 0;
document.addEventListener("pointermove", (e) => {
  if (!replyDrag && !drag && e.pointerType==="touch") return;
  if (replyDrag && answering() && !paused) {
    if (cfg.eco && replyDrag.moved && e.timeStamp - replyDrag.lastFrame < 1000/30) return;
    replyDrag.lastFrame = e.timeStamp;
    const [x,y] = at(e);
    if (Math.hypot(x - replyDrag.start[0], y - replyDrag.start[1]) > 10)
      replyDrag.moved = true;
    if (replyDrag.moved) {
      if (!replyDrag.preview) {
        const preview=replyDrag.preview=document.createElement("div");
        preview.style.cssText="position:absolute;width:145px;height:206px;left:-72px;top:-102px";
        preview.innerHTML=replyDrag.b.innerHTML;
        el("targetLine").replaceChildren(preview);
      }
      replyDrag.preview.style.transform="translate("+x+"px,"+y+"px)";
    }
    return;
  }
  if (drag && Math.hypot(drag.x - e.clientX, drag.y - e.clientY) > 7) {
    if (!drag.moved) {
      let d = drag;
      d.moved = true;
      const c=input.opts[d.id]?.c;
      if(c && me.m.includes(c))secretOptions([me.m.indexOf(c)],d.id);
      else activate(d.id, d.pos);
      drag = d;
    }

    return;
  }

  if(e.pointerType!=="touch"){
    if (cfg.eco && e.timeStamp-lastHoverFrame < 1000/30 && prevTip && prevTip.contains(e.target)) return;
    lastHoverFrame = e.timeStamp;
    showInfo57(e);
  }
});
function showInfo57(e){
  if(page==="draft" && prevTip && prevTip.contains(e.target) && prevTip.dataset.hover)return;
  if(e.target.closest(".fan.steel")){if(tip.firstChild)tip.replaceChildren();prevTip=null;return}
  let b = e.target.closest("[data-info],[data-card],[data-hint],[data-hover]");
  if (b?.closest("#history button[data-card]"))
    b = b.closest("#history button[data-card]");
  if (!b) {
    if(tip.firstChild)tip.replaceChildren();
    prevTip = null;
    return;
  }
  const known=b.dataset.info!=null && g?.ps[b.dataset.info];
  if(known && known.id!==0 && !known.dead && viewable(known)){
    const key=[known.id,...known.hand,...known.m.map(c=>[c.uid,c.id,c.color].join("."))].join("/");
    if(!tip.firstElementChild || tip.firstElementChild.dataset.key!==key){
    const n=known.hand.length+known.m.length;
    const split=n>6&&known.hand.length&&known.m.length; const cols=Math.min(6,Math.max(1,split?Math.max(known.hand.length,known.m.length):n));
    const unit=Math.min(102, Math.floor(620/Math.max(1,(split?Math.ceil(known.m.length/cols)+1:Math.ceil(n/cols)))/1.42));
    const row=arr=>'<div class="intelRow">'+arr.map(html=>'<div class="intelCard">'+html+'</div>').join("")+'</div>';
    const cards=split?row(known.m.map(smallCard))+row(known.hand.map(handHTML)):n?row([...known.m.map(smallCard),...known.hand.map(handHTML)]):"";
      tip.innerHTML='<section class="intel62" style="--cols:'+cols+';--unit:'+unit+'px"><header>'+esc(name(known))+
        '<span>'+(known.scout===0?"敏锐感知":"窃听")+'</span></header><div>'+
        (cards||'<span class="empty62">∅</span>')+'</div></section>';
      tip.firstElementChild.dataset.key=key;
    }
    prevTip=null;
    const box=tip.firstElementChild, w=box.offsetWidth, h=box.offsetHeight;
    const seat=b.closest(".seat")?.querySelector(".standFrame")||b;
    const [cx,cy,sw]=locationOf(seat);
    const left=cx<800?cx+sw/2+18:cx-sw/2-w-18;
    tip.style.left=Math.max(8,Math.min(1592-w,left))+"px";
    tip.style.top=Math.max(8,Math.min(892-h,cy-h/2))+"px";
    return;
  }
  if (b.dataset.hover && el("selected")) {
    if(e.pointerType==="mouse" && prevTip!==b && !focusHero && !me.hero){
      clearTimeout(renderPreview63.timer);
      renderPreview63.timer=setTimeout(()=>{
        if(page==="draft" && input?.kind==="hero" && !focusHero && !me.hero &&
           b.isConnected && b.matches(":hover"))renderPreview63(+b.dataset.hover);
      },105);
    }
    prevTip = b;
    return;
  }
  const [x,y]=at(e);
  if (prevTip === b && tip.firstChild && b.closest("#history")) return;
  if (b !== prevTip || !tip.firstChild) {
    prevTip = b;
    if (b.dataset.info) {
      let p = g.ps[b.dataset.info];
      const h = H[p.hero];
      tip.innerHTML = textTip(
        h.title + " · " + h.n,
        h.skills
          .map(
            ([n, k, d]) =>
              "<p><b>" +
              esc(n) +
              (k ? " · " + esc(k) : "") +
              (k === "大招" ? (p.ult ? "　已用" : "　可用") : "") +
              "</b><br>" +
              esc(d) +
              "</p>",
          )
          .join(""),
      );
    } else if (b.dataset.card) {
      let [id, , faded, forge] = b.dataset.card.split("_");
      const m = M[id];
      tip.innerHTML = textTip(
        m.n + " · " + m.type,
        (m.atk
          ? "伤害 " +
            m.atk +
            forgePlus({forge},"攻") +
            "　距离 " +
            m.range +
            forgePlus({forge},"距") +
            "<br>"
          : "") +
          brief(m.text) +
          (+faded ? "<br>保护已消耗" : ""),
      );
      if (+id === 68 && !me?.weapon && b.closest(".fan.secret"))
        tip.innerHTML += '<div class="infobox">未装备武器，可重铸。</div>';
    } else {
      const [n, ...d] = String(b.dataset.hint || "").split(" · ");
      tip.innerHTML = d.length
        ? textTip(n, esc(d.join(" · ")))
        : textTip("", brief(n));
    }
  }
  tip.style.left = (x < 805 ? x + 22 : x - 340) + "px";
  if (b.closest(".fan.secret")) {
    tip.style.left=Math.max(12,Math.min(1580-tip.offsetWidth,x+32))+"px";
    tip.style.top=Math.max(12,Math.min(882-tip.offsetHeight,y-tip.offsetHeight*.6))+"px";
    return;
  }
  tip.style.top =
    Math.max(8, Math.min(892 - tip.offsetHeight, y - tip.offsetHeight * 0.6)) +
    "px";
}
// A stationary hold previews existing hover descriptions. Moving hands control back to drag.
let finger57=null,blockTap57=0;
function release57(e){
  if(!finger57||finger57.id!==e.pointerId)return;
  clearTimeout(finger57.timer);
  if(finger57.held||finger57.scrolled){
    blockTap57=performance.now()+450;
    tip.replaceChildren();prevTip=null;
  }
  finger57=null;
}
document.addEventListener("pointerdown",e=>{
  if(e.pointerType!=="touch"||!e.isPrimary)return;
  blockTap57=0;
  if(e.target.closest("input,textarea"))return;
  let list=e.target;
  while(list&&list!==world&&!(list.scrollHeight>list.clientHeight+2&&/auto|scroll/.test(getComputedStyle(list).overflowY)))list=list.parentElement;
  const f=finger57={id:e.pointerId,x:e.clientX,y:e.clientY,list:list===world?null:list};
  if(!e.target.closest("[data-hint],[data-info],[data-card]")||e.target.closest(".fan.steel"))return;
  f.timer=setTimeout(()=>{
    if(f!==finger57||!e.target.isConnected)return;
    showInfo57(e);
    if(tip.childElementCount){f.held=true;drag=replyDrag=null}
  },390);
},true);
document.addEventListener("pointermove",e=>{
  const f=finger57;
  if(!f||f.id!==e.pointerId)return;
  if(f.held){e.stopImmediatePropagation();return}
  if(!f.scrolled&&Math.hypot(e.clientX-f.x,e.clientY-f.y)<8){e.stopImmediatePropagation();return}
  clearTimeout(f.timer);
  if(f.list && rotated){
    if (cfg.eco && f.scrolled && e.timeStamp-f.lastFrame < 1000/30){e.stopImmediatePropagation();return}
    f.scrolled=true;f.lastFrame=e.timeStamp;
    f.list.scrollTop+=(e.clientX-f.x)/zoom;f.x=e.clientX;
    e.stopImmediatePropagation();
  }
},true);
for(const type of ["pointercancel","pointerup"])document.addEventListener(type,release57,true);
document.addEventListener("click",e=>{
  if(performance.now()<blockTap57){e.preventDefault();e.stopImmediatePropagation();blockTap57=0}
},true);
document.addEventListener("pointercancel", () => {
  if (replyDrag) {
    replyDrag = null;
    el("targetLine").innerHTML = "";
  }
  if (drag) unarm();
});
function cancel() {
  if(settling)return;
  if (!paused && el("prompt")?.querySelector(".pickStage")) {
    pickAction("peek", 0);
    return;
  }
  if (directMode() && picked.length) {
    picked = [];
    directPanel();
    return;
  }
  if (!paused && armed?.hire) return undoHire();
  if (payment) return clearDecision();
  if (accept && !paused) return armed ? unarm() : clearDecision();
  if (modal.children.length) {
    if (modal.querySelector('[data-do="close"]')) control("close");
    return;
  }
  if(page==="rank"){format651(Number(duoMode));return}
  if(page==="modes"){modes54();return}
  if(page==="formats"){home();return}
  if (backtrack) {
    rewind();
    return;
  }
  if (armed) {
    unarm();
    return;
  }
  if (input?.kind === "action" && page === "match") pause();
}
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape") cancel();
});
document.addEventListener("contextmenu", (e) => {
  if(e.target.closest("textarea,input"))return;
  e.preventDefault();
  if(e.pointerType==="touch"||finger57)return;
  if (paused) return;
  if (el("prompt")?.querySelector(".pickStage")) {
    pickAction("peek", 0);
    return;
  }
  if (directMode() && picked.length) {
    picked = [];
    directPanel();
    return;
  }
  if (armed?.hire) return undoHire();
  if (accept) return armed ? unarm() : clearDecision();
  if (replyDrag) {
    replyDrag = null;
    el("targetLine").innerHTML = "";
  }
  if (backtrack) rewind();
  else if (armed) unarm();
  else if (picked.length) {
    picked = [];
    updateSelection();
  }
});
document.addEventListener("visibilitychange", () => {
  if (!settling && document.hidden && page === "match" && !paused) pause();
});
addEventListener("pagehide", storeGame);
el("fx").innerHTML = Array.from(
  { length: 78 },
  (_, i) =>
    '<i style="left:' +
    Math.random() * 100 +
    "%;top:" +
    Math.random() * 100 +
    "%;--s:" +
    (1 + Math.random() * 5) +
    "px;--t:" +
    (3 + Math.random() * 6) +
    "s;--d:-" +
    Math.random() * 7 +
    's"></i>',
).join("");
home();
for(const type of ["pointerdown","keydown","touchend"])document.addEventListener(type,()=>soundOn(cfg),{once:true,passive:true});

// Keep the source outside the gesture stage, including between rounds and rerolls.
function showJudgment(a) {
  const title = a.why.split(" ")[0];
  const owner = g.ps[a.secondRoll ? a.opponent : a.who];
  const hero = H[owner.hero];
  const card = Object.values(M).find(c => c.n === title);
  const skill = hero.skills.findIndex(row => row[0] === title);
  const key = owner.id + "/" + owner.hero + "/" + a.why;
  const previous = el("judgmentInfo");
  if (previous?.dataset.source === key) return;
  previous?.remove();
  if (!card && skill < 0) return;

  const panel = document.createElement("aside");
  panel.id = "judgmentInfo";
  panel.dataset.source = key;
  const label = card ? "神秘牌 · " + card.type : hero.n + " · " + (skill+1) + " 号技能";
  const art = card ? crop(card.id) : portrait(owner);
  const rule = card ? card.text : hero.skills[skill][2];
  const opponent = g.ps[a.kind === "rps" ? (a.secondRoll ? a.who : a.opponent) : a.target];
  const players = hero.n + "  对  " + H[opponent.hero].n;
  panel.innerHTML = '<header>'+art+'<div><small>'+esc(label)+'</small><strong>'+esc(title)+'</strong></div></header>'+
    '<p>'+esc(rule)+'</p><footer>'+esc(players)+(title==="傲慢赌徒"?"<br>"+esc(a.why.slice(title.length).trim()):"")+'</footer>';
  world.append(panel);
}

// Retain the same three gesture nodes through both secret decisions and the reveal.
function signChoices42(a,spectator=false){
  if(el("signs42"))return;
  const stage=document.createElement("section");
  stage.id="signs42";
  const source=a.secondRoll?a.opponent:a.who;
  const other=a.kind==="rps"?(a.secondRoll?a.who:a.opponent):a.target;
  const pair=duelSeats({who:source,target:other},g);
  const north=pair.north.id,south=pair.south.id;
  const player=(side,id)=>'<div class="duelist42 '+side+'">'+avatar(id)+'<b>'+esc(name(g.ps[id]))+'</b></div>';
  stage.innerHTML=player("north42",north)+player("south42",south)+'<div class="answer42"></div>'+
    '<div class="result42">'+(spectator?"等待双方选择":"选择手势")+'</div>'+
    '<div class="choices42">'+(spectator?"":gestures.map((t,i)=>'<button data-do="ans:'+i+'" aria-label="'+t+'">'+handSign(i)+'</button>').join(""))+'</div>';
  world.append(stage);
}
function revealSigns42(a){
  const {north,south,result}=duelSeats(a,g);
  if(!el("signs42"))signChoices42({...a,opponent:north.id},south.id!==0);
  const stage=el("signs42");
  if(stage.inert)return;
  stage.inert=true;
  const row=stage.querySelector(".choices42"),selected=row.children[south.play];
  const opponent=stage.querySelector(".answer42");
  opponent.innerHTML=handSign(north.play,true);
  const fade=[{opacity:0},{opacity:1}];
  animate(opponent, fade,{duration:315,fill:"both"});
  if(selected){
    const dx=800-locationOf(selected)[0];
    for(const b of row.children){
      if(b!==selected)animate(b, [{opacity:1},{opacity:0}],{duration:Math.abs(dx)>5?105:275,fill:"both"});
      else animate(b, [{translate:"0 0"},{translate:dx+"px 0"}],{duration:375,fill:"both",easing:"cubic-bezier(.42,0,.2,1)"});
    }
  }else{
    row.innerHTML='<div>'+handSign(south.play)+'</div>';
    animate(row, fade,{duration:315});
  }
  const line=stage.querySelector(".result42");
  line.innerHTML=!result?"平局":south.id===0?(result>0?"你赢了":"对手胜出"):avatar(result>0?south.id:north.id)+" 胜";
  if(a.why?.startsWith("傲慢赌徒")){
    const pts=a.why.match(/\d+/g).slice(0,2).map(Number);
    if(south.id===a.target)pts.reverse();
    line.innerHTML+="　"+avatar(south.id)+" "+(pts[0]+Number(result>0))+" ∶ "+(pts[1]+Number(result<0))+" "+avatar(north.id);
  }
  animate(line, fade,{duration:190,delay:325,fill:"both"});
  const cue=south.id===0 && result ? (result>0?"correct":"wrong") : "clap";
  setTimeout(()=>{if(input===a&&!paused && stage.isConnected)sound(cue)},325);
}
