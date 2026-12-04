export const KULT = {};

KULT.tokenRulerColors = {
  walk: 0xa0e6aa,
  run: 0xfcf46d,
  beyond: 0x933536,
};

KULT.resourceColors = {
  endurance: 0x5ef6ff,
};

KULT.effectQualities = {
  0: "KULT.Term.VeryPoor",
  1: "KULT.Term.Acceptable",
  5: "KULT.Term.Normal",
  16: "KULT.Term.Good",
  21: "KULT.Term.VeryGood",
  26: "KULT.Term.Extraordinary",
  30: "KULT.Term.Outstanding",
};

KULT.abilities = {
  agl: { long: "KULT.Ability.agl.long", abbr: "KULT.Ability.agl.abbr" },
  str: { long: "KULT.Ability.str.long", abbr: "KULT.Ability.str.abbr" },
  con: { long: "KULT.Ability.con.long", abbr: "KULT.Ability.con.abbr" },
  com: { long: "KULT.Ability.com.long", abbr: "KULT.Ability.com.abbr" },
  ego: { long: "KULT.Ability.ego.long", abbr: "KULT.Ability.ego.abbr" },
  per: { long: "KULT.Ability.per.long", abbr: "KULT.Ability.per.abbr" },
  cha: { long: "KULT.Ability.cha.long", abbr: "KULT.Ability.cha.abbr" },
  edu: { long: "KULT.Ability.edu.long", abbr: "KULT.Ability.edu.abbr" },
};

KULT.abilitiesLong = Object.fromEntries(
  Object.entries(KULT.abilities).map(([k, v]) => [k, v.long])
);

KULT.woundTypes = ["scr", "lw", "sw", "fw", "ld", "md", "sd", "dd"];

KULT.damageBonus = {
  3: -3,
  7: -2,
  11: -1,
  15: 0,
  21: 1,
  25: 2,
  29: 3,
  33: 4,
  41: 5,
  47: 6,
  55: 7,
};

KULT.damageCapacity = [
  {
    scr: 3,
    lw: 2,
    sw: 2
  },
  {
    scr: 4,
    lw: 3,
    sw: 2
  },
  {
    scr: 4,
    lw: 3,
    sw: 3
  },
  {
    scr: 5,
    lw: 4,
    sw: 3
  },
  {
    scr: 6,
    lw: 5,
    sw: 3
  },
  {
    scr: 7,
    lw: 6,
    sw: 4
  },
];

KULT.conditionBpms = {
  none: 60,
  scr: 100,
  lw: 130,
  sw: 170,
  fw: 0,
};

KULT.conditionStates = {
  none: {
    name: "KULT.Term.None",
    bpm: 60, color: "#5cdb5c",
    secondary: "none",
    noise: 0.015, wander: 0, erratic: 0.5, label: "KULT.Term.Fine" 
  },
  scr: {
    name: "KULT.Term.Scratch",
    bpm: 90, color: "#d6d65b",
    secondary: "none",
    entangled: "KULT.Message.ScrEntangled",
    grappled: "KULT.Message.ScrGrappled",
    noise: 0.03, wander: 0, erratic: 1.5, label: "KULT.Term.Warning" 
  },
  lw: {
    name: "KULT.Term.LightWound",
    bpm: 120, color: "#d98a52",
    secondary: "scr",
    consequences: "KULT.Message.LwConsequences",
    entangled: "KULT.Message.LwEntangled",
    grappled: "KULT.Message.LwGrappled",
    noise: 0.08, wander: 1, erratic: 3.0, label: "KULT.Term.Caution" 
  },
  sw: {
    name: "KULT.Term.SeriousWound",
    bpm: 160, color: "#cc4e4e",
    secondary: "lw",
    consequences: "KULT.Message.SwConsequences",
    entangled: "KULT.Message.SwEntangled",
    grappled: "KULT.Message.SwGrappled",
    noise: 0.18, wander: 2, erratic: 7.0, label: "KULT.Term.Danger" 
  },
  fw: {
    name: "KULT.Term.FatalWound",
    bpm: 0, color: "#4a4a4a",
    secondary: "sw",
    entangled: "KULT.Message.FwEntangled",
    grappled: "KULT.Message.FwGrappled",
    noise: 0.005, wander: 0, erratic: 0, label: "KULT.Term.Dead" 
  },
  ld: {
    name: "KULT.Term.LightDamage",
    secondary: "none",
    creature: "sw",
    creatureNumber: 1,
  },
  md: {
    name: "KULT.Term.MediumDamage",
    secondary: "ld",
    creature: "fw",
    creatureNumber: 1,
  },
  sd: {
    name: "KULT.Term.HeavyDamage",
    secondary: "md",
    creature: "fw",
    creatureNumber: 3,
  },
  dd: {
    name: "KULT.Term.Destroyed",
    secondary: "sd",
    creature: "fw",
    creatureNumber: 5,
  },
};

