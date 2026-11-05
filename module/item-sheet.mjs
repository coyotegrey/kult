import {
  onManageActiveEffect,
  prepareActiveEffectCategories,
} from './effects.mjs';
import { sortCategory, sortAlpha, sortGroup } from './utils.mjs';

const { HandlebarsApplicationMixin } = foundry.applications.api;
const { ItemSheetV2 } = foundry.applications.sheets;

class KultItemSheet extends HandlebarsApplicationMixin(ItemSheetV2) {

  constructor(options = {}) {
    super(options);
    this._dragDrop = this.#createDragDropHandlers();
  }

  #createDragDropHandlers() {
    return this.options.dragDrop.map((d) => {
      d.permissions = {
        dragstart: this._canDragStart.bind(this),
        drop: this._canDragDrop.bind(this),
      };
      d.callbacks = {
        dragstart: this._onDragStart.bind(this),
        dragover: this._onDragOver.bind(this),
        drop: this._onDrop.bind(this),
      };
      return new foundry.applications.ux.DragDrop(d);
    });
  }

  get dragDrop() {
    return this._dragDrop;
  }

  _dragDrop;

  get item() {
    return this.document;
  }

  _onRender(context, options) {
    this._dragDrop.forEach((d) => d.bind(this.element));
  }

  async _prepareContext(options) {
    const context = await super._prepareContext(options);
    const itemData = this.document.toObject(false);

    context.config = CONFIG.KULT;
    context.system = itemData.system;
    context.systemFields = this.document.system.schema.fields;
    context.flags = itemData.flags;
    context.actor = this.actor;

    context.enrichedDescription = await foundry.applications.ux.TextEditor.enrichHTML(
      this.item.system.description
    );

    // Prepare active effects for easier access
    context.effects = prepareActiveEffectCategories(this.item.effects);

    return context;
  }

  static async deleteHandler(event, target) {
    if(!this.item.parent) return;

    const proceed = await foundry.applications.api.DialogV2.confirm({
      content: game.i18n.format("KULT.Message.ConfirmItemDelete", { item: this.item.name }),
      rejectClose: false,
      modal: true
    });
    if (proceed) return this.item.delete();
  }

  static effectHandler(event, target) {
    const document =
      target.dataset.parentId === this.item.id
        ? this.item
        : this.item.items.get(target.dataset.parentId);
    onManageActiveEffect(event, target, document);
  }

  static async itemFormHandler(event, form, formData) {
    this.item.update(formData.object);
  }

  _canDragStart(selector) {
    return this.isEditable;
  }
  _canDragDrop(selector) {
    return this.isEditable;
  }
  _onDragStart(event) {}
  _onDragOver(event) {}

  async _onDrop(event) {
    const data = foundry.applications.ux.TextEditor.implementation.getDragEventData(event);

    switch (data.type) {
      case "Item":
        this._onDropItem(event, data);
        break;
      
      case "Effect":
        this._onDropEffect(event, data);
        break;
    }
  }

  async _onDropItem(event, data) {
    return false;
  }

  async _onDropEffect(event, data) {
    return false;
  }
}

export class KultSkillSheet extends KultItemSheet {

  static DEFAULT_OPTIONS = {
    tag: "form",
    form: {
      handler: KultSkillSheet.itemFormHandler,
      submitOnChange: true,
      closeOnSubmit: false
    },
    classes: ["kult", "sheet", "item", "skill"],
    window: {
      resizable: true
    },
    position: {
      width: 400,
      height: 518,
    },
    actions: {
      deleteMa: KultSkillSheet.deleteMaHandler,
      delete: KultSkillSheet.deleteHandler,
      effectToggle: KultSkillSheet.effectHandler,
      effectCreate: KultSkillSheet.effectHandler,
      effectEdit: KultSkillSheet.effectHandler,
      effectDelete: KultSkillSheet.effectHandler,
    },
    dragDrop: [{ dragSelector: "[draggable]", dropSelector: null }],
  }

  static PARTS = {
    header: {
      template: "systems/kult/templates/item/skill/header.hbs",
    },
    tabs: {
      template: "templates/generic/tab-navigation.hbs",
    },
    description: {
      template: "systems/kult/templates/item/skill/description.hbs",
      scrollable: [".wrapper"],
    },
    details: {
      template: "systems/kult/templates/item/skill/details.hbs",
      scrollable: [".wrapper"],
    },
    spell: {
      template: "systems/kult/templates/item/skill/spell.hbs",
      scrollable: [".wrapper"],
    },
    effects: {
      template: "systems/kult/templates/effects.hbs",
      scrollable: [".wrapper"],
    },
  };

