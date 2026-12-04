const { 
  HTMLField, NumberField, SchemaField, StringField, BooleanField, 
  ArrayField, SetField, ObjectField 
} = foundry.data.fields;

/* -------------------------------------------- */
/*  Template Models                             */
/* -------------------------------------------- */

class KultNumberField extends NumberField {
  _toInput(config) {
    const field = super._toInput(config);
    field.type = "text";

    return field;
  }
}

class ResourceField extends SchemaField {
  constructor(fields={}, options={}, initial=null) {
    fields = {
      value: new KultNumberField({ required: true, integer: true, initial }),
      max: new KultNumberField({ required: true, integer: true, initial }),
      ...fields
    };
    super(fields, options);
  }

  _toInput(config) {
    let valueConfig = {
      name: `${config.name}.value`,
      value: config.value.value,
    };
    const valueField = this.fields.value._toInput(valueConfig);
    valueField.type = "text";

    const max = document.createElement("div");
    max.innerText = config.value.max;

    const separator = document.createElement("div");
    separator.classList.add("flex0");
    separator.innerText = "/";

    const div = document.createElement("div");
    div.classList.add("flexrow");
    div.appendChild(valueField);
    div.appendChild(separator);
    div.appendChild(max);

    return div;
  }
}

class ValueField extends SchemaField {
  constructor(fields={}, options={}, initial=null) {
    fields = {
      base: new KultNumberField({ required: true, integer: true, initial }),
      total: new KultNumberField({ required: true, integer: true }),
      ...fields
    };
    super(fields, options);
  }
}

class ArmorField extends SchemaField {
  constructor(fields={}, options={}) {
    fields = {
      fa: new KultNumberField({ required: true, blank: true, integer: false }),
      mel: new KultNumberField({ required: true, blank: true, integer: false }),
      fir: new KultNumberField({ required: true, blank: true, integer: false }),
      abc: new KultNumberField({ required: true, blank: true, integer: false }),
      ...fields
    };
    super(fields, options);
  }
}

class KultDataModel extends foundry.abstract.TypeDataModel {

  static defineSchema() {
    return {
      description: new HTMLField({ required: true, blank: true }),
    };
  }

  setTotalInSchema(schema, data) {
    Object.entries(schema.fields).forEach(([name, field]) => {
      if (field.constructor.name === "ArrayField") {
        if (field.element.fields) {
          data[name].forEach((i) => {
            this.setTotalInSchema(field.element, i);
          });
        }
      } else if (field.constructor.name === "SchemaField") {
        this.setTotalInSchema(field, data[name]);
      } else if (field.constructor.name === "ValueField") {
        const dataField = data[name];
        dataField.total = dataField.base;
        this.setTotalInSchema(field, data[name]);
      }
    });
  }
}

/* -------------------------------------------- */
/*  Actor Models                                */
/* -------------------------------------------- */

class ActorDataModel extends KultDataModel {