KULT.skillCategories = {
  basic: "KULT.Term.Basic",
  general: "KULT.Term.General",
  ma: "KULT.Term.MartialArts",
  magic: "KULT.Term.Magic",
};

KULT.skillBases = {
  agl: "KULT.Term.AgilityBased",
  str: "KULT.Term.StrengthBased",
  con: "KULT.Term.ConstitutionBased",
  ego: "KULT.Term.EgoBased",
  cha: "KULT.Term.CharismaBased",
  per: "KULT.Term.PerceptionBased",
  none: "KULT.Term.WithoutBase",
  edu: "KULT.Term.AcademicSkills",
};

KULT.maExpertises = {
  student: { name: "KULT.Term.Student", damageBonus: 1, cost: 20 },
  instructor: { name: "KULT.Term.Instructor", damageBonus: 3, cost: 30 },
  master: { name: "KULT.Term.Master", damageBonus: 5, cost: 50 },
  grandmaster: { name: "KULT.Term.Grandmaster", damageBonus: 10, cost: 75 },
};
KULT.maExpertisesList = Object.fromEntries(
  Object.entries(KULT.maExpertises).map(([k, v]) => [k, v.name])
);

KULT.magicalImplements = {
  sword: "KULT.Term.Sword",
  staff: "KULT.Term.Staff",
  chalice: "KULT.Term.Chalice",
  crown: "KULT.Term.Crown",
  ring: "KULT.Term.Ring",
};

KULT.magicCostMultiplier = {
  1: 2,
  6: 1.5,
  9: 1,
  13: 0.9,
  17: 0.75,
  21: 0.5,
  26: 0.25,
  31: 0.10,
};

