import { KultRolls } from "./rolls.mjs";
import { KultGrid } from "./grid.mjs";
import { getWound } from "./utils.mjs";

export class KultChatLog extends foundry.applications.sidebar.tabs.ChatLog {

  static DEFAULT_OPTIONS = {
    classes: ["kult", "chat"],
    actions: {
      roll: KultRolls.rollHandler,
      itemRoll: KultRolls.itemRollHandler,
      spendEndurance: KultChatLog.spendEnduranceHandler,
      damage: KultRolls.damageHandler,
      damageRoll: KultRolls.damageRollHander,
      hitLocation: KultRolls.hitLocationHandler,
      parry: KultRolls.parryHandler,
      wound: KultChatLog.woundHandler,
      knockout: KultChatLog.knockoutHandler,
      restrain: KultChatLog.restrainHandler,
      terror: KultChatLog.terrorHandler,
      avatar: KultChatLog.avatarHandler,
      editEffect: KultChatLog.editEffectHandler,
      discard: KultChatLog.discardHandler,
      blast: KultChatLog.blastHandler,
    },
  };

  static async spendEnduranceHandler(event, target) {
    const actor = target.dataset.actorUuid ? fromUuidSync(target.dataset.actorUuid) : this.actor;
    if (!actor) return ui.notifications.warn("KULT.Message.ActorNotFound", { localize: true });

    const item = target.dataset.itemUuid ? await fromUuid(target.dataset.itemUuid) : null;
    if (!item) return ui.notifications.warn("KULT.Message.ItemNotFound", { localize: true });
    if (item.type !== "skill" || item.system.category !== "magic") return;

    actor.reduceEndurance(item.system.spell.enduranceSkill);
  }

  static async terrorHandler(event, target) {
    event.stopPropagation();

    const actor = target.dataset.actorUuid ? fromUuidSync(target.dataset.actorUuid) : this.actor;
    if (!actor) return ui.notifications.warn("KULT.Message.ActorNotFound", { localize: true });

    const terror = actor.system.terror || 0;
    const label = `${actor.name} ${game.i18n.localize("KULT.Term.TerrorThrow")} (${terror})`;
    const modifiers = [{
      number: terror,
      label: "KULT.Term.Terror"
    }];

    const user = game.user;
    const selectedTokens = user.targets.size ? [...user.targets] : canvas.tokens.controlled;

    if (!selectedTokens.length) {
      ui.notifications.warn("KULT.Message.NoToken", { localize: true });
      return;
    }

    selectedTokens.forEach(async (token) => {
      const opponent = token?.actor;

      const score = opponent.system.abilities.ego.total;

      const dataset = {
        actorUuid: opponent.uuid,
        modType: "throw",
        terror: true,
        label, score, modifiers
      };

      KultRolls.rollHandler.bind(this, new PointerEvent("pointerdown"), { dataset })();
    });
  }