  static defineSchema() {
    return {
      ...super.defineSchema(),
      abilities: new SchemaField({
        agl: new ValueField({
          formula: new StringField({ required:true, blank: true, initial: "2d10" }),
        }, {}, 11),
        str: new ValueField({
          formula: new StringField({ required:true, blank: true, initial: "2d10" }),
        }, {}, 11),
        con: new ValueField({
          formula: new StringField({ required:true, blank: true, initial: "2d10" }),
        }, {}, 11),
        com: new ValueField({
          formula: new StringField({ required:true, blank: true, initial: "2d10" }),
        }, {}, 11),
        ego: new ValueField({
          formula: new StringField({ required:true, blank: true, initial: "2d10" }),
        }, {}, 11),
        cha: new ValueField({
          formula: new StringField({ required:true, blank: true, initial: "2d10" }),
        }, {}, 11),
        per: new ValueField({
          formula: new StringField({ required:true, blank: true, initial: "2d10" }),
        }, {}, 11),
        edu: new ValueField({
          formula: new StringField({ required:true, blank: true, initial: "2d10" }),
        }, {}, 11),
      }),
      loadCapacity: new KultNumberField({ required: true, blank: true, integer: true }),
      movement: new KultNumberField({ required: true, blank: true, integer: false }),
      actions: new ValueField({
        wounds: new KultNumberField({ required: true, blank: true, integer: true, initial: 2 }),
      }),
      initiative: new KultNumberField({ required: true, blank: true, integer: true }),
      damageBonus: new KultNumberField({ required: true, blank: true, integer: true }),
      damageCapacity: new SchemaField({
        scr: new ResourceField(),
        lw: new ResourceField(),
        sw: new ResourceField(),
        fw: new ResourceField()
      }),
      armor: new SchemaField({
        natural: new KultNumberField({ required: true, blank: true, integer: true }),
        all: new ArmorField(),
        head: new ArmorField(),
        larm: new ArmorField(),
        rarm: new ArmorField(),
        chest: new ArmorField(),
        abdomen: new ArmorField(),
        lleg: new ArmorField(),
        rleg: new ArmorField(),
      }),
      endurance: new ResourceField(),
      mentalBalance: new SchemaField({
        advantages: new KultNumberField({ required: true, blank: true, integer: true }),
        disadvantages: new KultNumberField({ required: true, blank: true, integer: true }),
        powers: new KultNumberField({ required: true, blank: true, integer: true }),
        limitations: new KultNumberField({ required: true, blank: true, integer: true }),
        changes: new KultNumberField({ required: true, blank: true, integer: true }),
        total: new KultNumberField({ required: true, blank: true, integer: true }),
        formula: new StringField({ required:true, blank: true }),
      }),
      quickbar: new SchemaField({
        slot0: new StringField({ required:true, blank: true }),
        slot1: new StringField({ required:true, blank: true }),
      }),
      settings: new SchemaField({
        infiniteEndurance: new BooleanField({ required: true, default: false }),
        damageCapacity: new SchemaField({
          special: new BooleanField({ required: true, default: false }),
          capacityDetails: new HTMLField({ required: true, blank: true }),
        }),
        skills: new ArrayField(
          new SchemaField({
            name: new StringField({ required:true, blank: true }),
            value: new KultNumberField({ required: true, blank: true, integer: true }),
          })
        ),
      })
    };
  }

  prepareBaseData() {
    this.setTotalInSchema(this.schema, this);

    super.prepareBaseData();
  }

  prepareDerivedData() {
    super.prepareDerivedData();

    this.prepareItemDerivedData();
  }

  prepareItemDerivedData() {
    for (const item of this.parent.items) {
      item.system.prepareActorDerivedData();
    }
  }

  prepareSkillsData() {
    let ma = this.parent.items.filter((i) => i.type === "martialArt");
    ma.forEach((i) => {
      i.system.prepareDamageBonus();
    });
  }

  async prepareWeaponData() {
    let weapons = this.parent.items.filter((i) => i.type === "weapon");
    let maBonuses = {};
    weapons.forEach(async (i) => {
      i.system.prepareScore();
      
      if (i.system.ma && !(i.system.ma in maBonuses)) {
        const ma = await fromUuid(i.system.ma);
        if (ma) maBonuses[i.system.ma] = ma.system.damageBonus;
      }

      const damageBonus = parseInt(maBonuses[i.system.ma]) || this.damageBonus;

      if (i.system.projectile) {
        switch (i.system.ammo) {
          case "dumdum":
            i.system.projectileBonus = 2;
            i.system.penetration = -5;
            break;
          
          case "fmj":
            i.system.projectileBonus = -1;
            i.system.penetration = 3;
            break;
          
          case "hp":
            i.system.projectileBonus = 1;
            break;
          
          case "teflon":
            i.system.penetration = 5;
            break;
        }
      } else {
        if (!i.system.rn && !i.system.br) {
          i.system.damageBonus = damageBonus;
        } else if (!i.system.br) {
          i.system.damageBonus = Math.floor(damageBonus * 0.5);
        }
      }
    });
  }

