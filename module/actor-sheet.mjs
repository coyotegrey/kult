import { sortAlpha, sortScore, getTextWidth } from "./utils.mjs";
import {
  onManageActiveEffect,
  prepareActiveEffectCategories,
} from "./effects.mjs";
import { KultRolls } from "./rolls.mjs";

const { HandlebarsApplicationMixin } = foundry.applications.api;
const { ActorSheetV2 } = foundry.applications.sheets;

class KultActorSheet extends HandlebarsApplicationMixin(ActorSheetV2) {

  searchQuery = {
    skills: "",
    equipment: "",
  };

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

  get settings() {
    const flag = game.user.getFlag("kult", `sheetPrefs.Character.${this.actor._id}.settings`);
    if (!flag) game.user.setFlag("kult", `sheetPrefs.Character.${this.actor._id}.settings`, this._settings);
    return flag || this._settings;
  }

  _dragDrop;
  _settings = {
    quickbar: true, ma: true, magic: false, powers: false, 
  };

  get actor() {
    return this.document;
  }

  // Simulation State
  _ekgConfig = CONFIG.KULT.conditionStates["none"];

  _canvas;
  _ctx;
  _container;

  // Canvas / Drawing State
  _width;
  _height;
  _sweepX;
  _lastX;
  _lastY;
  _lastTime;
  _simulationTime;
  
  // Medical monitors typically sweep across the screen in roughly 3 to 4 seconds.
  _sweepDuration;
  _clearGap;

  // Beat timing state
  _currentBeatStartTime;
  _currentBeatDuration;
  
  // Variation State (Changes per beat)
  _rWaveModifier;
  _tWaveModifier;
  _hrModifier;

  // animation frame request id
  _frameRequestId;

  async _onRender(context, options) {
    const menuItems = [
      {
        label: "KULT.Term.SendToChat",
        icon: '<i class="fa-solid fa-comment"></i>',
        onClick: KultRolls.displayHandler.bind(this)
      },
      {
        label: "KULT.Term.Edit",
        icon: '<i class="fa-solid fa-pen"></i>',
        onClick: KultActorSheet.editHandler.bind(this)
      },
      {
        label: "KULT.Term.Delete",
        icon: '<i class="fa-solid fa-trash"></i>',
        onClick: KultActorSheet.deleteHandler.bind(this)
      }
    ];

    new foundry.applications.ux.ContextMenu(this.element, ".item .menu-button", menuItems, {
      eventName: "click",
      fixed: true,
      jQuery: false
    });

    this._dragDrop.forEach((d) => d.bind(this.element));

    // get condition color and bpm
    let condition = "none";
    if (context.system.damageCapacity.fw.value > 0) {
      condition = "fw";
    } else if (context.system.damageCapacity.sw.value > 0) {
      condition = "sw";
    } else if (context.system.damageCapacity.lw.value > 0) {
      condition = "lw";
    } else if (context.system.damageCapacity.scr.value > 0) {
      condition = "scr";
    }
    this._ekgConfig = CONFIG.KULT.conditionStates[condition];
    this._currentBeatDuration = 60 / this._ekgConfig.bpm;

    this._canvas = document.getElementById(`ekg_canvas_${this.actor.uuid}`);
    if (!this._canvas) return;
    this._ctx = this._canvas.getContext("2d");
    this._container = document.querySelector(".monitor-screen");

    this._sweepX = 0;
    this._lastX = 0;
    this._lastY = 0;
    this._lastTime = 0;
    this._simulationTime = 0;
    this._sweepDuration = 3.5; // seconds to cross the screen
    this._clearGap = 5; // width of the "eraser" gap ahead of the line
    this._currentBeatStartTime = 0;
    this._currentBeatDuration = 60 / this._ekgConfig.bpm;
    this._rWaveModifier = 1.0;
    this._tWaveModifier = 1.0;
    this._hrModifier = 1.0;

    const eventKey = `resize_${this.actor.uuid}`;
    window.removeEventListener(eventKey, this.resizeCanvas);
    window.addEventListener(eventKey, this.resizeCanvas.bind(this));
    this.resizeCanvas();

    // Start the engine
    cancelAnimationFrame(this._frameRequestId);
    this._frameRequestId = requestAnimationFrame(this.drawEkg.bind(this));
  }

  resizeCanvas() {
    // Match internal resolution to physical pixels for crisp lines
    this._width = this._container.clientWidth;
    this._height = this._container.clientHeight;
    this._canvas.width = this._width;
    this._canvas.height = this._height;
    
    // Reset context styles after resize
    this._ctx.strokeStyle = this._ekgConfig.color;
    this._ctx.lineWidth = 1;
    this._ctx.lineCap = "round";
    this._ctx.lineJoin = "round";
    this._ctx.shadowBlur = 6;
    this._ctx.shadowColor = this._ekgConfig.color;
    
    // Re-clear background (transparent so CSS grid shows)
    this._ctx.clearRect(0, 0, this._width, this._height);
    this._sweepX = 0;
    this._lastX = 0;
    this._lastY = this._height / 2;
  }

  // Gaussian function used to draw the smooth curves of the P, Q, R, S, T waves
  gaussian(a, b, c, t) {
    return a * Math.exp(-Math.pow(t - b, 2) / (2 * c * c));
  }

