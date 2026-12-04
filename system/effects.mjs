/**
 * Manage Active Effect instances through an Actor or Item Sheet via effect control buttons.
 * @param {MouseEvent} event      The left-click event on the effect control
 * @param {Actor|Item} owner      The owning document which manages this effect
 */
export async function onManageActiveEffect(event, target, owner) {
  const effect = target.dataset.effectId
    ? owner.effects.get(target.dataset.effectId)
    : null;
  switch (target.dataset.action) {
    case "effectCreate":
      return owner.createEmbeddedDocuments("ActiveEffect", [
        {
          name: game.i18n.format("DOCUMENT.New", {
            type: game.i18n.localize("DOCUMENT.ActiveEffect"),
          }),
          img: "icons/svg/aura.svg",
          origin: owner.uuid,
          "duration.rounds":
            target.dataset.effectType === "temporary" ? 1 : undefined,
          disabled: target.dataset.effectType === "inactive",
        },
      ]);
    case "effectEdit":
      return effect.sheet.render(true);
    case "effectDelete":
      const proceed = await foundry.applications.api.DialogV2.confirm({
        content: game.i18n.format("KULT.Message.ConfirmItemDelete", { item: effect.name }),
        rejectClose: false,
        modal: true
      });
      if (proceed) return effect.delete();
      return;
    case "effectToggle":
      return effect.update({ disabled: !effect.disabled });
  }
}

/**
 * Prepare the data structure for Active Effects which are currently embedded in an Actor or Item.
 * @param {ActiveEffect[]} effects    A collection or generator of Active Effect documents to prepare sheet data for
 * @return {object}                   Data for rendering
 */
export function prepareActiveEffectCategories(effects) {
  // Define effect header categories
  const categories = {
    temporary: {
      type: "temporary",
      label: game.i18n.localize("KULT.Term.Temporary"),
      effects: [],
    },
    passive: {
      type: "passive",
      label: game.i18n.localize("KULT.Term.Passive"),
      effects: [],
    },
    inactive: {
      type: "inactive",
      label: game.i18n.localize("KULT.Term.Inactive"),
      effects: [],
    },
  };

  // Iterate over active effects, classifying them into categories
  for (let e of effects) {
    for (const [k, change] of Object.entries(e.changes)) {
      const roll = e.flags.pd?.changes ? e.flags.pd.changes[k]?.roll : null;
      if (!roll || !Roll.validate(roll)) continue;
      change.roll = roll;
    }
    if (e.disabled) categories.inactive.effects.push(e);
    else if (e.isTemporary) categories.temporary.effects.push(e);
    else categories.passive.effects.push(e);
  }
  return categories;
}