  prepareArmorData() {
    if (this.armor.natural) {
      Object.entries(this.armor).forEach(([k, v]) => {
        if (k === "natural") return;
        v.fa = this.armor.natural;
        v.mel = this.armor.natural;
        v.fir = this.armor.natural;
        v.abc = this.armor.natural;
      });
    }
    let armors = this.parent.items.filter((i) => i.type === "armor");
    armors.forEach((armor) => {
      if (!armor.system.worn) return;
      armor.system.covers.forEach((e) => {
        // add setting to either add same locations or take highest (not clear in rules)
        this.armor[e].fa += armor.system.fa;
        this.armor[e].mel += armor.system.mel;
        this.armor[e].fir += armor.system.fir;
        this.armor[e].abc += armor.system.abc;
      });
      if (armor.system.covers.length === 7) {
        this.armor.all.fa += armor.system.fa;
        this.armor.all.mel += armor.system.mel;
        this.armor.all.fir += armor.system.fir;
        this.armor.all.abc += armor.system.abc;
      }
    });
  }
}

export class CharacterDataModel extends ActorDataModel {

  static defineSchema() {
    return {
      ...super.defineSchema(),
      archetype: new StringField({ required: true, blank: true }),
      kiForcesAllowed: new BooleanField({ required: true, initial: false }),
      livingStandard: new StringField({
        required: true,
        blank: true,
        choices: CONFIG.KULT.livingStandardChoices,
      }),
      xp: new KultNumberField({ required: true, blank: true, integer: true, initial: 0 }),
      heroPoints: new KultNumberField({ required: true, blank: true, integer: true, initial: 10 }),
      maMultiplier: new KultNumberField({ equired: true, blank: false, initial: 1 }),
      personalData: new SchemaField({
        profession: new StringField({ required: true, blank: true }),
        dateOfBirth: new StringField({ required: true, blank: true }),
        placeOfBirth: new StringField({ required: true, blank: true }),
        home: new StringField({ required: true, blank: true }),
        employer: new StringField({ required: true, blank: true }),
        address: new StringField({ required: true, blank: true }),
        height: new StringField({ required: true, blank: true }),
        weight: new StringField({ required: true, blank: true }),
        age: new StringField({ required: true, blank: true }),
        eyeColor: new StringField({ required: true, blank: true }),
        hairColor: new StringField({ required: true, blank: true }),
        family: new StringField({ required: true, blank: true }),
        friendsEnemies: new StringField({ required: true, blank: true }),
        property: new StringField({ required: true, blank: true }),
        personality: new StringField({ required: true, blank: true }),
      })
    };
  }

  async _preCreate(data, options, user) {
    const allowed = await super._preCreate(data, options, user);
    if (allowed === false) return false;

    await game.user.setFlag("kult", `sheetPrefs.Character.${this._id}.displayFullSkills`, true);
    await this.addCoreSkills();
  }

  async addCoreSkills() {
    if (this.parent.itemTypes.skill.length !== 0) return;
    const skillsPack = game.settings.get("kult", "skillsCompendium");
    if (!skillsPack) return;
    const pack = game.packs.get(skillsPack);
    if (!pack) return;
    const skillIndex = await pack.getDocuments();
    const skills = Array();

    for (const skill of skillIndex) {
      if (!["basic", "general"].includes(skill.system.category)) continue;
      skills.push(skill.toObject());
    }
    this.parent.updateSource({ items: skills });
  }

