import { KultDefendSheet } from "./misc-sheet.mjs";
import { getWound } from "./utils.mjs";

const { 
  StringField, SetField 
} = foundry.data.fields;

class KultRolls {

  static d20Icon = "fa-solid fa-dice-d20";

  static async displayHandler(event, target, mode = "public") {
    event.stopPropagation();

    const actor = target.dataset.actorUuid ? fromUuidSync(target.dataset.actorUuid) : this.actor;
    if (!actor) return ui.notifications.warn("KULT.Message.ActorNotFound", { localize: true });

    const listItem = target.closest(".item");
    const item = await fromUuid(listItem.dataset.itemUuid);
    if (!item) return ui.notifications.warn("KULT.Message.ItemNotFound", { localize: true });

    const enrichedDescription = await foundry.applications.ux.TextEditor.enrichHTML(
      item.system.description
    );

    const template = await foundry.applications.handlebars
      .renderTemplate("systems/kult/templates/chat/display.hbs", {
        config: CONFIG.KULT,
        actor, item, enrichedDescription
    });

    let chatData = {
      speaker: ChatMessage.getSpeaker({ actor }),
      content: template,
    };
    chatData = ChatMessage.applyMode(chatData, mode);
    const message = await ChatMessage.create(chatData);
  }

  static async rollHandler(event, target) {
    event.stopPropagation();

    const actor = target.dataset.actorUuid ? fromUuidSync(target.dataset.actorUuid) : this.actor;
    if (!actor) {
      const user = game.user;
      const selectedTokens = user.targets.size ? [...user.targets] : canvas.tokens.controlled;

      if (selectedTokens.length) {
        selectedTokens.forEach(async (token) => {
          const tokenActor = token?.actor;
          const tokenData = target;
          tokenData.dataset.actorUuid = tokenActor.uuid;
          KultRolls.rollHandler.bind(token?.actor, event, tokenData)();
        });
        return;
      }
    }

    const { fireMode, ability } = target.dataset;
    let { label } = target.dataset;

    const formula = target.dataset.formula || "1d20";
    if (formula === "initiative") {
      if (!actor) return ui.notifications.warn("KULT.Message.ActorNotFound", { localize: true });
      actor.rollInitiative({ createCombatants: true});
      return;
    }

    let score = parseInt(target.dataset.score);
    if (!!ability && !!actor) {
      score = actor.system.abilities[ability].total;
      label = `${label} (${score})`;
    } else if (!!ability) {
      return ui.notifications.warn("KULT.Message.NoToken", { localize: true });
    }

    const item = await fromUuid(target.dataset.itemUuid);
    const weapon = !!target.dataset.weapon;
    const terror = !!target.dataset.terror;
    const modType = target.dataset.modType || "score";
    const modifiers = !!target.dataset.modifiers ? [...target.dataset.modifiers] : [];

    let modifierList = {};
    if (weapon) {
      modifierList = CONFIG.KULT.attackModifiersList;
      if (!item.system.projectile) modifierList = Object.fromEntries(
        Object.entries(modifierList).filter(([k, v]) => !CONFIG.KULT.attackModifiers[k].projectile)
      );
    } else if (terror) {
      modifierList = CONFIG.KULT.terrorModifiersList;
    }
    const modifierSet = new SetField(new StringField({
      required: true, 
      blank: true, 
      choices: modifierList,
    }));

    const options = {
      actor, item, label, formula, score, weapon, 
      fireMode, modifiers
    };

    if (!score) return KultRolls.rollSubmitHandler(options);

    const icon = formula === "1d20" ? KultRolls.d20Icon : null;
    const allowLocation = weapon && !(["burst", "salvo"].includes(fireMode)) && !item.system.br;
    const template = await foundry.applications.handlebars
      .renderTemplate("systems/kult/templates/chat/roll_dialog.hbs", {
        config: CONFIG.KULT,
        modes: KultRolls.getRollModes(),
        actor, item, label, formula, weapon, terror, allowLocation, modifierSet,
        modType
    });
    let buttons = [
      {
        action: "roll",
        label: "KULT.Term.Roll",
        default: true,
        icon,
        class: "flex3",
        callback: (event, button, dialog) => ["roll", button.form]
      },
      {
        action: "double",
        label: "x2",
        default: false,
        icon,
        callback: (event, button, dialog) => ["double", button.form]
      },
      {
        action: "half",
        label: "x½",
        localize: false,
        default: false,
        icon,
        callback: (event, button, dialog) => ["half", button.form]
      }
    ];
    const method = await foundry.applications.api.DialogV2.wait({
      window: { title: label },
      classes: ["kult", "dialog"],
      position: {
        width: 500,
        height: "auto",
      },
      content: template,
      buttons,
      render: (event, dialog) => {},
      submit: async ([action, result]) => {
        const form = result;
        options["modType"] = form.elements.modType?.value || "score";
        let mods = modifiers;
        const manual = parseInt(form.elements.modifier.value) || 0;
        if (!!manual) {
          mods.push({
            number: manual,
            label: "KULT.Term.ManualModifier"
          });
        }
        const location = form.elements.location?.value;
        if (item?.system.br > 0) {
          options["location"] = "all";
        } else if (!!location) {
          options["location"] = location;
          const locationMod = CONFIG.KULT.hitLocationModifiers[location];
          mods.push({
            number: locationMod,
            label: CONFIG.KULT.hitLocations[location]
          });
        }
        if (!!form.elements.modifiers) {
          for (const m of form.elements.modifiers.value) {
            if (weapon) {
              mods.push({
                number: CONFIG.KULT.attackModifiers[m].modifier,
                label: CONFIG.KULT.attackModifiers[m].name,
                multiple: !!CONFIG.KULT.attackModifiers[m].multiple
              });
            } else if (terror) {
              mods.push({
                number: CONFIG.KULT.terrorModifiers[m].modifier,
                label: CONFIG.KULT.terrorModifiers[m].name,
                multiple: !!CONFIG.KULT.terrorModifiers[m].multiple
              });
            }
          }
        }
        options["multiplier"] = action === "double" ? 2 : (action === "half" ? 0.5 : null);
        options["modifiers"] = mods;
        options["mode"] = form.elements.mode.value || "public";
        KultRolls.rollSubmitHandler(options);
      }
    });
  }