KULT.livingStandards = {
  1: {
    category: "KULT.Term.Destitute",
    income: "$300",
    net: "$200",
    savings: "KULT.Term.None",
    credit: "KULT.Term.None",
    home: "KULT.Term.Homeless",
  },
  2: {
    category: "KULT.Term.Poor",
    income: "$700",
    net: "$400",
    savings: "KULT.Term.None",
    credit: "KULT.Term.None",
    home: "KULT.Term.PublicHousingShare",
  },
  3: {
    category: "KULT.Term.LowIncome",
    income: "$900",
    net: "$550",
    savings: "KULT.Term.None",
    credit: "$2,000",
    home: "KULT.Term.SmallRentedApartment",
  },
  4: {
    category: "KULT.Term.LowerAverage",
    income: "$1,100",
    net: "$800",
    savings: "$500",
    credit: "$5,000",
    home: "KULT.Term.RentedApartment",
  },
  5: {
    category: "KULT.Term.Average",
    income: "$1,500",
    net: "$1,000",
    savings: "$1,500",
    credit: "$20,000",
    home: "KULT.Term.RentedApartmentTownhouse",
  },
  6: {
    category: "KULT.Term.UpperAverage",
    income: "$2,000",
    net: "$1,200",
    savings: "$5,000",
    credit: "$50,000",
    home: "KULT.Term.CondoHouseWorth70",
  },
  7: {
    category: "KULT.Term.WellOff",
    income: "$3,000",
    net: "$2,000",
    savings: "$20,000",
    credit: "$150,000",
    home: "KULT.Term.CondoHouseWorth150",
  },
  8: {
    category: "KULT.Term.VeryHighIncome",
    income: "$5,000",
    net: "$3,000",
    savings: "$50,000",
    credit: "$100,000",
    home: "KULT.Term.CondoHouseWorth200",
  },
  9: {
    category: "KULT.Term.Rich",
    income: "$10,000",
    net: "$6,000",
    savings: "$800,000",
    credit: "$2,000,000",
    home: "KULT.Term.CondoHousesWorth15m",
  },
  10: {
    category: "KULT.Term.VeryRich",
    income: "$17,000",
    net: "$10,000",
    savings: "$4,000,000",
    credit: "$3,000,000",
    home: "KULT.Term.CondoHousesWorth5m",
  }
};
KULT.modernLivingStandards = {
  1: {
    category: "KULT.Term.Destitute",
    income: "$300",
    net: "$50",
    savings: "KULT.Term.None",
    credit: "KULT.Term.None",
    home: "KULT.Term.Homeless"
  },
  2: {
    category: "KULT.Term.Poor",
    income: "$1,800",
    net: "$200",
    savings: "KULT.Term.None",
    credit: "KULT.Term.None",
    home: "KULT.Term.PublicHousingShare"
  },
  3: {
    category: "KULT.Term.LowIncome",
    income: "$2,800",
    net: "$400",
    savings: "KULT.Term.None",
    credit: "$2,500",
    home: "KULT.Term.SmallRentedApartment"
  },
  4: {
    category: "KULT.Term.LowerAverage",
    income: "$4,200",
    net: "$800",
    savings: "$3,000",
    credit: "$10,000",
    home: "KULT.Term.RentedApartment"
  },
  5: {
    category: "KULT.Term.Average",
    income: "$6,500",
    net: "$1,500",
    savings: "$15,000",
    credit: "$35,000",
    home: "KULT.Term.RentedTownhouseStarterHouse"
  },
  6: {
    category: "KULT.Term.UpperAverage",
    income: "$12,000",
    net: "$3,500",
    savings: "$80,000",
    credit: "$120,000",
    home: "KULT.Term.CondoHouseWorth750"
  },
  7: {
    category: "KULT.Term.WellOff",
    income: "$25,000",
    net: "$8,000",
    savings: "$750,000",
    credit: "$350,000",
    home: "KULT.Term.CondoHouseWorth1750"
  },
  8: {
    category: "KULT.Term.MultiMillionaire",
    income: "$75,000",
    net: "$30,000",
    savings: "$8,000,000",
    credit: "$2,500,000",
    home: "KULT.Term.LuxuryHouseCondoWorth5m"
  },
  9: {
    category: "KULT.Term.Centimillionaire",
    income: "$500,000",
    net: "$250,000",
    savings: "$100,000,000",
    credit: "$30,000,000",
    home: "KULT.Term.MultipleLuxuryEstates"
  },
  10: {
    category: "KULT.Term.Billionaire",
    income: "$5,000,000+",
    net: "$3,000,000+",
    savings: "$1,500,000,000",
    credit: "$250,000,000",
    home: "KULT.Term.GlobalPortfolio"
  }
};

KULT.livingStandardChoices = Object.fromEntries(
  Object.entries(KULT.livingStandards).map(([k, v]) => [k, v.category])
);

KULT.livingStandardTypes = {
  "original": "KULT.Term.Original",
  "modern": "KULT.Term.Modern",
};

KULT.woundPenaltyTypes = {
  "classic": "KULT.Term.Classic",
  "simplified": "KULT.Term.Simplified",
  "none": "KULT.Term.None",
}

KULT.availability = Object.fromEntries([
  "-", "0", "1", "2", "3", "4", "5", "6"
].map(k => [k, k]));

KULT.li = {
  "l": "KULT.Term.Licensed",
  "i": "KULT.Term.Illegal"
};

KULT.weaponGroups = {
  "projectile": "KULT.Term.Projectile",
  "melee": "KULT.Term.Melee",
};

KULT.fireModes = {
  "single": "KULT.Term.SingleShot",
  "burst": "KULT.Term.ShortBurst",
  "salvo": "KULT.Term.LongSalvo",
};