  async prepareDerivedData() {
    super.prepareDerivedData();

    this.kiForcesAllowed = this.parent.items.filter((i) => ["master", "grandmaster"].includes(i.system.expertise))
      .length > 0;

    /* data dependent on items goes below */
    this.loadCapacity = this.abilities.str.total;
    this.movement = Math.round(this.abilities.agl.total / 2);
    this.actions.base = 2;
    if (this.abilities.agl.total > 19) {
      this.actions.base = Math.min(9, this.actions.base + Math.floor(this.abilities.agl.total / 10));
    } else if (this.abilities.agl.total > 15) {
      this.actions.base += 1;
    }
    this.actions.wounds = this.damageCapacity.sw.value || 0;
    this.actions.total = this.actions.base - this.actions.wounds;

    this.initiative = this.initiative || 0;
    if (this.abilities.agl.total > 12) {
      this.initiative += this.abilities.agl.total - 12;
    } else if (this.abilities.agl.total < 8) {
      this.initiative += -(8 - this.abilities.agl.total);
    }

    let strAglTotal = this.abilities.str.total + this.abilities.agl.total;
    if (strAglTotal > 60) {
      this.damageBonus = 1 + Math.ceil(strAglTotal / 10);
    } else {
      this.damageBonus = Object.entries(CONFIG.KULT.damageBonus)
        .reduce((a, [k, v]) => k <= strAglTotal && v > a ? v : a, -4);
    }

    this.endurance.max = this.abilities.con.total * 5 + 30;

    let damageCapacity = CONFIG.KULT.damageCapacity[Math.ceil(this.abilities.con.total / 5) - 1];
    this.damageCapacity.scr.max = damageCapacity.scr;
    this.damageCapacity.lw.max = damageCapacity.lw;
    this.damageCapacity.sw.max = damageCapacity.sw;
    this.damageCapacity.fw.max = 1;

    // this.setTotalInSchema(this.schema, this); REMOVED TO ALLOW ACTIVE EFFECT TO CHANGE TOTAL

    this.prepareSkillsData();
    await this.prepareWeaponData();
    this.prepareArmorData();
  }

  prepareItemDerivedData() {
    super.prepareItemDerivedData();

    this.mentalBalance.advantages = this.parent.items.reduce((a, c) => {
      return c.type === "advantage" ? a + c.system.points : a;
    }, 0);
    this.mentalBalance.disadvantages = this.parent.items.reduce((a, c) => {
      return c.type === "disadvantage" ? a + c.system.points : a;
    }, 0);
    this.mentalBalance.limitations = this.parent.items.reduce((a, c) => {
      return c.type === "limitation" ? a + c.system.points : a;
    }, 0);
    this.mentalBalance.powers = this.parent.items.reduce((a, c) => {
      return c.type === "power" ? a + c.system.points : a;
    }, 0);
    this.mentalBalance.total = this.mentalBalance.advantages
      - this.mentalBalance.disadvantages
      - this.mentalBalance.limitations
      + this.mentalBalance.changes;
  }
}

export class NpcDataModel extends ActorDataModel {

  static defineSchema() {
    return {
      ...super.defineSchema(),
      terror: new KultNumberField({ required: true, blank: true, integer: true }),
      personalData: new SchemaField({
        height: new StringField({ required: true, blank: true }),
        weight: new StringField({ required: true, blank: true }),
        senses: new HTMLField({ required: true, blank: true }),
        communication: new HTMLField({ required: true, blank: true }),
        personality: new HTMLField({ required: true, blank: true }),
        home: new StringField({ required: true, blank: true }),
        lifeExpectancy: new StringField({ required: true, blank: true }),
        numberEncountered: new StringField({ required: true, blank: true }),
      }),
    };
  }

  async prepareDerivedData() {
    super.prepareDerivedData();

    /* data dependent on items goes below */
    await this.prepareWeaponData();
    this.prepareArmorData();

    this.actions.wounds = this.damageCapacity.sw.value || 0;
    this.actions.total += - this.actions.wounds;
  }

  prepareItemDerivedData() {
    super.prepareItemDerivedData();
  }
}

/* -------------------------------------------- */
/*  Item Models                                 */
/* -------------------------------------------- */

class ItemDataModel extends KultDataModel {
  static defineSchema() {
    return {
      description: new HTMLField({ required: true, blank: true }),
    };
  }

  prepareDerivedData() {}

  prepareActorDerivedData() {}
}

export class TraitDataModel extends ItemDataModel {
  static defineSchema() {
    return {
      ...super.defineSchema(),
      points: new NumberField({
        required: true, 
        blank: false,
        choices: {5: 5, 10: 10, 15: 15, 20: 20},
        initial: 5
      }),
    };
  }

  prepareDerivedData() {
    super.prepareDerivedData();
  }