  static async rollSubmitHandler(options) {
    const {
      actor, item, label, formula, weapon, modifiers, 
      location, mode, parry, fireMode, multiplier
    } = options;
    let { score } = options;
    if (!!multiplier) score = Math.round(score * multiplier);
    const modType = options.modType || "score";
    const oldEffect = options.effect;
    if (!!oldEffect && item?.system.rn) score = Math.round(score * 0.5);

    if (item && !await item.reduceAmmo()) return;

    // Does actor meet STR or AGL requirements of weapon?
    if (item?.type === "weapon" && item.system.penalty) {
      modifiers.unshift({
        number: -item.system.penalty,
        label: "KULT.Term.WeaponRequirements"
      });
    }

    if (item?.type === "weapon" && item.system.improvised) {
      modifiers.unshift({
        number: -3,
        label: "KULT.Term.ImprovisedWeapon"
      });
    }

    const woundPenalties = game.settings.get("kult", "woundPenalties");
    let wounds = 0;
    if (!!score && actor?.system.damageCapacity.lw.value > 0) {
      if (woundPenalties === "classic") {
        wounds += actor.system.damageCapacity.lw.value * -2;
      } else if (woundPenalties === "simplified") {
        wounds += -2;
      }
    }
    if (!!score && actor?.system.damageCapacity.sw.value > 0) {
      if (woundPenalties === "classic") {
        wounds += actor.system.damageCapacity.sw.value * -3;
      } else if (woundPenalties === "simplified") {
        wounds += -3;
      }
    }
    if (!!wounds) {
      modifiers.unshift({
        number: wounds,
        label: "KULT.Term.Wounds"
      });
    }

    let modifier = 0;
    let multiple = 1;
    for (const m of modifiers) {
      if (m.multiple) {
        multiple = multiple * m.number;
      } else {
        modifier += m.number;
      }
    }

    const roll = await KultRolls.getRollResult(formula);
    let total = roll.total;
    let total2 = null;
    if (modType === "throw") total = Math.round((total + modifier) * multiple);

    let hits = 0;

    if (!!modifiers.length) {
      if (modType === "score") {
        const multLabel = !!multiplier ?
          (multiplier === 2 ? "KULT.Term.DoubleScore" : "KULT.Term.HalfScore")
          : "KULT.Term.Score";
        modifiers.unshift({
          number: score,
          label: multLabel
        });
      } else {
        modifiers.unshift({
          number: roll.total,
          label: "KULT.Term.Throw"
        });
      }
    }

    if (modType === "score") score = Math.round((score + modifier) * multiple);
    let success = total <= score;

    const perfect = (!!score && total === 1) || (!!score && total <= Math.ceil(score * 0.1));
    if (perfect) success = true;

    let disaster = (!!score && total === 20) || (!!score && score <= 4 && total >= 19);
    if (disaster) success = false;
    if (disaster && score > 20) {
      const roll2 = await KultRolls.getRollResult("1d20");
      total2 = roll2.total;
      disaster = total2 === 20 || total2 > score - 20;
    }

    let effect = success ? score - total : -1;
    if (perfect) effect += 10;
    let quality = "KULT.Term.Failure";
    if (success) {
      if (fireMode === "burst") {
        const shotsRoll = await KultRolls.getRollResult("1d10");
        hits = Math.min(3, Math.ceil(shotsRoll.total / 3)); // 1-3 = 1 / 4-6 = 2 / 7-10 = 3
      } else if (fireMode === "salvo") {
        const shotsRoll = await KultRolls.getRollResult("2d5");
        hits = shotsRoll.total;
      } else {
        hits = 1;
      }

      quality = weapon ? 
        game.i18n.localize("KULT.Term.Success") : 
        Object.entries(CONFIG.KULT.effectQualities).reduce((a, [k, v]) => k <= effect ? v : a, "");
      if (hits > 1) {
        quality = `${quality} (${hits} ${game.i18n.localize("KULT.Term.Hits")})`;
      }
    }

    const resultCss = perfect ? "perfect" : disaster ? "disaster" : success ? "success" : "failure";

    let bonus = perfect ? 10 : 0;
    let penetration = 0;
    if (item && item.type === "weapon") {
      bonus += item.system.projectile ? item.system.projectileBonus : item.system.damageBonus;
      penetration = item.system.penetration;
    }

    const damage = !!oldEffect ? oldEffect - effect : 0;
    const messageData = JSON.stringify({
      formula, score, total, success, perfect, disaster, effect, 
      quality, location, resultCss, weapon, bonus, penetration, 
      modifiers, damage, oldEffect, parry, hits, total2
    });

    const template = await foundry.applications.handlebars
      .renderTemplate("systems/kult/templates/chat/roll.hbs", {
        config: CONFIG.KULT,
        actor, item, label, formula, score, total, success, perfect, 
        disaster, effect, quality, location, resultCss, weapon, bonus, 
        penetration, modifiers, damage, oldEffect, parry, hits, total2
    });

    let chatData = {
      speaker: ChatMessage.getSpeaker({ actor }),
      flavor: label,
      content: template,
      flags: {
        kult: {
          type: "roll",
          actorUuid: actor?.uuid,
          itemUuid: !!item ? item.uuid : null,
          messageData
        }
      }
    };
    chatData = ChatMessage.applyMode(chatData, mode);
    const message = await ChatMessage.create(chatData);
  }

