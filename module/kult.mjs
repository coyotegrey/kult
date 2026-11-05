import { KultActor, KultItem, KultTokenDocument } from "./documents.mjs";
import { KultCharacterSheet, KultNpcSheet } from "./actor-sheet.mjs";
import { 
  KultSkillSheet, KultMartialArtSheet, KultWeaponSheet, KultArmorSheet, 
  KultEquipmentSheet, KultTraitSheet
} from "./item-sheet.mjs";
import { 
  CharacterDataModel, NpcDataModel, SkillDataModel, MartialArtDataModel, KiForceDataModel, 
  WeaponDataModel, ArmorDataModel, EquipmentDataModel, DarkSecretDataModel, 
  DisadvantageDataModel, AdvantageDataModel, LimitationDataModel, PowerDataModel
} from "./data-models.mjs";

import { KultChatLog, KultChatMessage } from "./chat.mjs";
import { KultCombat, KultCombatTracker } from "./combat.mjs";
import { KultTokenRuler } from "./grid.mjs";
import { KultSidebar, KultMenu } from "./sidebar.mjs";
import { KULT } from "./config.mjs";
import { registerHandlebarsHelpers, preloadHandlebarsTemplates } from "./handlebars.mjs";

const { StringField, ArrayField } = foundry.data.fields;

