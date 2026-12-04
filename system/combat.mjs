export class KultCombat extends Combat {

  async startCombat() {
    const combat = await super.startCombat();

    combat.setFlag("kult", "phase", 1);

    return combat;
  }

  async nextRound() {
    const round = this.round;
    const combat = await super.nextRound();

    const phase = this.getFlag("kult", "phase") || 1;
    const nextPhase = phase >= 3 ? 1 : phase + 1;
    await this.setFlag("kult", "phase", nextPhase);

    const nextRound = phase >= 3 ? round + 1 : round;
    const turn = this.turn != null ? this.turn : 0;

    const updateData = { round: nextRound, turn };
    await this.update(updateData);

    return combat;
  }

  async previousRound() {
    const round = this.round;
    const combat = await super.previousRound();

    const phase = this.getFlag("kult", "phase") || 1;
    const prevPhase = phase <= 1 ? 3 : phase - 1;
    await this.setFlag("kult", "phase", prevPhase);

    const prevRound = phase <= 1 ? round - 1 : round;

    let turn = this.turn != null ? this.turn : this.turns.length - 1;
    if (prevRound <= 0) turn = null;

    const updateData = { round: prevRound, turn };
    await this.update(updateData);

    return combat;
  }
}

export class KultCombatTracker extends foundry.applications.sidebar.tabs.CombatTracker {

  static PARTS = {
    header: {
      template: "systems/kult/templates/combat/header.hbs"
    },
    tracker: {
      template: "systems/kult/templates/combat/tracker.hbs",
      scrollable: [""]
    },
    footer: {
      template: "templates/sidebar/tabs/combat/footer.hbs"
    }
  };

  async _prepareContext(options) {
    const context = await super._prepareContext(options);

    context.phase = game.combat?.getFlag("kult", "phase");

    return context;
  }

  async _prepareTurnContext(combat, combatant, index) {
    const context = await super._prepareTurnContext(combat, combatant, index);

    const phase = combat.getFlag("kult", "phase");

    context.actions = combatant.actor.system.actions.total;
    if (combat.round > 0) {
      if (
        (context.actions === 0 && (combat.round % 2 !== 0 || phase > 1))
        || (context.actions < 0 && (combat.round % 3 !== 0 || phase > 1))
        || (context.actions > 0 && context.actions < phase)
      ) {
        context.css = !context.css.includes("defeated") ? `${context.css} defeated` : context.css;
      }
    }

    return context;
  }
}
