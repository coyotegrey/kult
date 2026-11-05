class KultGrid {
  static async createBlast(item) {
    const regionData = {
      name: game.i18n.format("KULT.Message.BlastRadius", { item: item.name }),
      color: game.user.color,
      displayMeasurements: true,
      visibility: CONST.REGION_VISIBILITY.ALWAYS,
      highlightMode: "shapes",
      shapes: [
        {
          type: "circle",
          x: 0,
          y: 0,
          radius: item.system.br * canvas.grid.size / canvas.grid.distance,
          hole: false
        },
        {
          type: "circle",
          x: 0,
          y: 0,
          radius: item.system.br * 2 * canvas.grid.size / canvas.grid.distance,
          hole: false
        }
      ],
      "flags.core.MeasuredTemplate": true
    };

    return canvas.regions.placeRegion(regionData);
  }
}

class KultTokenRuler extends foundry.canvas.placeables.tokens.TokenRuler {
  _getWaypointStyle(waypoint) {
    if ( !waypoint.explicit && waypoint.next && waypoint.previous && waypoint.actionConfig.visualize
      && waypoint.next.actionConfig.visualize && (waypoint.action === waypoint.next.action)
      && (waypoint.unreachable || !waypoint.next.unreachable) ) return { radius: 0 };
    const user = game.users.get(waypoint.userId);
    const scale = canvas.dimensions.uiScale;
    const style = {radius: 6 * scale, color: user?.color ?? 0x000000, alpha: waypoint.explicit ? 1 : 0.5};
    return this.#getSpeedBasedStyle(waypoint, style);
  }

  _getSegmentStyle(waypoint) {
    const style = super._getSegmentStyle(waypoint);
    return this.#getSpeedBasedStyle(waypoint, style);
  }

  _getGridHighlightStyle(waypoint, offset) {
    const style = super._getGridHighlightStyle(waypoint, offset);
    return this.#getSpeedBasedStyle(waypoint, style);
  }

  #getSpeedBasedStyle(waypoint, style) {
    const isSameClient = game.user.id in this.token._plannedMovement;
    if ( !isSameClient ) return style;

    const movement = this.token.actor?.system.movement;
    if ( !movement ) return style;

    const cost = waypoint.measurement.cost;

    const { walk, run, beyond } = CONFIG.KULT.tokenRulerColors;
    if ( cost <= movement ) {
      style.color = walk;
    } else if ( cost <= movement * 6 ) {
      style.color = run;
    } else {
      style.color = beyond;
    }
    return style;
  }
}

export { KultGrid, KultTokenRuler };