  static TABS = {
    primary: {
      tabs: [{ id: "description" }, { id: "details" }, { id: "effects" }],
      labelPrefix: "KULT.Tab",
      initial: "description",
    },
  };

  _getTabsConfig(group) {
    const tabs = foundry.utils.deepClone(super._getTabsConfig(group));

    if (this.item.system.category === "magic") {
      tabs.tabs.splice(2, 0, { id: "spell", group: "primary" });
    }
    return tabs;
  }

  async _prepareContext(options) {
    const context = await super._prepareContext(options);
    const itemData = this.document.toObject(false);

    if (context.system.ma) {
      const ma = await fromUuid(context.system.ma);
      if (ma) context.maItem = ma;
    }

    context.enrichedInvocation = await foundry.applications.ux.TextEditor.enrichHTML(
      this.item.system.spell.invocation
    );
    context.enrichedGestures = await foundry.applications.ux.TextEditor.enrichHTML(
      this.item.system.spell.gestures
    );
    context.enrichedVisualization = await foundry.applications.ux.TextEditor.enrichHTML(
      this.item.system.spell.visualization
    );

    return context;
  }

  async _preparePartContext(partId, context) {
    context.tab = context.tabs[partId];
    return context;
  }

  static async deleteMaHandler() {
    await this.document.update({"system.ma": ""});
  }

  async _onDropItem(event, data) {
    const item = await Item.implementation.fromDropData(data);
    if (!item) return false;
    if (item.type !== "martialArt" || !item.actor) return;

    return await this.document.update({"system.ma": item.uuid});
  }
}

export class KultMartialArtSheet extends KultItemSheet {

  static DEFAULT_OPTIONS = {
    tag: "form",
    form: {
      handler: KultMartialArtSheet.itemFormHandler,
      submitOnChange: true,
      closeOnSubmit: false
    },
    classes: ["kult", "sheet", "item", "martial-art"],
    window: {
      resizable: true
    },
    position: {
      width: 400,
      height: 550,
    },
    actions: {
      deleteSkill: KultMartialArtSheet.deleteSkillHandler,
      deleteManeuver: KultMartialArtSheet.deleteManeuverHandler,
      delete: KultMartialArtSheet.deleteHandler,
      effectToggle: KultMartialArtSheet.effectHandler,
      effectCreate: KultMartialArtSheet.effectHandler,
      effectEdit: KultMartialArtSheet.effectHandler,
      effectDelete: KultMartialArtSheet.effectHandler,
    },
    dragDrop: [{ dragSelector: "[draggable]", dropSelector: null }],
  }

  static PARTS = {
    header: {
      template: "systems/kult/templates/item/martial-art/header.hbs",
    },
    tabs: {
      template: "templates/generic/tab-navigation.hbs",
    },
    description: {
      template: "systems/kult/templates/item/martial-art/description.hbs",
      scrollable: [".wrapper"],
    },
    details: {
      template: "systems/kult/templates/item/martial-art/details.hbs",
      scrollable: [".wrapper"],
    },
    effects: {
      template: "systems/kult/templates/effects.hbs",
      scrollable: [".wrapper"],
    },
  };

  static TABS = {
    primary: {
      tabs: [{ id: "description" }, { id: "details" }, { id: "effects" }],
      labelPrefix: "KULT.Tab",
      initial: "description",
    },
  };

  async _prepareContext(options) {
    const context = await super._prepareContext(options);
    const itemData = this.document.toObject(false);

    context.skillItems = [];
    for (const i of this.item.system.skills) {
      const skill = await fromUuid(i);
      if (!!skill) context.skillItems.push(skill);
    }
    context.maneuverItems = [];
    for (const i of this.item.system.maneuvers) {
      const maneuver = await fromUuid(i);
      if (!!maneuver) context.maneuverItems.push(maneuver);
    }

    return context;
  }

  async _preparePartContext(partId, context) {
    context.tab = context.tabs[partId];
    return context;
  }

  static async deleteSkillHandler(event, target) {
    let deleted = this.item.system.skills;
    deleted.splice(target.dataset.itemId, 1);
    await this.document.update({"system.skills": deleted});
  }

  static async deleteManeuverHandler(event, target) {
    let deleted = this.item.system.maneuvers;
    deleted.splice(target.dataset.itemId, 1);
    await this.document.update({"system.maneuvers": deleted});
  }