  static async hitLocationHandler(event, target, mode = "public") {
    event.stopPropagation();

    const actor = target.dataset.actorUuid ? fromUuidSync(target.dataset.actorUuid) : this.actor;
    // if (!actor) return ui.notifications.warn("KULT.Message.ActorNotFound", { localize: true });

    const item = await fromUuid(target.dataset.itemUuid);
    // if (!item) return ui.notifications.warn("KULT.Message.ItemNotFound", { localize: true });

    const { bonus, penetration, damageType } = target.dataset;
    const name = item?.name || target.dataset.name;
    const lw = parseInt(target.dataset.lw);
    const sw = parseInt(target.dataset.sw);
    const fw = parseInt(target.dataset.fw);
    const hits = parseInt(target.dataset.hits) || 1;
    const wounds = item ? item.system.wounds : {lw, sw, fw};

    const label = hits > 1 ?
      `${name} ${game.i18n.localize("KULT.Term.HitLocations")}` :
      `${name} ${game.i18n.localize("KULT.Term.HitLocation")}`;
    const formula = target.dataset.formula || "1d20";
    const locationType = item ? 
      (item.system.projectile ? "projectile" : "melee")
      : target.dataset.locationType;

    let results = [];
    let location = [];
    for (let i = 0; i < hits; i++) {
      const roll = await KultRolls.getRollResult(formula);
      const total = roll.total;

      let loc = "";
      Object.entries(CONFIG.KULT.randomHitLocations[locationType]).forEach(([k, v]) => {
        loc = total >= k ? v : loc; 
      });
      const quality = CONFIG.KULT.hitLocations[loc];

      results.push({ total, location: loc, quality });
      location.push(loc);
    }

    location = JSON.stringify(location);

    const template = await foundry.applications.handlebars
      .renderTemplate("systems/kult/templates/chat/location.hbs", {
        config: CONFIG.KULT,
        actor, item, name, label, formula, bonus, penetration, results, location, 
        hits, lw, sw, fw, damageType, wounds
    });

    let chatData = {
      speaker: ChatMessage.getSpeaker({ actor }),
      flavor: label,
      content: template,
    };
    chatData = ChatMessage.applyMode(chatData, mode);
    const message = await ChatMessage.create(chatData);
  }