  // Generates the clean PQRST signal amplitude based on time within the current beat
  getPQRST(t_beat, bpm) {
    // Speed up the actual drawing of the wave at high BPMs so it doesn't overlap
    // Standard QT interval is around 0.4s. If BPM > 100, we start compressing it.
    let compression = Math.max(1.0, bpm / 90);
    let t = t_beat * compression;

    // Mathematical model of a single heartbeat
    // Parameters: Amplitude (A), Center Time (B), Width (C), current time (t)
    let p = this.gaussian(0.15, 0.15, 0.02, t);
    let q = this.gaussian(-0.15, 0.25, 0.015, t);
    
    // Apply variation to R and T waves if enabled
    let rAmp = 1.3 * (this._ekgConfig.variation ? this._rWaveModifier : 1.0);
    let r = this.gaussian(rAmp, 0.28, 0.015, t);
    
    let s = this.gaussian(-0.35, 0.32, 0.015, t);
    
    let tAmp = 0.25 * (this._ekgConfig.variation ? this._tWaveModifier : 1.0);
    let t_wave = this.gaussian(tAmp, 0.5, 0.045, t);

    return p + q + r + s + t_wave;
  }

  drawEkg(timestamp) {
    if (this.state === -1) return;

    if (!this._lastTime) {
      this._lastTime = timestamp;
      this._currentBeatStartTime = 0;
      cancelAnimationFrame(this._frameRequestId);
      this._frameRequestId = requestAnimationFrame(this.drawEkg.bind(this));
      return;
    }

    // const currentTime = timestamp / 1000;
    let dt = (timestamp - this._lastTime) / 1000;
    this._lastTime = timestamp;

    // cap delta to avoid huge jumps
    if (dt > 0.05) {
      dt = 0.05;
    }

    this._simulationTime += dt;

    // 1. Calculate time within the current heartbeat cycle
    let timeInBeat = this._simulationTime - this._currentBeatStartTime;

    // 2. Check if we need to start a new heartbeat
    if (this._ekgConfig.bpm > 0 && timeInBeat > this._currentBeatDuration) {
      this._currentBeatStartTime = this._simulationTime;
      timeInBeat = 0;

      // Generate organic modifiers for the upcoming beat based on state erraticness
      // Erraticness creates varying R-wave heights and slight timing jitters
      this._rWaveModifier = 1.0 + ((Math.random() - 0.5) * this._ekgConfig.erratic);
      this._tWaveModifier = 1.0 + ((Math.random() - 0.5) * (this._ekgConfig.erratic * 0.5));
      
      let hrvModifier = 1.0 + ((Math.random() - 0.5) * (this._ekgConfig.erratic * 0.3));
      this._currentBeatDuration = (60 / this._ekgConfig.bpm) * hrvModifier;
    }

    // 3. Get pure EKG signal (-1.0 to 1.5 roughly)
    let signal = this.getPQRST(timeInBeat, this._ekgConfig.bpm);

    // 4. Apply Artifacts / Organic Elements
    signal += (Math.random() - 0.5) * this._ekgConfig.noise;

    // 5. Add Low-Frequency Baseline Wander (Simulates breathing/movement)
    let yOffset = 0;
    if (this._ekgConfig.wander > 0) {
      // Combine two asynchronous sine waves for unpredictable heave
      yOffset = Math.sin(this._simulationTime * 0.8) * (this._ekgConfig.wander * 0.6) + 
        Math.sin(this._simulationTime * 0.25) * (this._ekgConfig.wander);
    }

    // 6. Map signal to Canvas Y coordinates
    // Base pixel amplitude (how tall the R-wave gets in pixels)
    const amplitudeScale = this._height * 0.35; 
    const centerY = this._height * 0.6;
    
    // Subtract signal because Canvas Y increases downwards
    const y = centerY - (signal * amplitudeScale) + yOffset;

    // 7. Calculate Canvas X advance
    // Speed = canvas width / sweep duration in seconds
    const speed = this._width / this._sweepDuration;
    this._sweepX += speed * dt;

    // Handle Wrap Around
    let wrapped = false;
    if (this._sweepX >= this._width) {
      this._sweepX = this._sweepX % this._width;
      this._lastX = this._sweepX; // Prevent drawing a line backward across the screen
      wrapped = true;
    }

    // 8. Render (The "Eraser" sweep)
    // Clear a gap immediately ahead of the drawing point
    this._ctx.clearRect(this._sweepX, 0, this._clearGap, this._height);
    
    // If the gap extends past the right edge, wrap the clearing to the left edge
    if (this._sweepX + this._clearGap > this._width) {
      this._ctx.clearRect(0, 0, (this._sweepX + this._clearGap) - this._width, this._height);
    }

    // 8. Draw the connecting line
    if (!wrapped && this._sweepX > this._lastX) {
      this._ctx.beginPath();
      this._ctx.moveTo(this._lastX, this._lastY);
      this._ctx.lineTo(this._sweepX, y);
      this._ctx.stroke();
    }

    // Update state for next frame
    this._lastX = this._sweepX;
    this._lastY = y;

    cancelAnimationFrame(this._frameRequestId);
    this._frameRequestId = requestAnimationFrame(this.drawEkg.bind(this));
  }