  static async woundHandler(event, target) {
    event.stopPropagation();

    const actor = target.dataset.actorUuid ? await fromUuid(target.dataset.actorUuid) : this.actor;

    const item = target.dataset.itemUuid ? await fromUuid(target.dataset.itemUuid) : null;
    if (item && item.type !== "weapon") return ui.notifications.warn("KULT.Message.ItemNotWeapon", { localize: true });

    const { wound, lw, sw, fw } = target.dataset;
    if (!wound || !CONFIG.KULT.woundTypes.includes(wound)) return;

    const location = target.dataset.location || "all";
    const effect = parseInt(target.dataset.effect) || 0;
    const penetration = parseInt(target.dataset.penetration) || 0;
    const multiplier = parseFloat(target.dataset.multiplier) || 1.0;
    const secondary = !!target.dataset.secondary; // secondary blast

    const damageType = target.dataset.damageType || (item?.system.projectile || item?.system.br ? "fa" : "mel");
    const wounds = item ? item.system.wounds : {lw, sw, fw, heavy};
    const heavy = item ? item.system.wounds.heavy : !!target.dataset.heavy;

    const woundLabel = game.i18n.localize(CONFIG.KULT.conditionStates[wound].name);

    const user = game.user;
    const selectedTokens = user.targets.size ? [...user.targets] : canvas.tokens.controlled;

    if (!selectedTokens.length) {
      ui.notifications.warn("KULT.Message.NoToken", { localize: true });
      return;
    }

    selectedTokens.forEach(async (token) => {
      const opponent = token?.actor;

      let tokenEffect = effect;
      let tokenWound = wound;
      let tokenWoundLabel;
      let amount = 1;
      let armorUsed = false;
      let text = "KULT.Message.Wound";
      let template = "";

      // if we know the damage type, apply armor
      if (damageType) {
        let protection = opponent.system.armor[location][damageType] || 0;
        if (protection > 0) {
          armorUsed = true;
          protection = Math.max(0, protection - penetration);
          tokenEffect += -protection;
          tokenWound = getWound(tokenEffect, wounds);
        }
      }

      // if invulnerable or vulnerable, halve damage after armor
      if (multiplier !== 1.0) {
        const mult = Math.round(tokenEffect * multiplier);
        tokenWound = getWound(mult, wounds);
      }

      // if secondary, use secondary damage
      if (secondary) {
        tokenWound = CONFIG.KULT.conditionStates[tokenWound].secondary;
      }

      // if heavy wound and creature, change wound to creature version
      if (["character", "npc"].includes(opponent.type) && heavy) {
        amount = CONFIG.KULT.conditionStates[tokenWound].creatureNumber;
        tokenWound = CONFIG.KULT.conditionStates[tokenWound].creature;
      }

      // now that we know the actual wound(s), reduce fw if limb
      if (tokenWound === "fw" && ["rarm", "larm", "rleg", "lleg"].includes(location)) {
        tokenWound = "sw";
      }

      // inflict the wound we came up with
      if (tokenWound !== "none") {
        await opponent.inflictWound(tokenWound, amount);
      }

      // build a template
      tokenWoundLabel = game.i18n.localize(CONFIG.KULT.conditionStates[tokenWound].name);
      if (amount > 1) tokenWoundLabel = `${tokenWoundLabel} x ${amount}`;
      // 1) if no wound, then use none template
      if (tokenWound === "none") {
        text = "KULT.Message.NoWound";
      // 2) if wound reduced by armor
      } else if (armorUsed) {
        text = "KULT.Message.ArmorWound";
      // 3) else wound
      }
      template = game.i18n.format(text, { name: opponent.name, original: woundLabel, new: tokenWoundLabel });
      // - we'll ignore half, secondary, and heavy becuase they should already know, but could get more complex
      // include consequences if lw or sw (i guess not fatal...)
      let consequences = "";
      if (["lw", "sw"].includes(tokenWound)) {
        const linkLabel = `${game.i18n.localize("KULT.Ability.con.long")} ${game.i18n.localize("KULT.Term.Throw")}`;
        const link = new foundry.utils.StringNode("a", {
          "data-action": "roll",
          "data-ability": "con",
          "data-label": linkLabel,
          "data-tooltip": linkLabel,
        });
        link.appendChild(game.i18n.localize("KULT.Ability.con.long"));

        const unconscious = new foundry.utils.StringNode("a", {
          "data-action": "knockout",
        });
        unconscious.appendChild(game.i18n.localize("KULT.Term.Unconscious"));

        const d20Label = `${game.i18n.localize("KULT.Term.Roll")} 1d20`;
        const d20 = new foundry.utils.StringNode("a", {
          "data-action": "roll",
          "data-label": d20Label,
          "data-tooltip": d20Label,
        });
        d20.appendChild("1d20");

        const d10Label = `${game.i18n.localize("KULT.Term.Roll")} 1d10`;
        const d10 = new foundry.utils.StringNode("a", {
          "data-action": "roll",
          "data-formula": "1d10",
          "data-label": d10Label,
          "data-tooltip": d10Label,
        });
        d10.appendChild("1d10");

        consequences = game.i18n.format(
          CONFIG.KULT.conditionStates[tokenWound].consequences, { link, unconscious, d20, d10 }
        );
        consequences = `<p class="block">${consequences}</p>`;
      }
      // send to chat
      const chatData = {
        speaker: ChatMessage.getSpeaker({ actor: opponent }),
        content: `<p>${template}</p>${consequences}`,
      };
      const message = await ChatMessage.create(chatData);
    });
  }

