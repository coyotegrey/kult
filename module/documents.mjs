import { KultRolls } from "./rolls.mjs";

export class KultActor extends Actor {

  prepareDerivedData() {
    super.prepareDerivedData();
  }

  async _preCreate(data, options, user) {
    if ((await super._preCreate(data, options, user)) === false) return false;

    // Configure default image
    let img = this.img;
    if (this.type in CONFIG.KULT.defaultImages.Actor && this.img === "icons/svg/mystery-man.svg") {
      img = CONFIG.KULT.defaultImages.Actor[this.type];
    }

    // Configure prototype token settings
    const prototypeToken = {};
    if (this.type === "character") {
      Object.assign(prototypeToken, {
        sight: { enabled: true },
        actorLink: true,
        disposition: CONST.TOKEN_DISPOSITIONS.FRIENDLY,
        displayName: CONST.TOKEN_DISPLAY_MODES.HOVER,
        displayBars: CONST.TOKEN_DISPLAY_MODES.HOVER,
        bar1: {
          // attribute: "resources.hp",
        },
      });
    } else {
      Object.assign(prototypeToken, {
        sight: { enabled: false },
        actorLink: false,
        disposition: CONST.TOKEN_DISPOSITIONS.NEUTRAL,
        displayName: CONST.TOKEN_DISPLAY_MODES.HOVER,
        displayBars: CONST.TOKEN_DISPLAY_MODES.HOVER,
      });
    }
    this.updateSource({ img, prototypeToken });
  }

  async _preUpdate(changed, options, user) {
    if ( (await super._preUpdate(changed, options, user)) === false ) return false;

    foundry.utils.setProperty(options, "kult.scr", this.system.damageCapacity.scr);
    foundry.utils.setProperty(options, "kult.lw", this.system.damageCapacity.lw);
    foundry.utils.setProperty(options, "kult.sw", this.system.damageCapacity.sw);
    foundry.utils.setProperty(options, "kult.fw", this.system.damageCapacity.fw);
    foundry.utils.setProperty(options, "kult.endurance", this.system.endurance);
  }

  async _onUpdate(changed, options, userId) {
    super._onUpdate(changed, options, userId);

    ["endurance", "scr", "lw", "sw", "fw"].forEach((i) => {
      if (!changed.system?.[i] && !changed.system?.damageCapacity?.[i]) return;
      if (!options.kult[i]) return;

      let change = "";
      const oldValue = options.kult[i];
      if (i === "endurance") {
        const newValue = changed.system.endurance;
        change = (newValue.value - oldValue.value).signedString();
        if (!change) return;
      } else {
        const newValue = changed.system.damageCapacity[i];
        const label = game.i18n.localize(CONFIG.KULT.conditionStates[i].name);
        change = newValue.value > oldValue.value ? `+ ${label}` : `- ${label}`;
        const diff = Math.abs(oldValue.value - newValue.value);
        if (diff === 0 || (i !== "fw" && diff !== 1)) return;
      }

      const fill = i === "endurance" ? CONFIG.KULT.resourceColors.endurance
        : CONFIG.KULT.conditionStates[i].color;

      this.getActiveTokens(true, true).forEach((token) => {
        if (!token.object?.visible || token.isSecret) return;

        const t = token.object;
        canvas.interface.createScrollingText(t.center, change, {
          anchor: CONST.TEXT_ANCHOR_POINTS.TOP,
          fontSize: 48,
          fill: fill,
          stroke: 0x000000,
          strokeThickness: 4,
          jitter: 0.25
        });
      });
    });

    if (this.inCombat) {
      this.toggleStatusEffect("dead", { overlay: this.isDead(), active: this.isDead() });
    } else {
      this.toggleStatusEffect("dead", { active: this.isDead() });
    }
  }

  async reduceEndurance(cost) {
    if (this.system.settings.infiniteEndurance) return false;
    if (this.system.endurance.value < cost) {
      ui.notifications.warn("KULT.Message.NotEnoughEndurance", {
        format: { name: this.name }
      });
      return false;
    }
    let update = {};
    update["system.endurance.value"] = this.system.endurance.value - cost;
    return await this.update(update);
  }
  
  /**
   * Always use to inflict wounds to calculate casscading wounds
   * 
   * @param {string} wound - damage code ("scr", "lw", "sw", "fw")
   * Translate heavy: ld = sw / md = fw / hd = 3 fw / dd = 5 fw
   */
  async inflictWound(wound, amount=1) {
    if (this.type === "npc" && this.system.settings.damageCapacity.special) return;

    const w = CONFIG.KULT.conditionStates[wound].creature ?
      CONFIG.KULT.conditionStates[wound].creature : wound;
    const finalAmount = CONFIG.KULT.conditionStates[wound].creature ?
      CONFIG.KULT.conditionStates[wound].creatureNumber : amount;

    const damageCapacity = this.addWound(w, this.system.damageCapacity, finalAmount);
    let update = {};
    update["system.damageCapacity"] = damageCapacity;
    const result = await this.update(update);
  }

  addWound(wound, damageCapacity, amount=1) {
    let newDc = structuredClone(damageCapacity);
    if (!newDc[wound]) return newDc;

    if (wound === "fw" || newDc[wound].value < newDc[wound].max - amount) {
      newDc[wound].value = Math.min(newDc[wound].max, newDc[wound].value + amount);
    } else if (wound !== "fw") {
      newDc[wound].value = 0;
      const next = CONFIG.KULT.woundTypes[CONFIG.KULT.woundTypes.indexOf(wound) + 1];
      newDc = this.addWound(next, newDc);
    }

    return newDc;
  }