  static async damageHandler(event, target, mode = "public") {
    event.stopPropagation();

    const actor = target.dataset.actorUuid ? fromUuidSync(target.dataset.actorUuid) : this.actor;

    const { label, parry, damageType } = target.dataset;
    let location = null;
    try {
      location = JSON.parse(target.dataset.location);
    } catch (e) {
      location = [target.dataset.location];
    }

    const formula = target.dataset.formula || "1d20";

    const lw = parseInt(target.dataset.lw);
    const sw = parseInt(target.dataset.sw);
    const fw = parseInt(target.dataset.fw);
    const heavy = !!target.dataset.heavy;
    if (!lw || !sw || !fw) return;

    const item = await fromUuid(target.dataset.itemUuid);

    const damage = parseInt(target.dataset.damage);
    const oldEffect = parseInt(target.dataset.oldEffect) || 0;
    let bonus = parseInt(target.dataset.bonus) || 0;
    const penetration = parseInt(target.dataset.penetration) || 0;
    const showDefense = !damage && !parry;

    let results = [];
    for (const l of location) {
      let total = -1;
      if (!!parry || !!damage) {
        total = oldEffect;
        if (!!parry) {
          const roll = await KultRolls.getRollResult(formula);
          bonus = -roll.total;
        }
      } else {
        const roll = await KultRolls.getRollResult(formula);
        total = roll.total;
      }

      let effect = damage || (total + bonus);
      const entangle = item?.system.entangle ? effect : null;
      if (entangle) effect += -5;
      const halfEffect = Math.round(effect * 0.5);
      const doubleEffect = Math.round(effect * 2);
      const resultCode = getWound(effect, { lw, sw, fw, heavy });
      const halfResultCode = getWound(halfEffect, { lw, sw, fw, heavy });
      const doubleResultCode = getWound(doubleEffect, { lw, sw, fw, heavy });
      const quality = CONFIG.KULT.conditionStates[resultCode].name;
      const halfQuality = CONFIG.KULT.conditionStates[halfResultCode].name;
      const doubleQuality = CONFIG.KULT.conditionStates[doubleResultCode].name;
      const secondaryResultCode = CONFIG.KULT.conditionStates[resultCode].secondary;
      const secondaryHalfResultCode = CONFIG.KULT.conditionStates[halfResultCode].secondary;
      const secondaryDoubleResultCode = CONFIG.KULT.conditionStates[doubleResultCode].secondary;
      const secondaryQuality = CONFIG.KULT.conditionStates[secondaryResultCode].name;

      const entangleCode = entangle ? getWound(entangle, { lw, sw, fw }) : null;
      const entangleQuality = entangle ? CONFIG.KULT.conditionStates[entangleCode].name : null;

      results.push({
        total, effect, halfEffect, doubleEffect, resultCode, halfResultCode, doubleResultCode, 
        quality, halfQuality, doubleQuality, secondaryResultCode, secondaryHalfResultCode, 
        secondaryDoubleResultCode, secondaryQuality, entangle, entangleCode, entangleQuality,
        location: l
      });
    }

    const messageData = JSON.stringify({
      formula, bonus, penetration, results, showDefense, lw, sw, fw, heavy, damageType
    });

    const template = await foundry.applications.handlebars
      .renderTemplate("systems/kult/templates/chat/damage.hbs", {
        config: CONFIG.KULT,
        actor, item, label, formula, bonus, penetration, results, showDefense,
        lw, sw, fw, heavy, damageType
    });

    let chatData = {
      speaker: ChatMessage.getSpeaker({ actor }),
      flavor: label,
      content: template,
      flags: {
        kult: {
          type: "damage",
          actorUuid: actor?.uuid,
          itemUuid: !!item ? item.uuid : null,
          messageData
        }
      }
    };
    chatData = ChatMessage.applyMode(chatData, mode);
    const message = await ChatMessage.create(chatData);
  }