KULT.entangleModes = {
  "entangle": "KULT.Term.EntangleOnly",
  "damage": "KULT.Term.EntangleDamage",
  "grip": "KULT.Term.Grip",
};

KULT.ammoTypes = {
  "standard": "KULT.Term.Standard",
  "dumdum": "KULT.Term.DumDum",
  "fmj": "KULT.Term.FullMetalJacket",
  "hp": "KULT.Term.HollowPoint",
  "teflon": "KULT.Term.Teflon",
};

KULT.modTypes = {
  score: "KULT.Term.Score",
  throw: "KULT.Term.Throw"
};

KULT.hitLocationModifiers = {
  rleg: -4,
  lleg: -4,
  abdomen: -3,
  chest: -3,
  rarm: -5,
  larm: -5,
  head: -6,
};

KULT.hitLocations = {
  rleg: "KULT.Term.RightLeg",
  lleg: "KULT.Term.LeftLeg",
  abdomen: "KULT.Term.Abdomen",
  chest: "KULT.Term.Chest",
  rarm: "KULT.Term.RightArm",
  larm: "KULT.Term.LeftArm",
  head: "KULT.Term.Head",
};

KULT.hitLocationsBlock = {
  rleg: "KULT.Term.RightLeg",
  lleg: "KULT.Term.LeftLeg",
  rarm: "KULT.Term.RightArm",
  larm: "KULT.Term.LeftArm",
};

KULT.randomHitLocations = {
  "projectile": {
    1: "rleg",
    4: "lleg",
    7: "abdomen",
    10: "chest",
    15: "rarm",
    17: "larm",
    19: "head",
  },
  "melee": {
    1: "rleg",
    3: "lleg",
    5: "abdomen",
    8: "chest",
    13: "rarm",
    16: "larm",
    19: "head",
  }
};

KULT.attackModifiers = {
  behind: { name: "KULT.Term.AttackFromBehind", modifier: 5 },
  side: { name: "KULT.Term.AttackFromTheSide", modifier: 2 },
  surprise: { name: "KULT.Term.Surprise", modifier: 5 },
  pointBlank: { name: "KULT.Term.PointBlank", modifier: 2, multiple: true, projectile: true },
  difficult: { name: "KULT.Term.OpponentInDiffPosition", modifier: 10 },
  movingSide: { name: "KULT.Term.TargetMovingSideways", modifier: 0.5, multiple: true, projectile: true },
  moving: { name: "KULT.Term.TargetMovingTowardOrAway", modifier: 0.75, multiple: true, projectile: true },
  walking: { name: "KULT.Term.Walking", modifier: -1, projectile: true },
  running: { name: "KULT.Term.Running", modifier: -5, projectile: true },
  hip: { name: "KULT.Term.ShootFromTheHip", modifier: -3, projectile: true },
  light: { name: "KULT.Term.BadLight", modifier: -5 },
  moonlight: { name: "KULT.Term.Moonlight", modifier: -10 },
  above: { name: "KULT.Term.Above", modifier: +2 },
  below: { name: "KULT.Term.Below", modifier: -2 },
};
KULT.attackModifiersList = Object.fromEntries(
  Object.entries(KULT.attackModifiers).map(([k, v]) => [k, v.name])
);

