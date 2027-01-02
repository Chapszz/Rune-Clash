// Capabilities inform projections only. The engine always supplies legal skills and applies effects.
const profiles = {
  130:{skill:"shadow",scythe:true},
  131:{skill:"valor",eagle:true},
  132:{skill:"takeover",chem:true},
  133:{punch:true},
  134:{plasma:true},
  135:{berserker:true},
  87: {
    once: true,
    skill: 'copy'
  },
  88: {
    drain: true
  },
  89: {
    skill: 'light'
  },
  90: {
    actionDraw: true,
    skill: 'blade',
    killReset: true
  },
  91: {
    skill: 'reveal'
  },
  92: {
    ammoFromSecrets: true,
    skill: 'reload',
    killReset: true
  },
  93: {
    second: true,
    skill: 'spirit'
  },
  94: {
    guard: true,
    strong: true,
    royal: true
  },
  95: {
    convert: true,
    skill: 'guard'
  },
  96: {
    fourth: 'song',
    duelImmune: true
  },
  98: {
    stealth: true
  },
  99: {
    fourth: 'double',
    skill: 'blood'
  },
  100: {
    skill: 'stasis'
  },
  101: {
    contract: true,
    skill: 'requiem'
  },
  102: {
    reach: 2,
    skill: 'wall'
  },
  103: {
    skill: 'barrel'
  },
  104: {
    skill: 'crash'
  },
  105: {
    blackImmune: true,
    claim: true
  },
  106: {
    allRunes: true
  },
  108: {
    refill: true,
    stealImmune: true
  },
  109: {
    reroll: true
  },
  110: {
    recycle: true,
    fatigueImmune: true
  },
  111: {
    beam: true
  },
  120: {
    wind: true
  }
};
const plain = Object.freeze({});
for (const p of Object.values(profiles)) Object.freeze(p);

export function profile(id) {
  return profiles[id] || plain;
}

export function strikeStats(s, v) {
  const h = v.self.h,
    fourth = !!h.fourth && s.cycle === 3;
  return {
    damage: s.attack + Number(!!v.self.valor && !!h.eagle) + s.power + Number(v.self.lit) + Number(!!h.wind && v.self.ult) + Number(!!h.second && s.shots%2 === 1) + Number(fourth) + Number(fourth && h.fourth === 'song'),
    need: s.twin || fourth && h.fourth === 'double' ? 2 : 1,
    pierce: h.plasma || s.weapon === 24 || h.wind && v.self.ult,
    song: fourth && h.fourth === 'song'
  };
}

export function skillIntent(self, skill) {
  return self.h.skill === 'barrel' && skill === 1 ? 'orange' : self.h.beam ? 'heal' : self.h.skill;
}

export function restoreOnHit(v, spell, weapon, dealt = 1) {
  const p = v.self;
  if (p.ignited) return 0;
  return Number(!!p.h.drain) + Number(!!(spell && p.h.beam)) + (weapon === 61 ? dealt : 0);
}