  async _prepareContext(options) {
    const context = await super._prepareContext(options);
    const actorData = this.document.toObject(false);

    context.sortSkillsAlpha = game.user.getFlag("kult", `sheetPrefs.Character.${this.actor._id}.sortSkillsAlpha`) ?? true;
    context.displayFullSkills = game.user.getFlag("kult", `sheetPrefs.Character.${this.actor._id}.displayFullSkills`) ?? true;
    context.editMode = game.user.getFlag("kult", `sheetPrefs.Character.${this.actor._id}.editMode`) ?? false;
    context.sortEquipAlpha = game.user.getFlag("kult", `sheetPrefs.Character.${this.actor._id}.sortEquipAlpha`) ?? true;
    context.settings = this.settings;

    context.config = CONFIG.KULT;
    context.statusEffects = [...CONFIG.statusEffects];
    context.actor = this.actor;
    context.system = actorData.system;
    context.systemFields = this.document.system.schema.fields;
    context.flags = actorData.flags;

    context.abilityCost = 0;
    for (const key in this.actor.system.abilities) {
      const ability = this.actor.system.abilities[key];
      context.abilityCost += ability.total > 18 ? (18 + (ability.total - 18) * 3) : ability.total;
    }

    context.surplusPoints = this.actor.system.mentalBalance.disadvantages 
      - this.actor.system.mentalBalance.advantages;

    context.items = this.document.items.toObject(false);

    context.skillCost = 0;
    context.martialArts = this.document.items.filter((i) => i.type === "martialArt");
    context.martialArts = context.martialArts.sort(sortAlpha);
    context.skillCost += context.martialArts.reduce((a, v) => a + this.getMaCost(v), 0);
    context.kiForces = this.document.items.filter((i) => i.type === "kiForce");
    context.kiForces = context.kiForces.sort(sortAlpha);

    context.skills = context.displayFullSkills ? 
      this.document.items.filter((i) => i.type === "skill") :
      this.document.items.filter((i) => i.type === "skill" && i.system.score > 0);
    
    if (this.searchQuery.skills !== "") {
      const rgx = new RegExp(RegExp.escape(
        foundry.applications.ux.SearchFilter.cleanQuery(this.searchQuery.skills)
      ), "i");
      context.skills = context.skills.filter(i => rgx.test(
        foundry.applications.ux.SearchFilter.cleanQuery(i.name)
      ));
    }

    if (context.sortSkillsAlpha) {
      context.skills = context.skills.sort(sortAlpha);
    } else {
      context.skills = context.skills.sort(sortAlpha).sort(sortScore);
    }

    context.basicSkillsCount = 0;
    context.basicSkills = {
      basic: {
        label: "KULT.Term.BasicSkills",
        groups: {},
      },
    };
    context.generalSkills = {};
    Object.entries(CONFIG.KULT.skillBases).forEach(([k, v]) => {
      context.generalSkills[k] = {
        label: v,
        groups: {},
      };
    });
    context.generalSkillsCount = 0;
    context.maSkills = {
      ma: {
        label: "KULT.Term.MartialArts",
        groups: {},
      },
    };
    context.maSkillsCount = 0;
    context.magicSkills = {
      magic: {
        label: "KULT.Term.Magic",
        groups: {},
      },
    };
    context.magicSkillsCount = 0;

    context.skills.filter((i) => i.system.category === "basic").forEach((i) => {
      const group = i.system.group || 0;
      if (!(group in context.basicSkills.basic.groups))
        context.basicSkills.basic.groups[group] = [];

      context.basicSkills.basic.groups[group].push(i);
      context.basicSkillsCount++;
      context.skillCost += this.getSkillCost(i);
    });

    context.skills.filter((i) => i.system.category === "general").forEach((i) => {
      const category = i.system.base;
      const group = i.system.group || 0;
      if (!(group in context.generalSkills[category].groups))
        context.generalSkills[category].groups[group] = [];
      context.generalSkills[category].groups[group].push(i);
      context.generalSkillsCount++;
      context.skillCost += this.getSkillCost(i);
    });

    let maSkillCost = 0;
    context.skills.filter((i) => i.system.category === "ma").forEach((i) => {
      const group = i.system.group || 0;
      if (!(group in context.maSkills.ma.groups))
        context.maSkills.ma.groups[group] = [];
      context.maSkills.ma.groups[group].push(i);
      context.maSkillsCount++;
      maSkillCost += this.getSkillCost(i);
    });
    context.skillCost += Math.max(0, maSkillCost - (context.martialArts.length * 10));

    context.skills.filter((i) => i.system.category === "magic").forEach((i) => {
      const group = i.system.group || 0;
      if (!(group in context.magicSkills.magic.groups))
        context.magicSkills.magic.groups[group] = [];
      context.magicSkills.magic.groups[group].push(i);
      context.magicSkillsCount++;
      context.skillCost += this.getSkillCost(i);
    });

    Object.entries(context.basicSkills).forEach(([k, v]) => {
      context.basicSkills[k].groups = Object.fromEntries(
        Object.entries(context.basicSkills[k].groups).sort(([a], [b]) => a.localeCompare(b))
      );
    });
    Object.entries(context.generalSkills).forEach(([k, v]) => {
      context.generalSkills[k].groups = Object.fromEntries(
        Object.entries(context.generalSkills[k].groups).sort(([a], [b]) => a.localeCompare(b))
      );
    });

    context.weapons = this.document.items.filter((i) => i.type === "weapon");
    context.armor = this.document.items.filter((i) => i.type === "armor");
    context.equipment = this.document.items.filter((i) => i.type === "equipment");

    if (this.searchQuery.equipment !== "") {
      const rgx = new RegExp(RegExp.escape(
        foundry.applications.ux.SearchFilter.cleanQuery(this.searchQuery.equipment)
      ), "i");
      context.weapons = context.weapons.filter(i => rgx.test(
        foundry.applications.ux.SearchFilter.cleanQuery(i.name)
      ));
      context.armor = context.armor.filter(i => rgx.test(
        foundry.applications.ux.SearchFilter.cleanQuery(i.name)
      ));
      context.equipment = context.equipment.filter(i => rgx.test(
        foundry.applications.ux.SearchFilter.cleanQuery(i.name)
      ));
    }

    if (context.sortEquipAlpha) {
      context.weapons = context.weapons.sort(sortAlpha);
      context.armor = context.armor.sort(sortAlpha);
      context.equipment = context.equipment.sort(sortAlpha);
    } else {
      context.weapons = context.weapons.sort(sortAlpha);//.sort(sortScore);
      context.armor = context.armor.sort(sortAlpha);//.sort(sortScore);
      context.equipment = context.equipment.sort(sortAlpha);//.sort(sortScore);
    }

    context.darkSecrets = this.document.items.filter((i) => i.type === "darkSecret");
    context.darkSecrets = context.darkSecrets.sort(sortAlpha);
    context.disadvantages = this.document.items.filter((i) => i.type === "disadvantage");
    context.disadvantages = context.disadvantages.sort(sortAlpha);
    context.advantages = this.document.items.filter((i) => i.type === "advantage");
    context.advantages = context.advantages.sort(sortAlpha);
    context.limitations = this.document.items.filter((i) => i.type === "limitation");
    context.limitations = context.limitations.sort(sortAlpha);
    context.powers = this.document.items.filter((i) => i.type === "power");
    context.powers = context.powers.sort(sortAlpha);

    context.conditionBpm = this._ekgConfig.bpm;
    context.conditionColor = this._ekgConfig.color;

    context.enrichedDescription = await foundry.applications.ux.TextEditor.enrichHTML(
      this.document.system.description
    );

    for (const item of actorData.items) {
      item.enrichedDescription = await foundry.applications.ux.TextEditor.enrichHTML(
        item.system.description
      );
    }

    // adjust polaroid caption
    const polaroidWidth = 185;
    let captionSize = 24;
    let subCaptionSize = 18;
    let capWidth = 500;
    let subCapWidth = 500;

    while (capWidth > polaroidWidth) {
      capWidth = getTextWidth(this.actor.name, `${captionSize}px Permanent Marker`);
      captionSize += -1;
    }
    context.captionSize = captionSize;
    while (subCapWidth > polaroidWidth) {
      subCapWidth = getTextWidth(this.actor.system.archetype, `${subCaptionSize}px Permanent Marker`);
      subCaptionSize += -1;
    }
    context.subCaptionSize = Math.min(subCaptionSize, captionSize - 4);

    context.quickbar = [];
    for (let i = 0; i < 2; i++) {
      const slotUuid = this.actor.system.quickbar[`slot${i}`];
      const slot = slotUuid ? await fromUuidSync(slotUuid) : null;
      context.quickbar.push(slot);
    }

    // get living standard values according to setting preference
    const livingStandardType = game.settings.get("kult", "livingStandard");
    context.livingStandards = livingStandardType === "original" ?
      CONFIG.KULT.livingStandards : CONFIG.KULT.modernLivingStandards;

    context.effects = prepareActiveEffectCategories(
      this.actor.allApplicableEffects()
    );
    
    return context;
  }

