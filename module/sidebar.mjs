import { KultRolls } from "./rolls.mjs";

const { ApplicationV2, HandlebarsApplicationMixin } = foundry.applications.api;
const { AbstractSidebarTab } = foundry.applications.sidebar;

export class KultSidebar extends foundry.applications.sidebar.Sidebar {
  static buildTabs() {
    const { settings, ...tabs } = super.TABS;
    return {
      ...tabs,
      kultMenu: {
          tooltip: "KULT.Term.Kult",
          icon: "fa-sharp fa-solid fa-k",
          gmOnly: true,
      },
      settings
    };
  }

  static TABS = KultSidebar.buildTabs();
}

export class KultMenu extends HandlebarsApplicationMixin(AbstractSidebarTab) {
  static DEFAULT_OPTIONS = {
    classes: ["kult", "directory"],
    window: {
        title: "KULT.Terms.Kult"
    },
    actions: {
      accidents: KultMenu.accidentsHandler,
    }
  };

  static tabName = "kultMenu";

  static PARTS = {
    main: { template: "systems/kult/templates/sidebar/main.hbs" }
  };

  async _prepareContext(options) {
    const context = await super._prepareContext(options);
    context.config = CONFIG.KULT;

    return context;
  }

  static async accidentsHandler(event, target) {
    event.stopPropagation();
    const sheet = new KultAccidentsSheet();
    await sheet.render({ force: true });
  }
}

class KultAccidentsSheet extends HandlebarsApplicationMixin(ApplicationV2) {

  static DEFAULT_OPTIONS = {
    tag: "form",
    form: {},
    classes: ["kult", "sheet", "settings", "accidents"],
    window: {
      framed: true,
      icon: "fa-solid fa-person-falling-burst",
    },
    position: {
      width: "auto",
      height: "auto",
    },
    actions: {
      accident: KultRolls.accidentHandler,
    }
  }

  static PARTS = {
    form: {
      template: "systems/kult/templates/sidebar/accidents.hbs"
    }
  }

  get title() {
    return game.i18n.localize("KULT.Term.Accidents");
  }

  async _prepareContext(options) {
    const context = await super._prepareContext(options);
    context.config = CONFIG.KULT;

    return context;
  }
}