Hooks.once("init", () => {
  console.log(` _   __      _ _   
| | / /     | | |  
| |/ / _   _| | |_ 
|    \\| | | | | __|
| |\\  \\ |_| | | |_ 
\\_| \\_/\\__,_|_|\\__|`);

  // Add custom constants for configuration.
  CONFIG.KULT = KULT;
  // CONFIG.debug.hooks = true;

  game.kult = {
    rollItemMacro: rollItemMacro
  };

  // Set an initiative formula for the system
  CONFIG.Combat.initiative = {
    formula: "1d10 + @initiative"
  };

  // Configure custom Document implementations.
  CONFIG.Actor.documentClass = KultActor;
  CONFIG.Item.documentClass = KultItem;
  CONFIG.Token.documentClass = KultTokenDocument;
  CONFIG.ChatMessage.documentClass = KultChatMessage;
  CONFIG.ui.chat = KultChatLog;
  CONFIG.Token.rulerClass = KultTokenRuler;
  CONFIG.Combat.documentClass = KultCombat;
  CONFIG.ui.combat = KultCombatTracker;
  CONFIG.ui.sidebar = KultSidebar;
  CONFIG.ui.kultMenu = KultMenu;

  // Register sheet application classes
  foundry.documents.collections.Actors.registerSheet("kult", KultCharacterSheet, {
    label: "KULT.Term.Character",
    types: ["character"],
    makeDefault: true,
  });
  foundry.documents.collections.Actors.registerSheet("kult", KultNpcSheet, {
    label: "KULT.Term.NPC",
    types: ["npc"],
    makeDefault: false,
  });
  foundry.documents.collections.Items.registerSheet("kult", KultSkillSheet, {
    label: "KULT.Term.Skill",
    types: ["skill"],
    makeDefault: true,
  });
  foundry.documents.collections.Items.registerSheet("kult", KultMartialArtSheet, {
    label: "KULT.Term.MartialArt",
    types: ["martialArt"],
    makeDefault: true,
  });
  foundry.documents.collections.Items.registerSheet("kult", KultTraitSheet, {
    label: "KULT.Term.KiForce",
    types: ["kiForce"],
    makeDefault: true,
  });
  foundry.documents.collections.Items.registerSheet("kult", KultWeaponSheet, {
    label: "KULT.Term.Weapon",
    types: ["weapon"],
    makeDefault: true,
  });
  foundry.documents.collections.Items.registerSheet("kult", KultArmorSheet, {
    label: "KULT.Term.Armor",
    types: ["armor"],
    makeDefault: true,
  });
  foundry.documents.collections.Items.registerSheet("kult", KultEquipmentSheet, {
    label: "KULT.Term.Equipment",
    types: ["equipment"],
    makeDefault: true,
  });
  foundry.documents.collections.Items.registerSheet("kult", KultTraitSheet, {
    label: "KULT.Term.DarkSecret",
    types: ["darkSecret"],
    makeDefault: true,
  });
  foundry.documents.collections.Items.registerSheet("kult", KultTraitSheet, {
    label: "KULT.Term.Disadvantage",
    types: ["disadvantage"],
    makeDefault: true,
  });
  foundry.documents.collections.Items.registerSheet("kult", KultTraitSheet, {
    label: "KULT.Term.Advantage",
    types: ["advantage"],
    makeDefault: true,
  });
  foundry.documents.collections.Items.registerSheet("kult", KultTraitSheet, {
    label: "KULT.Term.Limitation",
    types: ["limitation"],
    makeDefault: true,
  });
  foundry.documents.collections.Items.registerSheet("kult", KultTraitSheet, {
    label: "KULT.Term.Power",
    types: ["power"],
    makeDefault: true,
  });

  // Register system settings
  game.settings.register("kult", "livingStandard", {
    name: "KULT.Settings.LivingStandard.Name",
    hint: "KULT.Settings.LivingStandard.Hint",
    default: "original",
    type: new StringField({
      required: true,
      blank: false,
      choices: CONFIG.KULT.livingStandardTypes,
      initial: "original",
    }),
    scope: "world",
    config: true,
    requiresReload: true,
  });
  game.settings.register("kult", "woundPenalties", {
    name: "KULT.Settings.WoundPenalties.Name",
    hint: "KULT.Settings.WoundPenalties.Hint",
    default: "simplified",
    type: new StringField({
      required: true,
      blank: false,
      choices: CONFIG.KULT.woundPenaltyTypes,
      initial: "simplified",
    }),
    scope: "world",
    config: true,
    requiresReload: true,
  });
  game.settings.register("kult", "skillsCompendium", {
    name: "KULT.Settings.SkillsPack.Name",
    hint: "KULT.Settings.SkillsPack.Hint",
    default: "kult.skills",
    type: String,
    scope: "world",
    config: true,
    requiresReload: true,
  });
  game.settings.register("kult", "projectileGroup", {
    name: "KULT.Settings.ProjectileGroup.Name",
    hint: "KULT.Settings.ProjectileGroup.Hint",
    default: "Projectile weapons",
    type: String,
    scope: "world",
    config: true,
    requiresReload: true,
  });
  game.settings.register("kult", "meleeGroup", {
    name: "KULT.Settings.MeleeGroup.Name",
    hint: "KULT.Settings.MeleeGroup.Hint",
    default: "Melee and Throwing weapons",
    type: String,
    scope: "world",
    config: true,
    requiresReload: true,
  });
  game.settings.register("kult", "maneuverGroup", {
    name: "KULT.Settings.ManeuverGroup.Name",
    hint: "KULT.Settings.ManeuverGroup.Hint",
    default: "Budo maneuvers",
    type: String,
    scope: "world",
    config: true,
    requiresReload: true,
  });
  game.settings.register("kult", "unarmedSkill", {
    name: "KULT.Settings.UnarmedSkill.Name",
    hint: "KULT.Settings.UnarmedSkill.Hint",
    default: "Unarmed combat",
    type: String,
    scope: "world",
    config: true,
    requiresReload: true,
  });
  game.settings.register("kult", "dodgeSkill", {
    name: "KULT.Settings.DodgeSkill.Name",
    hint: "KULT.Settings.DodgeSkill.Hint",
    default: "Dodge",
    type: String,
    scope: "world",
    config: true,
    requiresReload: true,
  });
  game.settings.register("kult", "blockSkill", {
    name: "KULT.Settings.BlockSkill.Name",
    hint: "KULT.Settings.BlockSkill.Hint",
    default: "Block",
    type: String,
    scope: "world",
    config: true,
    requiresReload: true,
  });
  game.settings.register("kult", "autoSkill", {
    name: "KULT.Settings.AutoSkill.Name",
    hint: "KULT.Settings.AutoSkill.Hint",
    default: "Automatic weapons",
    type: String,
    scope: "world",
    config: true,
    requiresReload: true,
  });

  const livingStandardType = game.settings.get("kult", "livingStandard");
  CONFIG.KULT.livingStandardChoices = livingStandardType === "original" ?
    Object.fromEntries(
      Object.entries(KULT.livingStandards).map(([k, v]) => [k, v.category])
    ) :
    Object.fromEntries(
      Object.entries(KULT.modernLivingStandards).map(([k, v]) => [k, v.category])
    );

  // Configure System Data Models.
  CONFIG.Actor.dataModels = {
    character: CharacterDataModel,
    npc: NpcDataModel,
  };
  CONFIG.Item.dataModels = {
    skill: SkillDataModel,
    martialArt: MartialArtDataModel,
    kiForce: KiForceDataModel,
    weapon: WeaponDataModel,
    armor: ArmorDataModel,
    equipment: EquipmentDataModel,
    darkSecret: DarkSecretDataModel,
    disadvantage: DisadvantageDataModel,
    advantage: AdvantageDataModel,
    limitation: LimitationDataModel,
    power: PowerDataModel,
  };

  // Configure trackable attributes.
  CONFIG.Actor.trackableAttributes = {
    character: {
      bar: [
        "damageCapacity.scr",
        "damageCapacity.lw",
        "damageCapacity.sw",
        "damageCapacity.fw",
        "endurance",
      ],
      value: [
        "xp",
        "heroPoints",
      ]
    },
    npc: {
      bar: [
        "damageCapacity.scr",
        "damageCapacity.lw",
        "damageCapacity.sw",
        "damageCapacity.fw",
        "endurance",
      ],
      value: []
    }
  };

  CONFIG.statusEffects = [
    {
      id: "dead",
      name: "EFFECT.StatusDead",
      img: "icons/svg/skull.svg",
      flags: { core: { overlay: true } },
    },
    {
      id: "unconscious",
      name: "EFFECT.StatusUnconscious",
      img: "systems/kult/assets/icons/knockout.svg",
    },
    {
      id: "bleeding",
      name: "EFFECT.StatusBleeding",
      img: "systems/kult/assets/icons/bleeding-wound.svg",
    },
    {
      id: "infected",
      name: "KULT.Term.Infected",
      img: "systems/kult/assets/icons/gooey-molecule.svg",
    },
    {
      id: "restrained",
      name: "EFFECT.StatusRestrained",
      img: "systems/kult/assets/icons/crossed-chains.svg",
    },
    {
      id: "invisible",
      name: "EFFECT.StatusInvisible",
      img: "icons/svg/invisible.svg",
    },
  ];

  // handle hotbar drops
  Hooks.on("hotbarDrop", (bar, data, slot) => {
    if ( ["Item"].includes(data.type) ) {
      createKultMacro(data, slot);
      return false;
    }
  });

  // Preload Handlebars helpers & partials
  registerHandlebarsHelpers();
  preloadHandlebarsTemplates();
});

async function createKultMacro(dropData, slot) {
  const macroData = { type: "script", scope: "actor" };
  switch ( dropData.type ) {
    case "Item":
      const itemData = await Item.implementation.fromDropData(dropData);
      if ( !itemData ) {
        ui.notifications.warn("KULT.Message.ItemUnowned", { localize: true });
        return null;
      }
      foundry.utils.mergeObject(macroData, {
        name: itemData.name,
        img: itemData.img,
        command: `game.kult.rollItemMacro("${itemData.uuid}", { event })`,
        flags: { "kult.itemMacro": true }
      });
      break;
    default:
      return;
  }

  // Assign the macro to the hotbar
  const macro = game.macros.find(m => {
    return (m.name === macroData.name) && (m.command === macroData.command) && m.isAuthor;
  }) || await Macro.create(macroData);
  game.user.assignHotbarMacro(macro, slot);
}

function rollItemMacro(itemUuid, { event }={}) {
  const item = fromUuidSync(itemUuid);
  return item.roll();
}