  static async createHandler(event, target) {
    const type = target.dataset.type;
    const typeLabel = game.i18n.localize(`TYPES.Item.${type}`);
    const name = `New ${typeLabel}`;
    const data = foundry.utils.duplicate(target.dataset);
    delete data["type"];
    const itemData = {
      name, type,
      system: data
    };
    const item = await Item.create(itemData, {parent: this.actor});
    await item.sheet.render(true); 
  }

  static editHandler(event, target) {
    const listItem = target.closest(".item");
    const itemUuid = listItem?.dataset?.itemUuid || target.dataset.itemUuid;
    const item = fromUuidSync(itemUuid);
    return item.sheet.render(true);
  }

  static async deleteHandler(event, target) {
    const listItem = target.closest(".item");
    const item = await fromUuid(listItem.dataset.itemUuid);
    const proceed = await foundry.applications.api.DialogV2.confirm({
      content: game.i18n.format("KULT.Message.ConfirmItemDelete", { item: item.name }),
      rejectClose: false,
      modal: true
    });
    if (proceed) return item.delete();
  }

  static addWoundHandler(event, target) {
    let type = target.dataset.type;
    this.actor.inflictWound(type);
  }

  static removeWoundHandler(event, target) {
    let type = target.dataset.type;
    this.actor.healWound(type);
  }