  static async restrainHandler(event, target) {
    event.stopPropagation();

    const actor = target.dataset.actorUuid ? fromUuidSync(target.dataset.actorUuid) : this.actor;

    const item = target.dataset.itemUuid ? await fromUuid(target.dataset.itemUuid) : null;
    if (item && item.type !== "weapon" && !item.system.entangle)
      return ui.notifications.warn("KULT.Message.ItemNotWeapon", { localize: true });

    const { location, damageType, lw, sw, fw } = target.dataset;
    let { wound } = target.dataset;
    const effect = parseInt(target.dataset.effect) || 0;

    if (!wound || !CONFIG.KULT.woundTypes.includes(wound)) return;
    const woundLabel = game.i18n.localize(CONFIG.KULT.conditionStates[wound].name);
    const infoLabel = item.system.entangle === "grip" ? "KULT.Message.Grappled" : "KULT.Message.Entangled";
    const ability = item.system.entangle === "grip" ? "str" : "agl";
    const info = item.system.entangle === "grip" ? "grappled" : "entangled";

    const user = game.user;
    const selectedTokens = user.targets.size ? [...user.targets] : canvas.tokens.controlled;

    if (!selectedTokens.length) {
      ui.notifications.warn("KULT.Message.NoToken", { localize: true });
      return;
    }

    selectedTokens.forEach(async (token) => {
      const opponent = token?.actor;

      await opponent.restrain();

      const template = game.i18n.format(
        infoLabel, { name: opponent.name, wound: woundLabel }
      );

      const linkLabel = `${game.i18n.localize(`KULT.Ability.${ability}.long`)} ${game.i18n.localize("KULT.Term.Throw")}`;
      const link = new foundry.utils.StringNode("a", {
        "data-action": "roll",
        "data-ability": ability,
        "data-label": linkLabel,
        "data-tooltip": linkLabel,
      });
      link.appendChild(game.i18n.localize(`KULT.Ability.${ability}.long`));

      let consequences = game.i18n.format(
        CONFIG.KULT.conditionStates[wound][info], { link }
      );
      consequences = `<p class="block">${consequences}</p>`;

      const chatData = {
        speaker: ChatMessage.getSpeaker({ actor: opponent }),
        content: `<p>${template}</p>${consequences}`,
      };
      const message = await ChatMessage.create(chatData);
    });
  }

  static async knockoutHandler(event, target) {
    event.stopPropagation();

    const user = game.user;
    const selectedTokens = user.targets.size ? [...user.targets] : canvas.tokens.controlled;

    if (!selectedTokens.length) {
      ui.notifications.warn("KULT.Message.NoToken", { localize: true });
      return;
    }

    selectedTokens.forEach(async (token) => {
      const opponent = token?.actor;

      await opponent.knockout();

      const template = game.i18n.format(
        "KULT.Message.Unconscious", { name: opponent.name }
      );

      const chatData = {
        speaker: ChatMessage.getSpeaker({ actor: opponent }),
        content: `<p>${template}</p>`,
      };
      const message = await ChatMessage.create(chatData);
    });
  }

  static async avatarHandler(event, target) {
    event.stopPropagation();

    const uuid = target.dataset.uuid;
    const actor = fromUuidSync(uuid);
    const token = actor?.token?.object ?? actor?.getActiveTokens()[0];
    if ( !token || !actor.testUserPermission(game.user, "OBSERVER")) return;
    const releaseOthers = !event.shiftKey;
    if ( token.controlled ) {
      token.release();
    } else {
      token.control({ releaseOthers });
      return canvas.animatePan(token.center);
    }
  }