  prepareActorDerivedData() {
    super.prepareActorDerivedData();

    let actor = this.parent?.actor;
    if (!actor) return;
  }
}

export class SkillDataModel extends ItemDataModel {
  static defineSchema() {
    return {
      ...super.defineSchema(),
      category: new StringField({
        required: true,
        blank: false,
        choices: CONFIG.KULT.skillCategories,
        initial: "general",
      }),
      base: new StringField({
        required: true,
        blank: false,
        choices: CONFIG.KULT.skillBases,
        initial: "agl",
      }),
      baseScore: new KultNumberField({ required: true, blank: true, integer: true }),
      defaultScore: new KultNumberField({ required: true, blank: true, integer: true }),
      baseDefault: new BooleanField({ required: true, default: false }),
      group: new StringField({ required: true, blank: true }),
      score: new KultNumberField({ required: true, blank: true, integer: true, initial: 0 }),
      spell: new SchemaField({
        lr: new KultNumberField({ required: true, blank: true, integer: true }),
        endurance: new KultNumberField({ required: true, blank: true, integer: true }),
        enduranceSkill: new KultNumberField({ required: true, blank: true, integer: true }),
        equipment: new StringField({ required: true, blank: true }),
        implements: new SetField(new StringField({ 
          required: true, 
          blank: true, 
          choices: CONFIG.KULT.magicalImplements,
        })),
        circle: new StringField({ required: true, blank: true }),
        invocation: new HTMLField({ required: true, blank: true }),
        gestures: new HTMLField({ required: true, blank: true }),
        visualization: new HTMLField({ required: true, blank: true }),
        duration: new StringField({ required: true, blank: true }),
        castingTime: new StringField({ required: true, blank: true }),
      }),
    };
  }

  prepareDerivedData() {
    super.prepareDerivedData();
  }

  prepareActorDerivedData() {
    super.prepareActorDerivedData();

    let actor = this.parent?.actor;
    if (!actor) return;

    if (this.base in actor.system.abilities) {
      this.baseScore = actor.system.abilities[this.base].total;
    }

    // Does the actor have any defaults for this skill set? (from effects)
    const skillSetting = actor.system.settings.skills.filter((i) => i.name === this.parent.name);

    if (!!skillSetting.length) {
      skillSetting.forEach((i) => {
        this.defaultScore = Math.max(this.defaultScore, (parseInt(i.value) || 0));
      });
    } else if (this.baseDefault) {
      this.defaultScore = this.baseScore;
    } else if (this.category === "basic") {
      this.defaultScore = 3;
    }
    this.score = Math.max(this.defaultScore, this.score);

    if (this.category === "magic" && !!this.spell.endurance) {
      this.spell.enduranceSkill = 
        Object.entries(CONFIG.KULT.magicCostMultiplier)
          .reduce((a, [k, v]) => k <= this.score && v < a ? v : a, 2);
      this.spell.enduranceSkill = Math.round(this.spell.endurance * this.spell.enduranceSkill);
    }
  }
}

export class MartialArtDataModel extends ItemDataModel {
  static defineSchema() {
    return {
      ...super.defineSchema(),
      expertise: new StringField({
        required: true,
        blank: true,
        choices: CONFIG.KULT.maExpertisesList,
      }),
      damageBonus: new KultNumberField({ required: true, blank: true, integer: true }),
      skills: new ArrayField(new StringField({ required: true, blank: true })),
      maneuvers: new ArrayField(new StringField({ required: true, blank: true })),
    };
  }

  async _onCreate(data, options, userId) {
    super._onCreate(data, options, userId);
    if (userId !== game.user.id) return;
    if (!this.parent.parent) return true;

    await this.addSkills();
  }

  async _preDelete(options, user) {
    const allowed = await super._preDelete(options, user);
    if (allowed === false) return false;
    if (!this.parent.parent) return true;

    await this.removeSkills();
  }