  static async reloadHandler(event, target) {
    const item = await fromUuid(target.dataset.itemUuid);
    if (!item || item.type !== "weapon") return;
    if (!item.system.magazine.max || item.system.magazine.value === item.system.magazine.max) return;

    let update = {};
    update["system.magazine.value"] = item.system.magazine.max;

    await item.update(update);

    const content = game.i18n.format("KULT.Message.Reload", {
      name: this.actor.name, weapon: item.name
    });
    await ChatMessage.create({
      content: `<p>${content}</p>`, 
      speaker: ChatMessage.getSpeaker({ actor: this.actor })
    });
  }

  static async equipItemHandler(event, target) {
    const item = await fromUuid(target.dataset.itemUuid);
    await item.update({
      "system.worn": !item.system.worn
    });
  }

  static async quantityHandler(event, target) {
    const item = await fromUuid(target.dataset.itemUuid);
    const newValue = !!target.dataset.reduce ? item.system.quantity - 1 : item.system.quantity + 1;
    if (!!newValue) {
      await item.update({
        "system.quantity": newValue
      });
    } else {
      return item.delete();
    }
  }

  static async skillSortToggleHandler(event, target) {
    const flag = game.user.getFlag("kult", `sheetPrefs.Character.${this.actor._id}.sortSkillsAlpha`) ?? true;
    await game.user.setFlag("kult", `sheetPrefs.Character.${this.actor._id}.sortSkillsAlpha`, !flag);
    this.render(true);
  }

  static async equipSortToggleHandler(event, target) {
    const flag = game.user.getFlag("kult", `sheetPrefs.Character.${this.actor._id}.sortEquipAlpha`) ?? true;
    await game.user.setFlag("kult", `sheetPrefs.Character.${this.actor._id}.sortEquipAlpha`, !flag);
    this.render(true);
  }

  static async skillToggleHandler(event, target) {
    const flag = game.user.getFlag("kult", `sheetPrefs.Character.${this.actor._id}.displayFullSkills`) ?? true;
    await game.user.setFlag("kult", `sheetPrefs.Character.${this.actor._id}.displayFullSkills`, !flag);
    this.render(true);
  }

  static async editToggleHandler(event, target) {
    const flag = game.user.getFlag("kult", `sheetPrefs.Character.${this.actor._id}.editMode`) ?? false;
    await game.user.setFlag("kult", `sheetPrefs.Character.${this.actor._id}.editMode`, !flag);
    this.render(true);
  }

  static async autoToggleHandler(event, target) {
    const item = await fromUuid(target.dataset.itemUuid);
    let mode = "burst";
    if (item.system.fireMode === "burst") {
      mode = "salvo";
    } else if (item.system.fireMode === "salvo") {
      mode = "single";
    }
    await item.update({
      "system.fireMode": mode
    });
  }

  static statusToggleHandler(event, target) {
    const statusId = target.dataset.statusId;
    if (!statusId) return;
    this.actor.toggleStatusEffect(statusId);
  }

  static effectHandler(event, target) {
    const document =
      target.dataset.parentId === this.actor.id
        ? this.actor
        : this.actor.items.get(target.dataset.parentId);
    onManageActiveEffect(event, target, document);
  }

  static async toggleSettingHandler(event, target) {
    const section = target.dataset.section;
    if (!section) return;

    const flag = this.settings;
    flag[section] = !flag[section];
    await game.user.setFlag("kult", `sheetPrefs.Character.${this.actor._id}.settings`, flag);
    this.render(true);
  }

  static async actorFormHandler(event, form, formData) {
    // handle item updates (format = "item_{id}.{systemPath}")
    const items = Object.keys(formData.object).filter(key => key.includes('item_'));
    items.forEach((i) => {
      const newValue = formData.object[i];
      const [original, itemId, path] = i.match(/^[^_]+_([^.]+)\.(.+)$/);
      const item = this.actor.items.get(itemId);
      if (!item) return;

      const originalValue = foundry.utils.getProperty(item, path);
      if (originalValue === newValue) return;
      const itemUpdate = {};
      itemUpdate[path] = newValue;
      item.update(itemUpdate);
    });

    Object.entries(formData.object).forEach(([k, v]) => {
      if (!k.includes("formula") && typeof v === "string" && ["+", "-"].includes(v.trim()[0])) {
        const current = foundry.utils.getProperty(this.actor, k) || 0;
        const change = Roll.safeEval(v);
        if (!isNaN(change)) {
          formData.object[k] = current + change;
        }
      }
    });

    await this.actor.update(formData.object);
    this.render(true);
  }

  getSkillCost(skill) {
    let cost = skill.system.score;
    const base = skill.system.base in this.actor.system.abilities ? this.actor.system.abilities[skill.system.base].total : 999;
    if (cost > base) cost += (cost - base) * 2;
    if (skill.system.defaultScore) {
      let defaultCost = skill.system.defaultScore;
      if (defaultCost > base) defaultCost += (defaultCost - base) * 2;
      cost += -defaultCost;
    }
    return cost;
  }

  getMaCost(ma) {
    const maMultiplier = this.actor.system.maMultiplier || 1;
    return CONFIG.KULT.maExpertises[ma.system.expertise].cost * maMultiplier;
  }