  async _onDropItem(event, data) {
    const item = await Item.implementation.fromDropData(data);
    if (!item) return false;
    if (item.type !== "skill" || item.system.category !== "ma") return;
    
    const sameItem = this.item.system.skills.find(i => i === item._uuid);
    if (sameItem) return false;

    const maneuverGroup = game.settings.get("kult", "maneuverGroup");
    if (item.system.group === maneuverGroup) {
      let created = this.item.system.maneuvers;
      created.push(item._uuid);
      return await this.document.update({"system.maneuvers": created});
    } else {
      let created = this.item.system.skills;
      created.push(item._uuid);
      return await this.document.update({"system.skills": created});
    }
  }
}

export class KultWeaponSheet extends KultItemSheet {

  static DEFAULT_OPTIONS = {
    tag: "form",
    form: {
      handler: KultWeaponSheet.itemFormHandler,
      submitOnChange: true,
      closeOnSubmit: false
    },
    classes: ["kult", "sheet", "item", "weapon"],
    window: {
      resizable: true
    },
    position: {
      width: 500,
      height: 500,
    },
    actions: {
      delete: KultWeaponSheet.deleteHandler,
      effectToggle: KultWeaponSheet.effectHandler,
      effectCreate: KultWeaponSheet.effectHandler,
      effectEdit: KultWeaponSheet.effectHandler,
      effectDelete: KultWeaponSheet.effectHandler,
    },
    dragDrop: [{ dragSelector: "[draggable]", dropSelector: null }],
  }

  static PARTS = {
    header: {
      template: "systems/kult/templates/item/equipment/header.hbs",
    },
    tabs: {
      template: "templates/generic/tab-navigation.hbs",
    },
    description: {
      template: "systems/kult/templates/item/weapon/description.hbs",
      scrollable: [".wrapper"],
    },
    details: {
      template: "systems/kult/templates/item/weapon/details.hbs",
      scrollable: [".wrapper"],
    },
    effects: {
      template: "systems/kult/templates/effects.hbs",
      scrollable: [".wrapper"],
    },
  };

  static TABS = {
    primary: {
      tabs: [{ id: "description" }, { id: "details" }, { id: "effects" }],
      labelPrefix: "KULT.Tab",
      initial: "description",
    },
  };

  async _prepareContext(options) {
    const context = await super._prepareContext(options);
    const itemData = this.document.toObject(false);

    let skills = {"": ""};
    const skillsPack = game.settings.get("kult", "skillsCompendium");
    const projectileGroup = game.settings.get("kult", "projectileGroup");
    const meleeGroup = game.settings.get("kult", "meleeGroup");
    const unarmedSkill = game.settings.get("kult", "unarmedSkill");
    const maneuverGroup = game.settings.get("kult", "maneuverGroup");
    if (skillsPack && projectileGroup && meleeGroup && unarmedSkill && maneuverGroup) {
      const pack = game.packs.get(skillsPack);
      if (pack) {
        let skillIndex = await pack.getDocuments();
        skillIndex = skillIndex.sort(sortAlpha).sort(sortGroup).sort(sortCategory);
        for (const skill of skillIndex) {
          if ([projectileGroup, meleeGroup].includes(skill.system.group)
              || skill.name === unarmedSkill 
              || (skill.system.category === "ma" && !skill.system.group.includes(maneuverGroup))) {
            skills[skill.name] = skill.name;
          }
        }
      }
    }
    context.skills = skills;

    let martialArts = {};
    if (this.document.parent) {
      const items = this.document.parent.items.filter((i) => i.type === "martialArt");
      for (const i of items) {
        martialArts[i.uuid] = i.name;
      }
    }
    context.martialArts = martialArts;

    return context;
  }

  async _preparePartContext(partId, context) {
    context.tab = context.tabs[partId];
    return context;
  }
}

export class KultArmorSheet extends KultItemSheet {

  static DEFAULT_OPTIONS = {
    tag: "form",
    form: {
      handler: KultArmorSheet.itemFormHandler,
      submitOnChange: true,
      closeOnSubmit: false
    },
    classes: ["kult", "sheet", "item", "armor"],
    window: {
      resizable: true
    },
    position: {
      width: 500,
      height: 500,
    },
    actions: {
      delete: KultArmorSheet.deleteHandler,
      effectToggle: KultArmorSheet.effectHandler,
      effectCreate: KultArmorSheet.effectHandler,
      effectEdit: KultArmorSheet.effectHandler,
      effectDelete: KultArmorSheet.effectHandler,
    },
    dragDrop: [{ dragSelector: "[draggable]", dropSelector: null }],
  }