  async addSkills() {
    if (this.skills.length === 0 && this.maneuvers.length === 0) return;

    const items = [];
    for (const skillGroup of [this.skills, this.maneuvers]) {
      for (const e of skillGroup) {
        const item = await fromUuid(e);
        if (!item) continue;

        const itemData = item.toObject();
        itemData.system.ma = this.parent.uuid;
        itemData.system.group = itemData.system.group ?
          `${this.parent.name} ${itemData.system.group}` :
          this.parent.name;
        items.push(itemData);
      }
    }
    await this.parent.parent.createEmbeddedDocuments("Item", items);
  }

  async removeSkills() {
    if (this.skills.length === 0 && this.maneuvers.length === 0) return;

    const items = [];
    for (const skillGroup of [this.skills, this.maneuvers]) {
      for (const e of skillGroup) {
        const item = await fromUuid(e);
        if (!item) continue;

        const sameItem = this.parent.parent.items.filter((i) => {
          if (i.name !== item.name) return false;
          const group = item.system.group ?
            `${this.parent.name} ${item.system.group}` :
            this.parent.name;
          return i.system.group === group;
        });
        if (sameItem.length !== 1) continue;

        items.push(sameItem[0].id);
      }
    }
    await this.parent.parent.deleteEmbeddedDocuments("Item", items);
  }

  prepareDerivedData() {
    super.prepareDerivedData();
  }

  prepareActorDerivedData() {
    super.prepareActorDerivedData();

    let actor = this.parent?.actor;
    if (!actor) return;
  }

  prepareDamageBonus() {
    let actor = this.parent?.actor;
    if (!actor) return;
    
    this.damageBonus = actor.system.damageBonus;
    if (this.expertise) {
      this.damageBonus += CONFIG.KULT.maExpertises[this.expertise].damageBonus;
    }
  }
}

export class KiForceDataModel extends TraitDataModel {}

export class EquipmentDataModel extends ItemDataModel {
  static defineSchema() {
    return {
      ...super.defineSchema(),
      availability: new StringField({
        required: true,
        blank: false,
        choices: CONFIG.KULT.availability,
        initial: "0"
      }),
      li: new StringField({
        required: true,
        blank: true,
        choices: CONFIG.KULT.li
      }),
      cost: new KultNumberField({ required: true, integer: true }),
      length: new KultNumberField({ required: true, blank: true, integer: false }),
      weight: new KultNumberField({ required: true, blank: true, integer: false }),
      quantity: new KultNumberField({ required: true, blank: true, integer: true, initial: 1, min: 0 }),
      consumable: new BooleanField({ required: true, default: false }),
    };
  }
}

export class WeaponDataModel extends EquipmentDataModel {
  static defineSchema() {
    return {
      ...super.defineSchema(),
      skill: new StringField({ required: true, blank: true }),
      autoSkill: new StringField({ required: true, blank: true }),
      score: new KultNumberField({ required: true, integer: true, initial: 3 }),
      autoScore: new KultNumberField({ required: true, integer: true, initial: 3 }),
      projectile: new BooleanField({ required: true, default: false }),
      auto: new BooleanField({ required: true, default: false }),
      fireMode: new StringField({
        required: true,
        blank: true,
        choices: CONFIG.KULT.fireModes,
      }),
      entangle: new StringField({
        required: true,
        blank: true,
        choices: CONFIG.KULT.entangleModes,
      }),

      improvised: new BooleanField({ required: true, default: false }),

      caliber: new StringField({ required: true, blank: true }),
      magazine: new ResourceField(),

      mf: new KultNumberField({ required: true, blank: true, integer: true }),
      wounds: new SchemaField({
        lw: new KultNumberField({ required: true, blank: true, integer: true }),
        sw: new KultNumberField({ required: true, blank: true, integer: true }),
        fw: new KultNumberField({ required: true, blank: true, integer: true }),
        heavy: new BooleanField({ required: true, default: false }),
      }),
      damageBonus: new KultNumberField({ required: true, blank: true, integer: true }),
      projectileBonus: new KultNumberField({ required: true, blank: true, integer: true }),
      penetration: new KultNumberField({ required: true, blank: true, integer: true }),
      ma: new StringField({ required: true, blank: true }),
      rn: new KultNumberField({ required: true, blank: true, integer: true }),
      load: new StringField({ required: true, blank: true }),
      br: new KultNumberField({ required: true, blank: true, integer: true }),
      str: new KultNumberField({ required: true, blank: true, integer: true }),
      agl: new KultNumberField({ required: true, blank: true, integer: true }),
      penalty: new KultNumberField({ required: true, integer: true, initial: 0 }),
      ammo: new StringField({ 
        required: true, 
        blank: false, 
        choices: CONFIG.KULT.ammoTypes,
        initial: "standard",
      }),
    };
  }

