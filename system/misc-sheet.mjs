import { KultRolls } from "./rolls.mjs";
const { HandlebarsApplicationMixin } = foundry.applications.api;
const { ApplicationV2 } = foundry.applications.api;

export class KultDefendSheet extends HandlebarsApplicationMixin(ApplicationV2) {

  constructor(options = {}) {
    super(options);
    Object.assign(this, options);
  }

  _selected = {
    skill: null,
    location: null,
    mode: "public"
  };

  actor;
  item;
  effect;
  opponent;
  bonus;
  location;
  penetration;

  static DEFAULT_OPTIONS = {
    tag: "form",
    form: {
      handler: KultDefendSheet.formHandler,
      submitOnChange: true,
      closeOnSubmit: false
    },
    classes: ["kult", "sheet", "dialog"],
    window: {
      framed: true,
      icon: "fa-solid fa-shield",
    },
    position: {
      width: 500,
      height: "auto",
    },
    actions: {
      submit: KultDefendSheet.submitHandler,
      cancel: KultDefendSheet.cancelHandler,
    },
  }

  static PARTS = {
    form: {
      template: "systems/kult/templates/misc/defend.hbs"
    }
  }

  get title() {
    const parryLabel = game.i18n.localize("KULT.Term.DefendVs");
    return !!this.item ? `${parryLabel} ${this.item.name} (${this.effect})` : `${parryLabel} (${this.effect})`;
  }

  async _prepareContext(options) {
    const context = await super._prepareContext(options);

    context.config = CONFIG.KULT;
    context.actor = this.actor;
    context.item = this.item;
    context.effect = this.effect;
    context.opponent = this.opponent;

    context.skill = this._selected.skill;
    context.location = this._selected.location;
    context.mode = this._selected.mode;

    const meleeGroup = game.settings.get("kult", "meleeGroup");
    const dodgeSkill = game.settings.get("kult", "dodgeSkill");
    const blockSkill = game.settings.get("kult", "blockSkill");

    context.skills = {};
    for (const i of this.opponent.items) {
      if (i.type !== "skill") continue;
      if (
        i.system.group === meleeGroup && !this.item.system.rn
        || i.name === blockSkill && !this.item.system.rn
        || i.name === dodgeSkill
      ) {
        const ma = i.system.category === "ma" ? `${i.system.group}: ` : "";
        context.skills[i.uuid] = `${ma}${i.name} (${i.system.score})`;
        
        if (!this._selected.skill) this._selected.skill = i.uuid;
      }
    }

    const skill = this._selected.skill ? fromUuidSync(this._selected.skill) : null;
    if (!!skill && skill.name === blockSkill) {
      context.blocking = true;
      context.location = context.location || "rarm";
    }

    context.modes = KultRolls.getRollModes();

    return context;
  }

  static async submitHandler(event, target) {
    const meleeGroup = game.settings.get("kult", "meleeGroup");
    const blockSkill = game.settings.get("kult", "blockSkill");
    const skill = fromUuidSync(this._selected.skill);
    if (!skill) return; // throw error?

    if (skill.name !== blockSkill) {
      this._selected.location = this.location;
    } else {
      this._selected.location = this._selected.location || "rarm";
    }
    const options = {
      actor: this.opponent,
      item: this.item,
      formula: "1d20",
      weapon: true,
      location: this._selected.location,
      bonus: this.bonus,
      penetration: this.penetration,
      effect: this.effect,
      parry: skill.system.group === meleeGroup
    };

    const label = game.i18n.format("KULT.Message.Vs", {a: skill.name, b: `${this.item.name} (${this.effect})`});
    options["label"] = label;
    options["score"] = skill.system.score;
    options["modifier"] = 0;
    options["modifiers"] = [];
    options["mode"] = this._selected.mode;
    KultRolls.rollSubmitHandler(options);

    this.close({ submitted: true });
  }

  static async cancelHandler(event, target) {
    this.close();
  }

  static async formHandler(event, form, formData) {
    this._selected.skill = formData.object.skill;
    this._selected.location = formData.object.location;
    this._selected.mode = formData.object.mode;
    this.render();
  }
}