KULT.terrorModifiers = {
  unexpected: { name: "KULT.Term.EventWasUnexpected", modifier: 5 },
  used: { name: "KULT.Term.UsedToSituation", modifier: -10 },
  frame: { name: "KULT.Term.DisturbsFrameOfReference", modifier: 5 },
  expected: { name: "KULT.Term.EventWasExpected", modifier: -5 },

  close: { name: "KULT.Term.CloseEncounter", modifier: 5 },

  friendMurdered: { name: "KULT.Term.SeeingCloseFriendMurdered", modifier: 5 },
  otherBeaten: { name: "KULT.Term.SeeingOtherBeaten", modifier: -10 },
  otherMurdered: { name: "KULT.Term.SeeingOtherMurdered", modifier: -5 },
  beating: { name: "KULT.Term.BeatingSomeone", modifier: 5 },
  murder: { name: "KULT.Term.CommitingMurder", modifier: 5 },
  beaten: { name: "KULT.Term.BeingBeaten", modifier: 5 },
  tortured: { name: "KULT.Term.BeingTorturedByProfessionals", modifier: 5 },

  friendInured: { name: "KULT.Term.SeeingCloseFriendInuredKilled", modifier: 5 },
  accident: { name: "KULT.Term.SeeingAccident", modifier: -10 },
  injured: { name: "KULT.Term.BeingInjuredInAccident", modifier: 5 },

  sw: { name: "KULT.Term.SeriousWound", modifier: -5 },
  lw: { name: "KULT.Term.LightWound", modifier: -10 },

  friendRaped: { name: "KULT.Term.SeeingCloseFriendRaped", modifier: 5 },
  strangerRaped: { name: "KULT.Term.SeeingStrangerRaped", modifier: -10 },
  raped: { name: "KULT.Term.BeingRaped", modifier: 10 },
  raping: { name: "KULT.Term.CommitingRape", modifier: 5 },
};
KULT.terrorModifiersList = Object.fromEntries(
  Object.entries(KULT.terrorModifiers).map(([k, v]) => [k, v.name])
);

KULT.accidents = {
  fire: {
    name: "KULT.Term.Fire",
    icon: "fa-solid fa-fire",
    types: [
      { name: "KULT.Term.Torch", damageType: "fir", location: true, lw: 9, sw: 19, fw: 26 },
      { name: "KULT.Term.OilGas", damageType: "fir", location: true, lw: 6, sw: 16, fw: 23 },
      { name: "KULT.Term.CampFire", damageType: "fir", location: false, lw: 5, sw: 16, fw: 23 },
      { name: "KULT.Term.Bonfire", damageType: "fir", location: false, lw: 3, sw: 13, fw: 17 },
      { name: "KULT.Term.LargeFire", damageType: "fir", location: false, lw: 2, sw: 6, fw: 11 }
    ]
  },
  electricity: {
    name: "KULT.Term.Electricity",
    icon: "fa-vellum fa-solid fa-bolt",
    types: [
      { name: "110 V", damageType: "fir", location: false, lw: 14, sw: 21, fw: 25 },
      { name: "220 V", damageType: "fir", location: false, lw: 12, sw: 19, fw: 23 },
    ]
  },
  falling: {
    name: "KULT.Term.Falling",
    icon: "fa-solid fa-person-falling",
    types: [
      { name: "KULT.Term.Ground", damageType: "fall", location: false, lw: 11, sw: 16, fw: 26 },
      { name: "KULT.Term.Water", damageType: "fall", location: false, lw: 11, sw: 16, fw: 26, bonus: -10 },
      { name: "KULT.Term.Stone", damageType: "fall", location: false, lw: 11, sw: 16, fw: 26, bonus: 5 },
      { name: "KULT.Term.BushesSoftVegetation", damageType: "fall", location: false, lw: 11, sw: 16, fw: 26, bonus: -5 },
      { name: "KULT.Term.Grass", damageType: "fall", location: false, lw: 11, sw: 16, fw: 26, bonus: -3 },
    ]
  }
};

KULT.defaultImages = {
  Actor: {
    character: "systems/kult/assets/icons/balaclava.svg",
    npc: "systems/kult/assets/icons/cultist.svg",
  },
  Item: {
    skill: "systems/kult/assets/icons/skills.svg",
    martialArt: "systems/kult/assets/icons/black-belt.svg",
    kiForce: "systems/kult/assets/icons/lotus.svg",
    weapon: "systems/kult/assets/icons/colt-m1911.svg",
    armor: "systems/kult/assets/icons/kevlar-vest.svg",
    equipment: "systems/kult/assets/icons/smartphone.svg",
    darkSecret: "systems/kult/assets/icons/tear-tracks.svg",
    advantage: "systems/kult/assets/icons/angel-outfit.svg",
    disadvantage: "systems/kult/assets/icons/evil-fork.svg",
    power: "systems/kult/assets/icons/rear-aura.svg",
    limitation: "systems/kult/assets/icons/nailed-head.svg",
  }
};