  _canDragStart(selector) {
    return this.isEditable;
  }
  _canDragDrop(selector) {
    return this.isEditable;
  }

  _onDragStart(event) {
    if ("link" in event.target.dataset) return;

    if (event.target.dataset.itemUuid) {
      const item = fromUuidSync(event.target.dataset.itemUuid);
      if (!item) return;

      const dragData = {
        type: "Item",
        uuid: item.uuid,
        fromInternal: true,
        slot: event.target.dataset.slot,
      };
      event.dataTransfer.setData("text/plain", JSON.stringify(dragData));
    } else if (event.target.dataset.effectId) {
      const effect = this.actor.effects.get(event.target.dataset.effectId);
      if (!effect) return;

      const dragData = { type: "Effect", uuid: effect.uuid, fromInternal: true };
      event.dataTransfer.setData("text/plain", JSON.stringify(dragData));
    }
  }

  _onDragOver(event) {}

  async _onDrop(event) {
    const data = foundry.applications.ux.TextEditor.implementation.getDragEventData(event);
    // if (data.fromInternal) return false;

    switch (data.type) {
        case "Item":
          if (data.fromInternal) {
            this._onDropItemInternal(event, data);
          } else {
            this._onDropItem(event, data);
          }
          break;
        case "Effect":
          this._onDropEffect(event, data);
          break;
    }
  }

  async _onDropItemInternal(event, data) {
    const item = await Item.implementation.fromDropData(data);
    if (!item) return false;
    if (item.type !== "weapon") return false;

    const slotElement = event.target.closest("[data-slot]");

    if (slotElement) {
      const slot = parseInt(slotElement.dataset.slot) || 0;
      let update = {};
      update[`system.quickbar.slot${slot}`] = item.uuid;

      // swap slots if found
      if (data.slot) {
        const itemUuid = slotElement.dataset.itemUuid || "";
        update[`system.quickbar.slot${data.slot}`] = itemUuid;
      }

      return this.actor.update(update);
    } else {
      // remove weapon from slot ?
      const slot = parseInt(data.slot);
      if (Number.isNaN(slot)) return;
      let update = {};
      update[`system.quickbar.slot${slot}`] = null;

      return this.actor.update(update);
    }
  }

  async _onDropItem(event, data) {
    const item = await Item.implementation.fromDropData(data);
    if (!item) return false;
    if (item.actor?.uuid === this.actor.uuid) return false;

    const itemData = item.toObject();
    const sameItem = this.actor.items.find(i => i.name === itemData.name && i.type === itemData.type);
    if (sameItem?.system.quantity) {
      return await sameItem.update({
        "system.quantity": sameItem.system.quantity + itemData.system.quantity
      });
    } else {
      return this.actor.createEmbeddedDocuments("Item", [itemData]);
    }
  }

  async _onDropEffect(event, data) {
    const effect = await ActiveEffect.implementation.fromDropData(data);
    if (!effect) return false;

    const effectData = effect.toObject();
    const sameEffect = this.actor.effects.find(i => i.id === effectData._id);
    if (!sameEffect) {
      return this.actor.createEmbeddedDocuments("ActiveEffect", [effectData]);
    }

    return false;
  }

}

export class KultCharacterSheet extends KultActorSheet {

  get creationSheet() {
    return (this.#creationSheet??= KultCharacterCreationSheet ? new KultCharacterCreationSheet({ document: this.document }) : null);
  }

  #creationSheet;
  #searchFilter = {
    skills: null,
    equipment: null,
  };