  static async editEffectHandler(event, target) {
    const { resultId } = target.dataset;

    const messageTag = target.closest(".chat-message");
    const messageId = messageTag.dataset.messageId;
    const message = game.messages.get(messageId);
    if (!message) return;

    const type = message.getFlag("kult", "type");
    const actorUuid = message.getFlag("kult", "actorUuid");
    const actor = await fromUuid(actorUuid);
    const itemUuid = message.getFlag("kult", "itemUuid");
    const item = await fromUuid(itemUuid);
    let messageData = null;
    try {
      messageData = foundry.utils.deepClone(JSON.parse(message.getFlag("kult", "messageData")));
    } catch (e) {
      return;
    }

    const dialog = await foundry.applications.api.DialogV2.input({
      window: { title: "KULT.Message.EffectAdjustment" },
      content: '<input name="adjustment" type="number" step="1" autofocus>',
      ok: {
        label: "KULT.Term.Accept"
      }
    });
    if (!dialog || dialog.adjustment === null) return;

    const label = message.flavor;
    let template = "";

    if (type === "roll") {

      const {
        formula, score, total, success, perfect, disaster, 
        location, resultCss, weapon, bonus, penetration, 
        modifiers, damage, oldEffect, parry, hits, total2
      } = messageData;
      let { effect, quality } = messageData;

      effect += dialog.adjustment;
      quality = Object.entries(CONFIG.KULT.effectQualities).reduce((a, [k, v]) => k <= effect ? v : a, "");
      quality = `${game.i18n.localize(quality)} (${game.i18n.format("KULT.Message.AdjustedBy", { value: dialog.adjustment })})`;

      template = await foundry.applications.handlebars
        .renderTemplate("systems/kult/templates/chat/roll.hbs", {
          config: CONFIG.KULT,
          actor, item, label, formula, score, total,
          success, perfect, disaster, effect, quality, location,
          resultCss, weapon, bonus, penetration, modifiers, damage,
          oldEffect, parry, hits
      });

    } else if (type === "damage") {

      const {
        formula, bonus, penetration, results, showDefense, lw, sw, fw, heavy, damageType
      } = messageData;
      results[resultId].effect += dialog.adjustment;
      results[resultId].entangle = results[resultId].entangle ? results[resultId].entangle + dialog.adjustment : null;
      results[resultId].halfEffect = Math.round(results[resultId].effect * 0.5);
      results[resultId].doubleEffect = results[resultId].effect * 2;
      results[resultId].resultCode = getWound(results[resultId].effect, { lw, sw, fw, heavy });
      results[resultId].halfResultCode = getWound(results[resultId].halfEffect, { lw, sw, fw, heavy });
      results[resultId].doubleResultCode = getWound(results[resultId].doubleEffect, { lw, sw, fw, heavy });
      results[resultId].quality = CONFIG.KULT.conditionStates[results[resultId].resultCode].name;
      results[resultId].halfQuality = CONFIG.KULT.conditionStates[results[resultId].halfResultCode].name;
      results[resultId].doubleQuality = CONFIG.KULT.conditionStates[results[resultId].doubleResultCode].name;

      const adjustment = game.i18n.format("KULT.Message.AdjustedBy", { value: dialog.adjustment });
      results[resultId].quality = `${game.i18n.localize(results[resultId].quality)} (${adjustment})`;
      results[resultId].halfQuality = `${game.i18n.localize(results[resultId].halfQuality)} (${adjustment})`;
      results[resultId].doubleQuality = `${game.i18n.localize(results[resultId].doubleQuality)} (${adjustment})`;
      
      results[resultId].entangleCode = results[resultId].entangle ?
        getWound(results[resultId].entangle, { lw, sw, fw }) : null;
      results[resultId].entangleQuality = results[resultId].entangle ?
        CONFIG.KULT.conditionStates[results[resultId].entangleCode].name : null;
      if (item?.system.entangle === "entangle") {
        results[resultId].entangleQuality = `${game.i18n.localize(results[resultId].entangleQuality)} (${game.i18n.format("KULT.Message.AdjustedBy", { value: dialog.adjustment })})`;
      }

      template = await foundry.applications.handlebars
        .renderTemplate("systems/kult/templates/chat/damage.hbs", {
          config: CONFIG.KULT,
          actor, item, label, formula, bonus, penetration, results, showDefense,
          lw, sw, fw, heavy, damageType
      });
      
    }

    if (template) {
      message.update({
        content: template,
        flags: {
          kult: {
            type,
            actorUuid: actor?.uuid,
            itemUuid: !!item ? item.uuid : null,
            messageData: JSON.stringify(messageData)
          }
        }
      });
    }
  }