  healWound(wound) {
    let field = this.system.damageCapacity[wound];
    if (!field) return;

    let update = {};
    if (field.value > 0) {
      update[`system.damageCapacity.${wound}.value`] = field.value - 1;
    }
    this.update(update);
  }

  async restrain() {
    await this.toggleStatusEffect("restrained", { active: true });
  }

  async release() {
    await this.toggleStatusEffect("restrained", { active: false });
  }

  async knockout() {
    await this.toggleStatusEffect("unconscious", { active: true });
  }

  async wakeup() {
    await this.toggleStatusEffect("unconscious", { active: false });
  }

  isDead() {
    return this.system.damageCapacity.fw.max 
      && this.system.damageCapacity.fw.value >= this.system.damageCapacity.fw.max;
  }
}

export class KultItem extends Item {

  async _preCreate(data, options, user) {
    if ((await super._preCreate(data, options, user)) === false) return false;

    // Configure default image
    if (!this.type in CONFIG.KULT.defaultImages.Item) return;
    if (this.img !== "icons/svg/item-bag.svg") return;
    const img = CONFIG.KULT.defaultImages.Item[this.type];

    this.updateSource({ img });
  }

  async display(options={}) {
    if (!this.actor) return;

    let dataset = {
      itemUuid: this.uuid
    };

    KultRolls.displayHandler.bind(this, new PointerEvent("pointerdown"), { dataset })();
  }

  async roll(options={}) {
    if (!this.actor) return;

    let dataset = {
      itemUuid: this.uuid
    };

    if (this.type === "skill") {

      const label = game.i18n.format("KULT.Message.RollLabel", {
        name: `${this.name}`,
        score: this.system.score,
      });

      dataset = {...dataset, ...{
        score: this.system.score,
        label,
      }};

    } else if (this.type === "weapon") {

      const label = game.i18n.format("KULT.Message.AttackLabel", {
        name: `${this.name}`,
        score: this.system.score,
      });

      dataset = {...dataset, ...{
        score: ["burst", "salvo"].includes(this.system.fireMode) ? this.system.autoScore : this.system.score,
        label,
        weapon: true,
        fireMode: this.system.fireMode
      }};

      if (this.system.projectile && this.system.magazine.max) {
        if (this.system.fireMode === "burst") {
          dataset["modifier"] = 2;
          dataset["modifiers"] = [{
            number: 2,
            label: "KULT.Term.ShortBurst"
          }];
        } else if (this.system.fireMode === "salvo") {
          dataset["modifier"] = 5;
          dataset["modifiers"] = [{
            number: 5,
            label: "KULT.Term.LongSalvo"
          }];
        }
      }
    }

    KultRolls.rollHandler.bind(this, new PointerEvent("pointerdown"), { dataset })();
  }

  async reduceAmmo() {
    if (!this.system.projectile || !this.system.magazine.max) return true;

    let ammoRequired = 1;
    if (this.system.fireMode === "burst") {
      ammoRequired = 3;
    } else if (this.system.fireMode === "salvo") {
      ammoRequired = 10;
    }
    if (this.system.magazine.value < ammoRequired) {
      ui.notifications.warn("KULT.Message.NotEnoughAmmo", {
        format: { name: this.parent.name, weapon: this.name }
      });
      return false;
    }
    let update = {};
    update["system.magazine.value"] = this.system.magazine.value - ammoRequired;
    return await this.update(update);
  }

  async damageRoll(options={}) {
    const actor = options.actor || this.actor;
    if (!actor) return;
    if (this.type !== "weapon") return;

    let dataset = {
      actorUuid: actor._uuid,
      itemUuid: this.uuid,
      bonus: options.bonus || (this.system.projectile ? this.system.projectileBonus : this.system.damageBonus),
      penetration: options.penetration || this.system.penetration,
      location: options.location,
      damage: options.damage,
      oldEffect: options.oldEffect,
      parry: options.parry,
      hits: options.hits
    };

    const label = dataset.hits > 1 ?
      game.i18n.format("KULT.Message.EffectsLabel", { name: `${this.name}` }) :
      game.i18n.format("KULT.Message.EffectLabel", { name: `${this.name}` });

    dataset = {...dataset, ...{
      score: this.system.score,
      label,
      lw: this.system.wounds.lw,
      sw: this.system.wounds.sw,
      fw: this.system.wounds.fw,
      heavy: this.system.wounds.heavy,
    }};

    KultRolls.damageHandler.bind(this, new PointerEvent("pointerdown"), { dataset })();
  }
}

export class KultTokenDocument extends TokenDocument {

  async _onCreate(data, options, userId) {
    super._onCreate(data, options, userId);

    if (this.actorLink) return; // only for non-unique tokens like monsters
    if (!this.baseActor) return;
    if (!["npc"].includes(this.baseActor.type)) return;

    const update = {};
    for (const key in this.baseActor.system.abilities) {
      const ability = this.baseActor.system.abilities[key];
      if (!ability.formula) {
        update[`system.abilities.${key}.base`] = "";
        continue;
      }

      const roll = await new Roll(ability.formula).evaluate();
      const total = roll.total;
      update[`system.abilities.${key}.base`] = total;
    }

    if (this.baseActor.system.mentalBalance.formula) {
      const roll = await new Roll(this.baseActor.system.mentalBalance.formula).evaluate();
      const total = roll.total;
      update[`system.mentalBalance.total`] = total;
    }

    const result = await this.actor.update(update);
  }
}