  static async parryHandler(event, target) {
    event.stopPropagation();

    const actor = target.dataset.actorUuid ? fromUuidSync(target.dataset.actorUuid) : this.actor;
    if (!actor) return ui.notifications.warn("KULT.Message.ActorNotFound", { localize: true });

    const { itemUuid } = target.dataset;
    const item = itemUuid ? await fromUuid(itemUuid) : null;
    if (!item) return ui.notifications.warn("KULT.Message.ItemNotFound", { localize: true });

    const { effect, bonus, location, penetration } = target.dataset;
    if (!effect) return;

    const user = game.user;
    const selectedTokens = user.targets.size ? [...user.targets] : canvas.tokens.controlled;

    if (!selectedTokens.length) {
      ui.notifications.warn("KULT.Message.NoToken", { localize: true });
      return;
    }

    const meleeGroup = game.settings.get("kult", "meleeGroup");
    const dodgeSkill = game.settings.get("kult", "dodgeSkill");
    const blockSkill = game.settings.get("kult", "blockSkill");

    selectedTokens.forEach(async (token) => {
      const opponent = token?.actor;

      const skills = opponent.items.filter((i) => 
        i.type === "skill" 
        && (
          i.system.group === meleeGroup && !item.system.rn
          || i.name === blockSkill && !item.system.rn
          || i.name === dodgeSkill
        )
      );
      if (!skills.length) return ui.notifications.warn("KULT.Message.NoApplicableSkillsFound", {
        format: { name: opponent.name }
      });

      await new KultDefendSheet({
        actor, item, effect, opponent, bonus, location, penetration
      }).render({ force: true });
    });
  }

  static async getRollResult(formula, data = {}) {
    const roll = await new Roll(formula, data).evaluate();

    if (game.modules.get("dice-so-nice")?.active) {
      const diceSoNiceRoll = {
        _evaluated: true,
        dice: roll.dice,
        options: { appearance: {} }
      };

      await game.dice3d.showForRoll(diceSoNiceRoll, game.user, true);
    }

    return roll;
  }

  static async itemDisplayHandler(event, target) {
    event.stopPropagation();

    const actor = target.dataset.actorUuid ? fromUuidSync(target.dataset.actorUuid) : this.actor;
    if (!actor) return ui.notifications.warn("KULT.Message.ActorNotFound", { localize: true });

    const { itemUuid } = target.dataset;
    const item = itemUuid ? await fromUuid(itemUuid) : null;
    if (item) item.display();
  }

  static async itemRollHandler(event, target) {
    event.stopPropagation();

    const actor = target.dataset.actorUuid ? fromUuidSync(target.dataset.actorUuid) : this.actor;
    if (!actor) return ui.notifications.warn("KULT.Message.ActorNotFound", { localize: true });

    const { itemUuid } = target.dataset;
    const item = itemUuid ? await fromUuid(itemUuid) : null;
    if (item) item.roll();
  }

  static async accidentHandler(event, target) {
    event.stopPropagation();

    const {
      name, next, locationType, location, damageType, lw, sw, fw, bonus
    } = target.dataset;

    const dialog = await foundry.applications.api.DialogV2.input({
      window: { title: "KULT.Term.Bonus" },
      content: `<input name="bonus" type="number" step="1" value="${bonus}" autofocus>`,
      ok: {
        label: "KULT.Term.Accept"
      }
    });
    if (!dialog) return;

    const dataset = {...target.dataset};
    dataset.bonus = dialog.bonus;

    if (next === "hitLocation") {
      KultRolls.hitLocationHandler.bind(this, new PointerEvent("pointerdown"), { dataset })();
    } else if (next === "damage") {
      dataset.label = name;
      KultRolls.damageHandler.bind(this, new PointerEvent("pointerdown"), { dataset })();
    }
  }

  static async damageRollHander(event, target) {
    event.stopPropagation();

    const actor = target.dataset.actorUuid ? fromUuidSync(target.dataset.actorUuid) : this.actor;
    if (!actor) return ui.notifications.warn("KULT.Message.ActorNotFound", { localize: true });

    const {
      itemUuid, bonus, penetration, location, damage, oldEffect, parry, hits
     } = target.dataset;
    const item = itemUuid ? await fromUuid(itemUuid) : null;
    if (item) item.damageRoll({ actor, bonus, penetration, location, damage, oldEffect, parry, hits });
  }

  static getRollModes() {
    return {
      public: "CHAT.MODES.public",
      gm: "CHAT.MODES.gm",
      blind: "CHAT.MODES.blind",
      self: "CHAT.MODES.self",
    };
  }
}

export { KultRolls };