  static async discardHandler(event, target) {
    event.stopPropagation();

    const actor = target.dataset.actorUuid ? fromUuidSync(target.dataset.actorUuid) : this.actor;
    if (!actor) return ui.notifications.warn("KULT.Message.ActorNotFound", { localize: true });

    const item = await fromUuid(target.dataset.itemUuid);
    if (!item) return ui.notifications.warn("KULT.Message.ItemNotFound", { localize: true });
    if (!item.system.consumable) return;

    if (item.system.quantity > 1) {
      await item.update({
        "system.quantity": item.system.quantity - 1
      });
    } else {
      const proceed = await foundry.applications.api.DialogV2.confirm({
      content: game.i18n.format("KULT.Message.ConfirmItemDelete", { item: item.name }),
      rejectClose: false,
      modal: true
    });
    if (proceed) return item.delete();
    }
  }

  static async blastHandler(event, target) {
    event.preventDefault();
    event.stopPropagation();

    const item = await fromUuid(target.dataset.itemUuid);
    if (!item) return ui.notifications.warn("KULT.Message.ItemNotFound", { localize: true });
    if (item.type !== "weapon" || !item.system.br) return;

    KultGrid.createBlast(item);
  }
}

export class KultChatMessage extends ChatMessage {
  async renderHTML(options={}) {
    const html = await super.renderHTML(options);

    const actor = this.getAssociatedActor();

    let img;
    let nameText;
    if ( this.isContentVisible ) {
      img = actor?.img ?? this.author.avatar;
      nameText = this.alias;
    } else {
      img = this.author.avatar;
      nameText = this.author.name;
    }

    const avatar = actor ? document.createElement("a") : document.createElement("div");
    avatar.classList.add("avatar");
    if ( actor ) {
      avatar.dataset.action = "avatar";
      avatar.dataset.uuid = actor.uuid;
    }
    const avatarImg = document.createElement("img");
    Object.assign(avatarImg, { src: img, alt: nameText });
    avatar.append(avatarImg);

    const name = document.createElement("span");
    name.classList.add("name-stacked");
    const title = document.createElement("span");
    title.classList.add("title");
    title.append(nameText);
    name.append(title);

    const subtitle = document.createElement("span");
    subtitle.classList.add("subtitle");
    if ( this.whisper.length ) subtitle.innerText = html.querySelector(".whisper-to")?.innerText ?? "";
    if ( (nameText !== this.author?.name) && !subtitle.innerText.length ) subtitle.innerText = this.author?.name ?? "";

    name.appendChild(subtitle);

    const sender = html.querySelector(".message-sender");
    sender?.replaceChildren(avatar, name);
    html.querySelector(".whisper-to")?.remove();

    return html;
  }

  getAssociatedActor() {
    if ( this.speaker.scene && this.speaker.token ) {
      const scene = game.scenes.get(this.speaker.scene);
      const token = scene?.tokens.get(this.speaker.token);
      if ( token ) return token.actor;
    }
    return game.actors.get(this.speaker.actor);
  }
}