  prepareDerivedData() {
    super.prepareDerivedData();
  }

  prepareActorDerivedData() {
    super.prepareActorDerivedData();

    let actor = this.parent?.actor;
    if (!actor) return;
  }

  prepareScore() {
    let actor = this.parent?.actor;
    if (!actor) return;
    if (!this.skill) return;

    if (this.str > actor.system.abilities.str.total || this.agl > actor.system.abilities.agl.total) {
      const strPenalty = Math.max(0, this.str - actor.system.abilities.str.total);
      const aglPenalty = Math.max(0, this.agl - actor.system.abilities.agl.total);
      this.penalty = strPenalty + aglPenalty;
    }

    const skill = actor.items.filter((i) => {
      if (i.type !== "skill") return false;
      return i.name === this.skill;
    });
    if (skill.length === 1) {
      this.score = skill[0].system.score;
      const projectileGroup = game.settings.get("kult", "projectileGroup");
      this.projectile = !!projectileGroup && skill[0].system.group === projectileGroup;
    } else {
      this.score = 3; // if we have selected a skill but the actor doesn't have it
    }

    const autoSkillName = game.settings.get("kult", "autoSkill");
    if (autoSkillName && this.auto) {
      this.autoSkill = autoSkillName;
      const autoSkill = actor.items.filter((i) => {
        if (i.type !== "skill") return false;
        return i.name === this.autoSkill;
      });
      if (autoSkill.length === 1) {
        this.autoScore = autoSkill[0].system.score;
      } else {
        this.score = 3;
      }
    }

    if (this.projectile && this.ammo === "dumdum") {
      this.score += -1;
      this.autoScore = this.autoScore ? this.autoScore - 1 : null;
    }
  }
}

export class ArmorDataModel extends EquipmentDataModel {
  static defineSchema() {
    return {
      ...super.defineSchema(),
      fa: new KultNumberField({ required: true, blank: true, integer: false }),
      mel: new KultNumberField({ required: true, blank: true, integer: false }),
      fir: new KultNumberField({ required: true, blank: true, integer: false }),
      abc: new KultNumberField({ required: true, blank: true, integer: false }),
      covers: new SetField(new StringField({ 
        required: true, 
        blank: true, 
        choices: CONFIG.KULT.hitLocations,
      })),
      worn: new BooleanField({ required: true, initial: false }),
    };
  }

  async _preCreate(data, options, user) {
    const allowed = await super._preCreate(data, options, user);

    if (allowed === false) return false;

    if (!this.parent.actor) return true;
    if (this.parent.actor.type === "npc") {
      this.updateSource({ 
        "worn": true 
      });
    }
  }

  prepareDerivedData() {
    super.prepareDerivedData();
  }

  prepareActorDerivedData() {
    super.prepareActorDerivedData();

    let actor = this.parent?.actor;
    if (!actor) return;
  }
}

export class DarkSecretDataModel extends ItemDataModel {
  static defineSchema() {
    return {
      ...super.defineSchema(),
    };
  }

  prepareDerivedData() {
    super.prepareDerivedData();
  }

  prepareActorDerivedData() {
    super.prepareActorDerivedData();

    let actor = this.parent?.actor;
    if (!actor) return;
  }
}

export class DisadvantageDataModel extends TraitDataModel {}

export class AdvantageDataModel extends TraitDataModel {}

export class LimitationDataModel extends TraitDataModel {}

export class PowerDataModel extends TraitDataModel {}