  constructor(options = {}) {
    super(options);

    this.#searchFilter.skills = new foundry.applications.ux.SearchFilter({
      inputSelector: 'input[type="search"].search-skills',
      contentSelector: '[data-application-part="skills"] .wrapper',
      initial: this.searchQuery.skills,
      callback: this._onSearchFilterSkills.bind(this)
    });
    this.#searchFilter.equipment = new foundry.applications.ux.SearchFilter({
      inputSelector: 'input[type="search"].search-equipment',
      contentSelector: '[data-application-part="equipment"] .wrapper',
      initial: this.searchQuery.equipment,
      callback: this._onSearchFilterEquipment.bind(this)
    });
  }

  static DEFAULT_OPTIONS = {
    tag: "form",
    form: {
      handler: KultCharacterSheet.actorFormHandler,
      submitOnChange: true,
      closeOnSubmit: false
    },
    classes: ["kult", "sheet", "actor", "character"],
    window: {
      resizable: true
    },
    position: {
      width: 800,
      height: 800,
    },
    actions: {
      roll: KultRolls.rollHandler,
      itemRoll: KultRolls.itemRollHandler,
      itemDisplay: KultRolls.itemDisplayHandler,
      damageRoll: KultRolls.damageRollHander,
      display: KultRolls.displayHandler,
      create: KultCharacterSheet.createHandler,
      edit: KultCharacterSheet.editHandler,
      delete: KultCharacterSheet.deleteHandler,
      addWound: KultCharacterSheet.addWoundHandler,
      removeWound: KultCharacterSheet.removeWoundHandler,
      reload: KultCharacterSheet.reloadHandler,
      equipItem: KultCharacterSheet.equipItemHandler,
      quantity: KultCharacterSheet.quantityHandler,
      skillSortToggle: KultCharacterSheet.skillSortToggleHandler,
      skillToggle: KultCharacterSheet.skillToggleHandler,
      editToggle: KultCharacterSheet.editToggleHandler,
      equipSortToggle: KultCharacterSheet.equipSortToggleHandler,
      autoToggle: KultCharacterSheet.autoToggleHandler,
      toggleSetting: KultCharacterSheet.toggleSettingHandler,
      creation: KultCharacterSheet.creationHandler,
      statusToggle: KultCharacterSheet.statusToggleHandler,
      effectToggle: KultCharacterSheet.effectHandler,
      effectCreate: KultCharacterSheet.effectHandler,
      effectEdit: KultCharacterSheet.effectHandler,
      effectDelete: KultCharacterSheet.effectHandler,
    },
    dragDrop: [{ dragSelector: "[draggable]", dropSelector: null }],
  }

  static PARTS = {
    header: {
      template: "systems/kult/templates/actor/character/header.hbs",
    },
    quickbar: {
      template: "systems/kult/templates/actor/character/quickbar.hbs",
    },
    tabs: {
      template: "templates/generic/tab-navigation.hbs",
    },
    skills: {
      template: "systems/kult/templates/actor/character/skills.hbs",
      scrollable: [".wrapper"],
    },
    equipment: {
      template: "systems/kult/templates/actor/character/equipment.hbs",
      scrollable: [".wrapper"],
    },
    balance: {
      template: "systems/kult/templates/actor/character/balance.hbs",
      scrollable: [".wrapper"],
    },
    personal: {
      template: "systems/kult/templates/actor/character/personal.hbs",
      scrollable: [".wrapper"],
    },
    effects: {
      template: "systems/kult/templates/effects.hbs",
      scrollable: [".wrapper"],
    },
    settings: {
      template: "systems/kult/templates/actor/character/settings.hbs",
      scrollable: [".wrapper"],
    },
  }

  static TABS = {
    primary: {
      tabs: [
        { id: "skills", label: "KULT.Tab.skills" },
        { id: "equipment", label: "KULT.Tab.equipment" },
        { id: "balance", label: "KULT.Tab.balance" }, 
        { id: "personal", label: "KULT.Tab.personal" },
        { id: "effects", label: "KULT.Tab.effects" }, 
        { id: "settings", icon: "fas fa-gear", tooltip: "KULT.Tab.settings" }
      ],
      initial: "skills",
    },
    skillTabs: {
      tabs: [
        { id: "skills_basic" }, { id: "skills_general" }
      ],
      labelPrefix: "KULT.Tab",
      initial: "skills_basic",
    },
  };

  _getHeaderControls() {
    const controls = super._getHeaderControls();
    
    controls.unshift({
      icon: "fas fa-person-limbs-wide",
      label: "KULT.Term.CharacterCreation",
      action: "creation",
      ownership: "OWNER"
    });

    return controls;
  }

  async _onRender(context, options) {
    super._onRender(context, options);

    this.#searchFilter.skills.bind(this.element);
    this.#searchFilter.equipment.bind(this.element);

    this.element.querySelectorAll("[data-action=quantity]").forEach((button) => {
      button.addEventListener("contextmenu", (e) => {
        e.preventDefault();
        button.dataset.reduce = true;
        KultCharacterSheet.quantityHandler(e, button);
      });
    });
  }

  _getTabsConfig(group) {
    const tabs = foundry.utils.deepClone(super._getTabsConfig(group));

    if (group === "skillTabs") {
      if (!!this.settings.ma) {
        tabs.tabs.push({ id: "skills_ma", group: "skillTabs" });
      }
      if (!!this.settings.magic) {
        tabs.tabs.push({ id: "skills_magic", group: "skillTabs" });
      }
    }
    return tabs;
  }

  async _prepareContext(options) {
    const context = await super._prepareContext(options);
    const actorData = this.document.toObject(false);

    context.tabs = this._prepareTabs("primary");
    context.skillTabs = this._prepareTabs("skillTabs");

    context.searchQuery = this.searchQuery;
    
    return context;
  }

  async _preparePartContext(partId, context) {
    context.tab = context.tabs[partId];
    
    return context;
  }

  async _onSearchFilterSkills(event, query, rgx, html) {
    if (this.searchQuery.skills === query) return;
    this.searchQuery.skills = query;
    this.render();
  }

  async _onSearchFilterEquipment(event, query, rgx, html) {
    if (this.searchQuery.equipment === query) return;
    this.searchQuery.equipment = query;
    this.render();
  }

  static async creationHandler(event, target) {
    event.stopPropagation();
    await this.creationSheet.render({ force: true });
  }
}

class KultCharacterCreationSheet extends KultActorSheet {

  static DEFAULT_OPTIONS = {
    tag: "form",
    form: {
      handler: KultCharacterCreationSheet.actorFormHandler,
      submitOnChange: true,
      closeOnSubmit: false
    },
    classes: ["kult", "sheet", "settings"],
    window: {
      framed: true,
      icon: "fas fa-person-limbs-wide",
    },
    position: {
      width: 200,
      height: "auto",
    },
    dragDrop: [],
  }