  static PARTS = {
    header: {
      template: "systems/kult/templates/item/equipment/header.hbs",
    },
    tabs: {
      template: "templates/generic/tab-navigation.hbs",
    },
    description: {
      template: "systems/kult/templates/item/armor/description.hbs",
      scrollable: [".wrapper"],
    },
    details: {
      template: "systems/kult/templates/item/armor/details.hbs",
      scrollable: [".wrapper"],
    },
    effects: {
      template: "systems/kult/templates/effects.hbs",
      scrollable: [".wrapper"],
    },
  };

  static TABS = {
    primary: {
      tabs: [{ id: "description" }, { id: "details" }, { id: "effects" }],
      labelPrefix: "KULT.Tab",
      initial: "description",
    },
  };

  async _prepareContext(options) {
    const context = await super._prepareContext(options);
    const itemData = this.document.toObject(false);

    return context;
  }

  async _preparePartContext(partId, context) {
    context.tab = context.tabs[partId];
    return context;
  }
}

export class KultEquipmentSheet extends KultItemSheet {

  static DEFAULT_OPTIONS = {
    tag: "form",
    form: {
      handler: KultEquipmentSheet.itemFormHandler,
      submitOnChange: true,
      closeOnSubmit: false
    },
    classes: ["kult", "sheet", "item", "equipment"],
    window: {
      resizable: true
    },
    position: {
      width: 500,
      height: 500,
    },
    actions: {
      delete: KultEquipmentSheet.deleteHandler,
      effectToggle: KultEquipmentSheet.effectHandler,
      effectCreate: KultEquipmentSheet.effectHandler,
      effectEdit: KultEquipmentSheet.effectHandler,
      effectDelete: KultEquipmentSheet.effectHandler,
    },
    dragDrop: [{ dragSelector: "[draggable]", dropSelector: null }],
  }

  static PARTS = {
    header: {
      template: "systems/kult/templates/item/equipment/header.hbs",
    },
    tabs: {
      template: "templates/generic/tab-navigation.hbs",
    },
    description: {
      template: "systems/kult/templates/item/equipment/description.hbs",
      scrollable: [".wrapper"],
    },
    details: {
      template: "systems/kult/templates/item/equipment/details.hbs",
      scrollable: [".wrapper"],
    },
    effects: {
      template: "systems/kult/templates/effects.hbs",
      scrollable: [".wrapper"],
    },
  };

  static TABS = {
    primary: {
      tabs: [{ id: "description" }, { id: "details" }, { id: "effects" }],
      labelPrefix: "KULT.Tab",
      initial: "description",
    },
  };

  async _prepareContext(options) {
    const context = await super._prepareContext(options);
    const itemData = this.document.toObject(false);

    return context;
  }

  async _preparePartContext(partId, context) {
    context.tab = context.tabs[partId];
    return context;
  }
}

export class KultTraitSheet extends KultItemSheet {

  static DEFAULT_OPTIONS = {
    tag: "form",
    form: {
      handler: KultTraitSheet.itemFormHandler,
      submitOnChange: true,
      closeOnSubmit: false
    },
    classes: ["kult", "sheet", "item", "trait"],
    window: {
      resizable: true
    },
    position: {
      width: 400,
      height: 400,
    },
    actions: {
      delete: KultTraitSheet.deleteHandler,
      effectToggle: KultTraitSheet.effectHandler,
      effectCreate: KultTraitSheet.effectHandler,
      effectEdit: KultTraitSheet.effectHandler,
      effectDelete: KultTraitSheet.effectHandler,
    },
    dragDrop: [{ dragSelector: "[draggable]", dropSelector: null }],
  }

  static PARTS = {
    header: {
      template: "systems/kult/templates/item/trait/header.hbs",
    },
    tabs: {
      template: "templates/generic/tab-navigation.hbs",
    },
    description: {
      template: "systems/kult/templates/item/trait/description.hbs",
      scrollable: [".wrapper"],
    },
    effects: {
      template: "systems/kult/templates/effects.hbs",
      scrollable: [".wrapper"],
    },
  };

  static TABS = {
    primary: {
      tabs: [{ id: "description" }, { id: "effects" }],
      labelPrefix: "KULT.Tab",
      initial: "description",
    },
  };

  async _prepareContext(options) {
    const context = await super._prepareContext(options);
    const itemData = this.document.toObject(false);

    return context;
  }

  async _preparePartContext(partId, context) {
    context.tab = context.tabs[partId];
    return context;
  }
}