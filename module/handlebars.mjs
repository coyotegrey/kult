export function registerHandlebarsHelpers() {
  Handlebars.registerHelper("equals", function(first, second) {
    return first === second;
  });

  Handlebars.registerHelper("notEquals", function(first, second) {
    return first !== second;
  });

  Handlebars.registerHelper("less", function(first, second) {
    return (parseInt(first) || 0) < (parseInt(second) || 0);
  });

  Handlebars.registerHelper("lessEqual", function(first, second) {
    return (parseInt(first) || 0) <= (parseInt(second) || 0);
  });

  Handlebars.registerHelper("greater", function(first, second) {
    return (parseInt(first) || 0) > (parseInt(second) || 0);
  });

  Handlebars.registerHelper("greaterEqual", function(first, second) {
    return (parseInt(first) || 0) >= (parseInt(second) || 0);
  });

  Handlebars.registerHelper("empty", function(obj) {
    return Object.keys(obj).length === 0;
  });

  Handlebars.registerHelper("contains", function(set, value) {
    if (!set) return false;
    return [...set].includes(value);
  });

  Handlebars.registerHelper("isArray", function(value) {
    return Array.isArray(value);
  });

  Handlebars.registerHelper("repeat", function(n, block) {
    let result = "";
    for (let i = 0; i < n; i++)
      result += block.fn(i);
    return result;
  });

  Handlebars.registerHelper("modifier", function(value) {
    if (value && !parseInt(value)) return value;
    const i = parseInt(value) || 0;
    return i >= 0 ? `+${i}` : i;
  });

  Handlebars.registerHelper("cost", function(text) {
    const formatted = Handlebars.escapeExpression(text).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ",") || "0";
    const result = `\$${formatted}`;
    return new Handlebars.SafeString(result);
  });

  Handlebars.registerHelper("length", function(text) {
    return game.i18n.format("KULT.Message.Length", { length: text || "" });
  });

  Handlebars.registerHelper("itemLength", function(text) {
    return game.i18n.format("KULT.Message.ItemLength", { length: text || "" });
  });

  Handlebars.registerHelper("weight", function(text) {
    return game.i18n.format("KULT.Message.Weight", { weight: text || "" });
  });

  Handlebars.registerHelper("damageLine", function(wounds) {
    const label = wounds.heavy ? "KULT.Message.HeavyDamageLine" : "KULT.Message.DamageLine";
    return game.i18n.format(label, {
      scr: `1-${wounds.lw-1}`,
      lw: `${wounds.lw}-${wounds.sw-1}`,
      sw: `${wounds.sw}-${wounds.fw-1}`,
      fw: `${wounds.fw}+`,
    });
  });

  Handlebars.registerHelper("damageEntry", function(wounds, type) {
    switch(type) {
      case "scr":
        return `1-${wounds.lw-1}`;
      case "lw":
        return`${wounds.lw}-${wounds.sw-1}`;
      case "sw":
        return `${wounds.sw}-${wounds.fw-1}`;
      case "fw":
        return `${wounds.fw}+`;
      default:
        return "";
    }
  });

  Handlebars.registerHelper("actionLabel", function(value) {
    let actions = parseInt(value) || 0;
    if (actions === 0) {
      actions = "1/2";
    } else if (actions < 0) {
      actions = "1/3";
    }
    return actions;
  });

  Handlebars.registerHelper("scr", function(wounds) {
    return `1-${wounds.lw-1}`;
  });
  Handlebars.registerHelper("lw", function(wounds) {
    return `${wounds.lw}-${wounds.sw-1}`;
  });
  Handlebars.registerHelper("sw", function(wounds) {
    return `${wounds.sw}-${wounds.fw-1}`;
  });
  Handlebars.registerHelper("fw", function(wounds) {
    return `${wounds.fw}+`;
  });

  Handlebars.registerHelper("coverage", function(covers) {
    let coverage = "";
    covers.forEach((i) => {
      const label = game.i18n.localize(CONFIG.KULT.hitLocations[i]);
      coverage = coverage !== "" ? `${coverage}, ${label}`: label;
    });
    if (Object.keys(CONFIG.KULT.hitLocations).every(e => covers.has(e))) {
      coverage = game.i18n.localize("KULT.Term.WholeBody");
    } else if (Object.keys(CONFIG.KULT.hitLocations).filter(i => i !== "head").every(e => covers.has(e))) {
      coverage = game.i18n.localize("KULT.Term.WholeBodyExceptHead");
    }
    return coverage;
  });
}

export async function preloadHandlebarsTemplates() {
  const partials = {
    formGroup: "systems/kult/templates/part/form-group.hbs",
    damageCapacity: "systems/kult/templates/actor/part/damage-capacity.hbs",
    npcDamageCapacity: "systems/kult/templates/actor/npc/part/damage-capacity.hbs",
    ekg: "systems/kult/templates/actor/part/ekg.hbs",
    skills: "systems/kult/templates/actor/part/skills.hbs",
    traits: "systems/kult/templates/actor/part/traits.hbs",
    npcField: "systems/kult/templates/actor/npc/part/field.hbs",
    equipment: "systems/kult/templates/item/part/equipment.hbs",
  };

  return foundry.applications.handlebars.loadTemplates(partials);
}