  static PARTS = {
    form: {
      template: "systems/kult/templates/actor/character/creation.hbs"
    }
  }

  async _prepareContext(options) {
    const context = await super._prepareContext(options);
    const actorData = this.document.toObject(false);

    return context;
  }
}

export class KultNpcSheet extends KultActorSheet {

  static DEFAULT_OPTIONS = {
    tag: "form",
    form: {
      handler: KultNpcSheet.actorFormHandler,
      submitOnChange: true,
      closeOnSubmit: false
    },
    classes: ["kult", "sheet", "actor", "npc"],
    window: {
      resizable: true
    },
    position: {
      width: 520,
      height: 600,
    },
    actions: {
      roll: KultRolls.rollHandler,
      itemRoll: KultRolls.itemRollHandler,
      itemDisplay: KultRolls.itemDisplayHandler,
      damageRoll: KultRolls.damageRollHander,
      display: KultRolls.displayHandler,
      create: KultNpcSheet.createHandler,
      edit: KultNpcSheet.editHandler,
      delete: KultNpcSheet.deleteHandler,
      addWound: KultNpcSheet.addWoundHandler,
      removeWound: KultNpcSheet.removeWoundHandler,
      reload: KultNpcSheet.reloadHandler,
      equipItem: KultNpcSheet.equipItemHandler,
      skillSortToggle: KultNpcSheet.skillSortToggleHandler,
      skillToggle: KultNpcSheet.skillToggleHandler,
      editToggle: KultNpcSheet.editToggleHandler,
      equipSortToggle: KultNpcSheet.equipSortToggleHandler,
      autoToggle: KultNpcSheet.autoToggleHandler,
      fullSheetToggle: KultNpcSheet.fullSheetToggleHandler,
      terrorThrow: KultNpcSheet.terrorThrowHandler,
      statusToggle: KultNpcSheet.statusToggleHandler,
      effectToggle: KultNpcSheet.effectHandler,
      effectCreate: KultNpcSheet.effectHandler,
      effectEdit: KultNpcSheet.effectHandler,
      effectDelete: KultNpcSheet.effectHandler,
    },
    dragDrop: [{ dragSelector: "[draggable]", dropSelector: null }],
  }

  static PARTS = {
    header: {
      template: "systems/kult/templates/actor/npc/header.hbs",
    },
    tabs: {
      template: "templates/generic/tab-navigation.hbs",
    },
    body: {
      template: "systems/kult/templates/actor/npc/body.hbs",
      scrollable: [".wrapper"],
    },
    description: {
      template: "systems/kult/templates/actor/npc/description.hbs",
      scrollable: [".wrapper"],
    },
    effects: {
      template: "systems/kult/templates/effects.hbs",
      scrollable: [".wrapper"],
    },
    settings: {
      template: "systems/kult/templates/actor/npc/settings.hbs",
      scrollable: [".wrapper"],
    },
  }

  static TABS = {
    primary: {
      tabs: [
        { id: "body", label: "KULT.Tab.body" },
        { id: "description", label: "KULT.Tab.description" },
        { id: "effects", label: "KULT.Tab.effects" }, 
        { id: "settings", icon: "fas fa-gear", tooltip: "KULT.Tab.settings" }
      ],
      initial: "body",
    },
  };

  async _prepareContext(options) {
    const context = await super._prepareContext(options);
    const actorData = this.document.toObject(false);

    context.displayFullNpc = game.user.getFlag("kult", `sheetPrefs.Character.${this.actor._id}.displayFullNpc`) ?? true;

    context.npcSkills = context.skills.filter((i) => i.system.category !== "magic");
    context.magic = context.skills.filter((i) => i.system.category === "magic");

    context.enrichedCapacityDetails = await foundry.applications.ux.TextEditor.enrichHTML(
      this.document.system.settings.damageCapacity.capacityDetails
    );
    context.enrichedPersonality = await foundry.applications.ux.TextEditor.enrichHTML(
      this.document.system.personalData.personality
    );
    context.enrichedSenses = await foundry.applications.ux.TextEditor.enrichHTML(
      this.document.system.personalData.communication
    );
    context.enrichedCommunication = await foundry.applications.ux.TextEditor.enrichHTML(
      this.document.system.personalData.communication
    );
    
    return context;
  }

  async _preparePartContext(partId, context) {
    context.tab = context.tabs[partId];
    
    return context;
  }

  static async fullSheetToggleHandler(event, target) {
    const flag = game.user.getFlag("kult", `sheetPrefs.Character.${this.actor._id}.displayFullNpc`) ?? true;
    await game.user.setFlag("kult", `sheetPrefs.Character.${this.actor._id}.displayFullNpc`, !flag);
    this.render(true);
  }

  static async terrorThrowHandler(event, target) {
    event.stopPropagation();

    const template = await foundry.applications.handlebars
      .renderTemplate("systems/kult/templates/chat/terror.hbs", {
        config: CONFIG.KULT,
        actor: this.actor,
        terror: this.actor.system.terror
    });

    let chatData = {
      speaker: ChatMessage.getSpeaker({ actor: this.actor }),
      flavor: `${this.actor.name} ${game.i18n.localize("KULT.Term.TerrorThrow")}`,
      content: template,
    };
    const message = await ChatMessage.create(chatData);
  }

}
