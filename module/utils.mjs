export function sortAlpha(a, b) {
  return (a.name > b.name) ? 1 : ((b.name > a.name) ? -1 : 0);
}

export function sortCategory(a, b) {
  return (a.system.category > b.system.category) ? 1 : ((b.system.category > a.system.category) ? -1 : 0);
}

export function sortGroup(a, b) {
  return (a.system.group > b.system.group) ? 1 : ((b.system.group > a.system.group) ? -1 : 0);
}

export function sortScore(a, b) {
  return (a.system.score < b.system.score) ? 1 : ((b.system.score < a.system.score) ? -1 : 0);
}

export function hasItem(actor, item) {
  return actor.items.find(i => i.id === item._id || i.type === item.type && i.name === item.name);
}

export function hasEffect(actor, effect) {
  return actor.effects.find(i => i.id === effect._id);
}

export function getTextWidth(text, font) {
  const canvas = document.createElement("canvas");
  const context = canvas.getContext("2d");
  
  context.font = font; 
  
  const metrics = context.measureText(text);
  return metrics.width;
}

export async function getTokenImage(actor) {
  if (actor.token) return actor.token.texture.src;
  const tokenImages = await actor.getTokenImages();
  if (tokenImages.length > 0) return tokenImages[0];
  return null;
}

export function getWound(effect, wounds) {
  if (effect >= wounds.fw) {
    return wounds.heavy ? "dd" : "fw";
  } else if (effect >= wounds.sw) {
    return wounds.heavy ? "sd" : "sw";
  } else if (effect >= wounds.lw) {
    return wounds.heavy ? "md" : "lw";
  } else if (effect >= 1) {
    return wounds.heavy ? "ld" : "scr";
  }
  return "none";
}

export async function getDocFromElement(element) {
  const target = element.closest("[data-item-uuid]");
  return (await fromUuid(target.dataset.itemUuid)) ?? null;
}
