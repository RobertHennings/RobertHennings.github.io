/* Secret New Year's Eve fireworks page */
(function () {
  "use strict";

  var canvas = document.getElementById("nye-canvas");
  var root = document.documentElement;
  if (!canvas || !canvas.getContext) return;

  var ctx = canvas.getContext("2d");
  if (!ctx) return;

  var controls = document.getElementById("nye-controls");
  var input = document.getElementById("nye-input");
  var messageEl = document.getElementById("nye-message");
  var DEFAULT_LINES = [
    "Danke Mama & Papa!",
    "Danke für eure Unterstützung,",
    "habt ein schönes neues Jahr!",
  ];
  var DEFAULT_SETTINGS = {
    palette: "classic",
    scenery: "standard",
    moonStyle: "full",
    moonBrightness: 100,
    shape: "sphere",
    textMotion: "scatter",
    speed: 1,
    intensity: 100,
    density: 100,
    size: 100,
    glow: 100,
    trail: 100,
    stars: 100,
    loop: false,
    loopInterval: 1.3,
    click: true,
  };
  var settings = {
    palette: DEFAULT_SETTINGS.palette,
    scenery: DEFAULT_SETTINGS.scenery,
    moonStyle: DEFAULT_SETTINGS.moonStyle,
    moonBrightness: DEFAULT_SETTINGS.moonBrightness,
    shape: DEFAULT_SETTINGS.shape,
    textMotion: DEFAULT_SETTINGS.textMotion,
    speed: DEFAULT_SETTINGS.speed,
    intensity: DEFAULT_SETTINGS.intensity,
    density: DEFAULT_SETTINGS.density,
    size: DEFAULT_SETTINGS.size,
    glow: DEFAULT_SETTINGS.glow,
    trail: DEFAULT_SETTINGS.trail,
    stars: DEFAULT_SETTINGS.stars,
    loop: DEFAULT_SETTINGS.loop,
    loopInterval: DEFAULT_SETTINGS.loopInterval,
    click: DEFAULT_SETTINGS.click,
  };
  var PALETTE_VALUES = { classic: true, vivid: true, ice: true, emerald: true };
  var SCENERY_VALUES = { standard: true, kiel: true };
  var MOON_VALUES = {
    full: true,
    half: true,
    crescent: true,
    "waning-crescent": true,
    new: true,
  };
  var SHAPE_VALUES = { sphere: true, ring: true, willow: true, palm: true };
  var MOTION_VALUES = { scatter: true, drop: true, rise: true, sides: true };
  var sceneEl = document.querySelector(".nye-scene");
  var skylineStandard = document.getElementById("nye-skyline-standard");
  var skylineKiel = document.getElementById("nye-skyline-kiel");
  var settingsDetails = document.getElementById("nye-settings");
  var paletteInput = document.getElementById("nye-palette");
  var sceneryInput = document.getElementById("nye-scenery");
  var moonStyleInput = document.getElementById("nye-moon-style");
  var moonBrightnessInput = document.getElementById("nye-moon-brightness");
  var shapeInput = document.getElementById("nye-shape");
  var textMotionInput = document.getElementById("nye-text-motion");
  var speedInput = document.getElementById("nye-speed");
  var intensityInput = document.getElementById("nye-intensity");
  var densityInput = document.getElementById("nye-density");
  var sizeInput = document.getElementById("nye-size");
  var glowInput = document.getElementById("nye-glow");
  var trailInput = document.getElementById("nye-trail");
  var starsInput = document.getElementById("nye-stars");
  var loopInput = document.getElementById("nye-loop");
  var loopIntervalInput = document.getElementById("nye-loop-interval");
  var clickInput = document.getElementById("nye-click");
  var resetSettingsBtn = document.getElementById("nye-reset-settings");
  var speedOut = document.getElementById("nye-speed-out");
  var intensityOut = document.getElementById("nye-intensity-out");
  var densityOut = document.getElementById("nye-density-out");
  var sizeOut = document.getElementById("nye-size-out");
  var glowOut = document.getElementById("nye-glow-out");
  var trailOut = document.getElementById("nye-trail-out");
  var starsOut = document.getElementById("nye-stars-out");
  var loopIntervalOut = document.getElementById("nye-loop-interval-out");
  var moonBrightnessOut = document.getElementById("nye-moon-brightness-out");
  var createLinkBtn = document.getElementById("nye-create-link");
  var copyLinkBtn = document.getElementById("nye-copy-link");
  var shareUrlInput = document.getElementById("nye-share-url");
  var shareStatus = document.getElementById("nye-share-status");
  var recordStoryBtn = document.getElementById("nye-record-story");
  var recordStoryStatus = document.getElementById("nye-record-status");

  function parseMessage(raw) {
    var lines = String(raw || "")
      .replace(/\r\n?/g, "\n")
      .split("\n")
      .map(function (line) {
        return line.trim();
      })
      .filter(function (line) {
        return line.length > 0;
      });
    if (!lines.length) return DEFAULT_LINES.slice();
    if (lines.length > 6) {
      lines = lines.slice(0, 5).concat([lines.slice(5).join(" ")]);
    }
    return lines;
  }

  function renderStaticMessage(lines) {
    if (!messageEl) return;
    messageEl.textContent = "";
    var title = document.createElement("h1");
    title.textContent = lines[0] || "";
    messageEl.appendChild(title);
    if (lines.length > 1) {
      var p = document.createElement("p");
      for (var i = 1; i < lines.length; i++) {
        if (i > 1) p.appendChild(document.createElement("br"));
        p.appendChild(document.createTextNode(lines[i]));
      }
      messageEl.appendChild(p);
    }
  }

  function readInputLines() {
    if (!input) return DEFAULT_LINES.slice();
    var raw = input.value;
    var lines = parseMessage(raw);
    if (!raw.trim()) input.value = DEFAULT_LINES.join("\n");
    return lines;
  }

  function setSkylineVisibility(el, visible) {
    if (!el) return;
    if (visible) el.removeAttribute("hidden");
    else el.setAttribute("hidden", "");
  }

  function applyScenery(name) {
    var selected = SCENERY_VALUES[name] ? name : DEFAULT_SETTINGS.scenery;
    setSkylineVisibility(skylineStandard, selected === "standard");
    setSkylineVisibility(skylineKiel, selected === "kiel");
    root.setAttribute("data-nye-scenery", selected);
  }

  function applyMoon(style, brightness) {
    var selected = MOON_VALUES[style] ? style : DEFAULT_SETTINGS.moonStyle;
    root.setAttribute("data-nye-moon", selected);
    root.style.setProperty(
      "--nye-moon-brightness",
      (brightness / 100).toFixed(2),
    );
  }

  function applySharedStateFromHash() {
    var raw = (window.location.hash || "").replace(/^#/, "");
    if (!raw) return false;
    var params;
    try {
      params = new URLSearchParams(raw);
    } catch (error) {
      return false;
    }
    var applied = false;

    function setSelect(el, key, allowed) {
      if (!el || !params.has(key)) return;
      var value = params.get(key);
      if (!allowed || !allowed[value]) return;
      el.value = value;
      applied = true;
    }

    function setRange(el, key, min, max) {
      if (!el || !params.has(key)) return;
      var value = parseFloat(params.get(key));
      if (!isFinite(value)) return;
      el.value = String(clamp(value, min, max));
      applied = true;
    }

    function setCheckbox(el, key) {
      if (!el || !params.has(key)) return;
      var value = String(params.get(key)).toLowerCase();
      if (
        value === "1" ||
        value === "true" ||
        value === "on" ||
        value === "yes"
      ) {
        el.checked = true;
        applied = true;
      } else if (
        value === "0" ||
        value === "false" ||
        value === "off" ||
        value === "no"
      ) {
        el.checked = false;
        applied = true;
      }
    }

    setSelect(paletteInput, "palette", PALETTE_VALUES);
    setSelect(sceneryInput, "scenery", SCENERY_VALUES);
    setSelect(moonStyleInput, "moon", MOON_VALUES);
    setRange(moonBrightnessInput, "moonBrightness", 0, 200);
    setSelect(shapeInput, "shape", SHAPE_VALUES);
    setSelect(textMotionInput, "motion", MOTION_VALUES);
    setRange(speedInput, "speed", 0.5, 2);
    setRange(intensityInput, "intensity", 0, 150);
    setRange(densityInput, "density", 50, 150);
    setRange(sizeInput, "size", 50, 160);
    setRange(glowInput, "glow", 0, 200);
    setRange(trailInput, "trail", 0, 250);
    setRange(starsInput, "stars", 0, 200);
    setRange(loopIntervalInput, "loopInterval", 0.5, 3);
    setCheckbox(loopInput, "loop");
    setCheckbox(clickInput, "click");

    if (params.has("msg") && input) {
      var message = params.get("msg");
      if (typeof message === "string") {
        input.value = message.slice(0, 600);
        applied = true;
      }
    }

    return applied;
  }

  var sharedStateFromHash = applySharedStateFromHash();
  applyScenery(sceneryInput ? sceneryInput.value : DEFAULT_SETTINGS.scenery);

  function getPanelOffset() {
    if (!controls) return 0;
    var rect = controls.getBoundingClientRect();
    if (!rect || rect.height <= 0) return 0;
    return Math.max(
      0,
      Math.min(window.innerHeight, window.innerHeight - rect.top),
    );
  }

  function scaleSceneY(scale) {
    if (!isFinite(scale) || Math.abs(scale - 1) < 0.0001) return;
    var i, j;
    var centerX = W * 0.5;
    function scaleAroundCenterX(value) {
      return centerX + (value - centerX) * scale;
    }
    for (i = 0; i < stars.length; i++) {
      stars[i].y *= scale;
    }
    for (i = 0; i < rockets.length; i++) {
      var rocket = rockets[i];
      rocket.y0 *= scale;
      rocket.apexY *= scale;
      rocket.y *= scale;
      if (rocket.particleRadius) rocket.particleRadius *= scale;
      for (j = 0; j < rocket.trail.length; j++) {
        rocket.trail[j].y *= scale;
      }
      if (rocket.group) {
        rocket.x0 = scaleAroundCenterX(rocket.x0);
        rocket.apexX = scaleAroundCenterX(rocket.apexX);
        rocket.x = scaleAroundCenterX(rocket.x);
        for (j = 0; j < rocket.trail.length; j++) {
          rocket.trail[j].x = scaleAroundCenterX(rocket.trail[j].x);
        }
        for (j = 0; j < rocket.group.length; j++) {
          rocket.group[j].x = scaleAroundCenterX(rocket.group[j].x);
          rocket.group[j].y *= scale;
        }
      }
    }
    for (i = 0; i < sparks.length; i++) {
      var spark = sparks[i];
      spark.y *= scale;
      spark.vy *= scale;
      spark.gravity *= scale;
    }
    for (i = 0; i < letterParticles.length; i++) {
      var p = letterParticles[i];
      p.x = scaleAroundCenterX(p.x);
      p.prevX = scaleAroundCenterX(p.prevX);
      p.tx = scaleAroundCenterX(p.tx);
      p.sx = scaleAroundCenterX(p.sx);
      p.vx *= scale;
      p.y *= scale;
      p.prevY *= scale;
      p.ty *= scale;
      p.sy *= scale;
      p.vy *= scale;
      p.curve *= scale;
      p.radius *= scale;
    }
  }

  function updateSceneCssVars() {
    var vh = window.innerHeight || viewportH || 0;
    var sceneH = Math.max(1, vh - panelOffset);
    var baseSkyline = vh <= 520 ? vh * 0.18 : clamp(vh * 0.16, 78, 190);
    var skylineHeight = Math.max(36, Math.min(baseSkyline, sceneH * 0.2));
    root.style.setProperty("--nye-panel-height", panelOffset.toFixed(1) + "px");
    root.style.setProperty(
      "--nye-skyline-height",
      skylineHeight.toFixed(1) + "px",
    );
  }

  function syncPanelLayout(force) {
    var nextOffset = getPanelOffset();
    if (!force && Math.abs(nextOffset - panelOffset) < 0.5) return;
    panelOffset = nextOffset;
    updateSceneCssVars();
    if (!(W > 0) || !(H > 0)) return;
    var nextH = Math.max(1, window.innerHeight - panelOffset);
    if (Math.abs(nextH - H) > 0.01) {
      var ratio = nextH / H;
      H = nextH;
      scaleSceneY(ratio);
    }
  }

  var staticSyncRaf = 0;

  function schedulePanelLayoutSync() {
    if (staticSyncRaf) cancelAnimationFrame(staticSyncRaf);
    staticSyncRaf = requestAnimationFrame(function () {
      staticSyncRaf = 0;
      syncPanelLayout(true);
    });
  }

  function bindControls(onSubmit) {
    if (controls) {
      controls.addEventListener("submit", function (event) {
        event.preventDefault();
        onSubmit();
      });
    }
    if (input) {
      input.addEventListener("keydown", function (event) {
        if (event.key === "Enter" && (event.ctrlKey || event.metaKey)) {
          event.preventDefault();
          onSubmit();
        }
      });
    }
  }

  var reduceMotion =
    root.classList.contains("nye-static") ||
    (window.matchMedia &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches);

  if (reduceMotion) {
    root.classList.remove("nye-js");
    root.classList.add("nye-static");
    if (input && !input.value.trim()) input.value = DEFAULT_LINES.join("\n");
    renderStaticMessage(readInputLines());
    bindControls(function () {
      renderStaticMessage(readInputLines());
    });
    window.addEventListener("hashchange", function () {
      if (applySharedStateFromHash()) {
        applyScenery(
          sceneryInput ? sceneryInput.value : DEFAULT_SETTINGS.scenery,
        );
        renderStaticMessage(readInputLines());
      }
    });
    window.addEventListener("resize", function () {
      syncPanelLayout(true);
      schedulePanelLayoutSync();
    });
    if (controls) {
      controls.addEventListener(
        "scroll",
        function () {
          schedulePanelLayoutSync();
        },
        { passive: true },
      );
    }
    if (settingsDetails) {
      settingsDetails.addEventListener("toggle", function () {
        schedulePanelLayoutSync();
      });
    }
    if (typeof ResizeObserver === "function" && controls) {
      new ResizeObserver(function () {
        schedulePanelLayoutSync();
      }).observe(controls);
    }
    syncPanelLayout(true);
    schedulePanelLayoutSync();
    return;
  }

  var TAU = Math.PI * 2;
  var TITLE_FONT = '"Playfair Display", Georgia, "Times New Roman", serif';
  var BODY_FONT = '"Montserrat", "Helvetica Neue", Arial, sans-serif';

  function makePalette(list) {
    return list.map(function (rgb) {
      return {
        rgb: rgb,
        css: "rgb(" + rgb[0] + "," + rgb[1] + "," + rgb[2] + ")",
      };
    });
  }

  var PALETTE_DEFS = {
    classic: {
      title: [
        [255, 247, 224],
        [255, 228, 150],
        [255, 209, 108],
        [255, 184, 116],
        [255, 150, 196],
        [238, 164, 255],
      ],
      body: [
        [255, 249, 232],
        [255, 236, 178],
        [255, 218, 132],
        [255, 190, 156],
        [255, 168, 208],
      ],
      spark: [
        [255, 246, 214],
        [255, 214, 122],
        [255, 145, 190],
        [143, 229, 255],
        [190, 164, 255],
        [165, 245, 190],
        [255, 172, 112],
      ],
    },
    vivid: {
      title: [
        [255, 255, 255],
        [255, 241, 140],
        [255, 176, 86],
        [255, 116, 157],
        [255, 120, 220],
        [170, 155, 255],
      ],
      body: [
        [255, 255, 255],
        [255, 244, 176],
        [255, 210, 130],
        [190, 236, 255],
        [255, 182, 228],
      ],
      spark: [
        [255, 92, 124],
        [255, 183, 77],
        [255, 239, 125],
        [116, 228, 255],
        [142, 255, 180],
        [196, 146, 255],
        [255, 130, 214],
      ],
    },
    ice: {
      title: [
        [255, 255, 255],
        [230, 247, 255],
        [188, 229, 255],
        [143, 204, 255],
        [166, 181, 255],
        [214, 198, 255],
      ],
      body: [
        [245, 252, 255],
        [208, 240, 255],
        [172, 224, 255],
        [214, 214, 255],
        [255, 255, 255],
      ],
      spark: [
        [240, 252, 255],
        [170, 229, 255],
        [120, 198, 255],
        [140, 164, 255],
        [180, 158, 255],
        [139, 242, 228],
        [255, 255, 255],
      ],
    },
    emerald: {
      title: [
        [255, 247, 205],
        [255, 225, 138],
        [190, 245, 175],
        [135, 230, 173],
        [255, 214, 120],
        [242, 255, 221],
      ],
      body: [
        [250, 255, 235],
        [220, 248, 186],
        [184, 238, 173],
        [255, 236, 158],
        [193, 240, 222],
      ],
      spark: [
        [255, 228, 126],
        [160, 246, 178],
        [95, 232, 165],
        [130, 240, 214],
        [255, 247, 196],
        [212, 255, 148],
        [255, 196, 112],
      ],
    },
  };

  var TITLE_PALETTE = [];
  var BODY_PALETTE = [];
  var SPARK_PALETTE = [];

  function applyPalette(name) {
    var def = PALETTE_DEFS[name] || PALETTE_DEFS.classic;
    TITLE_PALETTE = makePalette(def.title);
    BODY_PALETTE = makePalette(def.body);
    SPARK_PALETTE = makePalette(def.spark);
  }

  applyPalette(DEFAULT_SETTINGS.palette);

  var STAR_TINTS = makePalette([
    [255, 255, 255],
    [255, 244, 220],
    [214, 231, 255],
  ]);

  var W = 0;
  var H = 0;
  var VH = 0;
  var DPR = 1;
  var panelOffset = 0;
  var viewportW = 0;
  var viewportH = 0;
  var stars = [];
  var rockets = [];
  var sparks = [];
  var letterParticles = [];
  var elapsed = 0;
  var lastFrame = 0;
  var rafId = 0;
  var textComplete = false;
  var expectedTextCount = 0;
  var currentLines = DEFAULT_LINES.slice();
  var resizeTimer = 0;
  var measureCtx = document.createElement("canvas").getContext("2d");
  var sceneReady = false;
  var settingsRestartTimer = 0;
  var nextAmbientAt = 0;
  var shareCreated = false;

  function clamp(value, min, max) {
    return Math.max(min, Math.min(max, value));
  }

  function updateSettingOutputs() {
    if (speedOut)
      speedOut.textContent = settings.speed.toFixed(1).replace(".", ",") + "×";
    if (intensityOut)
      intensityOut.textContent = Math.round(settings.intensity) + "%";
    if (densityOut) densityOut.textContent = Math.round(settings.density) + "%";
    if (sizeOut) sizeOut.textContent = Math.round(settings.size) + "%";
    if (glowOut) glowOut.textContent = Math.round(settings.glow) + "%";
    if (trailOut) trailOut.textContent = Math.round(settings.trail) + "%";
    if (starsOut) starsOut.textContent = Math.round(settings.stars) + "%";
    if (loopIntervalOut)
      loopIntervalOut.textContent =
        settings.loopInterval.toFixed(1).replace(".", ",") + " s";
    if (moonBrightnessOut)
      moonBrightnessOut.textContent = Math.round(settings.moonBrightness) + "%";
  }

  function readSettings() {
    var nextPalette = paletteInput ? paletteInput.value : settings.palette;
    settings.palette = PALETTE_VALUES[nextPalette]
      ? nextPalette
      : DEFAULT_SETTINGS.palette;

    var nextScenery = sceneryInput ? sceneryInput.value : settings.scenery;
    settings.scenery = SCENERY_VALUES[nextScenery]
      ? nextScenery
      : DEFAULT_SETTINGS.scenery;

    var nextMoonStyle = moonStyleInput
      ? moonStyleInput.value
      : settings.moonStyle;
    settings.moonStyle = MOON_VALUES[nextMoonStyle]
      ? nextMoonStyle
      : DEFAULT_SETTINGS.moonStyle;

    var parsedMoonBrightness = moonBrightnessInput
      ? parseFloat(moonBrightnessInput.value)
      : settings.moonBrightness;
    settings.moonBrightness = clamp(
      isFinite(parsedMoonBrightness)
        ? parsedMoonBrightness
        : DEFAULT_SETTINGS.moonBrightness,
      0,
      200,
    );

    var nextShape = shapeInput ? shapeInput.value : settings.shape;
    settings.shape = SHAPE_VALUES[nextShape]
      ? nextShape
      : DEFAULT_SETTINGS.shape;

    var nextMotion = textMotionInput
      ? textMotionInput.value
      : settings.textMotion;
    settings.textMotion = MOTION_VALUES[nextMotion]
      ? nextMotion
      : DEFAULT_SETTINGS.textMotion;

    var parsedSpeed = speedInput
      ? parseFloat(speedInput.value)
      : settings.speed;
    settings.speed = clamp(
      isFinite(parsedSpeed) ? parsedSpeed : DEFAULT_SETTINGS.speed,
      0.5,
      2,
    );

    var parsedIntensity = intensityInput
      ? parseFloat(intensityInput.value)
      : settings.intensity;
    settings.intensity = clamp(
      isFinite(parsedIntensity) ? parsedIntensity : DEFAULT_SETTINGS.intensity,
      0,
      150,
    );

    var parsedDensity = densityInput
      ? parseFloat(densityInput.value)
      : settings.density;
    settings.density = clamp(
      isFinite(parsedDensity) ? parsedDensity : DEFAULT_SETTINGS.density,
      50,
      150,
    );

    var parsedSize = sizeInput ? parseFloat(sizeInput.value) : settings.size;
    settings.size = clamp(
      isFinite(parsedSize) ? parsedSize : DEFAULT_SETTINGS.size,
      50,
      160,
    );

    var parsedGlow = glowInput ? parseFloat(glowInput.value) : settings.glow;
    settings.glow = clamp(
      isFinite(parsedGlow) ? parsedGlow : DEFAULT_SETTINGS.glow,
      0,
      200,
    );

    var parsedTrail = trailInput
      ? parseFloat(trailInput.value)
      : settings.trail;
    settings.trail = clamp(
      isFinite(parsedTrail) ? parsedTrail : DEFAULT_SETTINGS.trail,
      0,
      250,
    );

    var parsedStars = starsInput
      ? parseFloat(starsInput.value)
      : settings.stars;
    settings.stars = clamp(
      isFinite(parsedStars) ? parsedStars : DEFAULT_SETTINGS.stars,
      0,
      200,
    );

    var parsedLoopInterval = loopIntervalInput
      ? parseFloat(loopIntervalInput.value)
      : settings.loopInterval;
    settings.loopInterval = clamp(
      isFinite(parsedLoopInterval)
        ? parsedLoopInterval
        : DEFAULT_SETTINGS.loopInterval,
      0.5,
      3,
    );

    settings.loop = !!(loopInput && loopInput.checked);
    settings.click = !!(clickInput && clickInput.checked);
    applyPalette(settings.palette);
    applyScenery(settings.scenery);
    applyMoon(settings.moonStyle, settings.moonBrightness);
    if (sceneEl) {
      sceneEl.style.setProperty(
        "--nye-bg-star-opacity",
        (0.8 * clamp(settings.stars / 100, 0, 2)).toFixed(2),
      );
    }
    updateSettingOutputs();
    if (shareCreated && shareUrlInput) {
      shareUrlInput.value = buildShareUrl();
      setShareStatus("Link aktualisiert", false);
    }
  }

  function resetSettingsControls() {
    if (paletteInput) paletteInput.value = DEFAULT_SETTINGS.palette;
    if (sceneryInput) sceneryInput.value = DEFAULT_SETTINGS.scenery;
    if (moonStyleInput) moonStyleInput.value = DEFAULT_SETTINGS.moonStyle;
    if (moonBrightnessInput)
      moonBrightnessInput.value = String(DEFAULT_SETTINGS.moonBrightness);
    if (shapeInput) shapeInput.value = DEFAULT_SETTINGS.shape;
    if (textMotionInput) textMotionInput.value = DEFAULT_SETTINGS.textMotion;
    if (speedInput) speedInput.value = String(DEFAULT_SETTINGS.speed);
    if (intensityInput)
      intensityInput.value = String(DEFAULT_SETTINGS.intensity);
    if (densityInput) densityInput.value = String(DEFAULT_SETTINGS.density);
    if (sizeInput) sizeInput.value = String(DEFAULT_SETTINGS.size);
    if (glowInput) glowInput.value = String(DEFAULT_SETTINGS.glow);
    if (trailInput) trailInput.value = String(DEFAULT_SETTINGS.trail);
    if (starsInput) starsInput.value = String(DEFAULT_SETTINGS.stars);
    if (loopInput) loopInput.checked = DEFAULT_SETTINGS.loop;
    if (loopIntervalInput)
      loopIntervalInput.value = String(DEFAULT_SETTINGS.loopInterval);
    if (clickInput) clickInput.checked = DEFAULT_SETTINGS.click;
    readSettings();
  }

  function bindSettings() {
    if (!settingsDetails) return;
    [
      paletteInput,
      sceneryInput,
      moonStyleInput,
      moonBrightnessInput,
      shapeInput,
      textMotionInput,
      speedInput,
      intensityInput,
      densityInput,
      sizeInput,
      glowInput,
      trailInput,
      starsInput,
      loopInput,
      loopIntervalInput,
      clickInput,
    ].forEach(function (el) {
      if (!el) return;
      el.addEventListener("input", function () {
        readSettings();
      });
      el.addEventListener("change", function () {
        readSettings();
        restartScene(0);
      });
    });

    if (resetSettingsBtn) {
      resetSettingsBtn.addEventListener("click", function () {
        resetSettingsControls();
        restartScene(0);
      });
    }
  }

  function setShareStatus(text, ok) {
    if (!shareStatus) return;
    shareStatus.textContent = text;
    if (ok) shareStatus.setAttribute("data-state", "ok");
    else shareStatus.removeAttribute("data-state");
  }

  function buildShareUrl() {
    var params = new URLSearchParams();
    params.set("palette", settings.palette);
    params.set("scenery", settings.scenery);
    params.set("moon", settings.moonStyle);
    params.set("moonBrightness", String(Math.round(settings.moonBrightness)));
    params.set("shape", settings.shape);
    params.set("motion", settings.textMotion);
    params.set("speed", String(settings.speed));
    params.set("intensity", String(Math.round(settings.intensity)));
    params.set("density", String(Math.round(settings.density)));
    params.set("size", String(Math.round(settings.size)));
    params.set("glow", String(Math.round(settings.glow)));
    params.set("trail", String(Math.round(settings.trail)));
    params.set("stars", String(Math.round(settings.stars)));
    params.set("loop", settings.loop ? "1" : "0");
    params.set("loopInterval", String(settings.loopInterval));
    params.set("click", settings.click ? "1" : "0");
    var message =
      input && input.value.trim() ? input.value : DEFAULT_LINES.join("\n");
    params.set("msg", message);
    return window.location.href.split("#")[0] + "#" + params.toString();
  }

  function createShareLink() {
    if (!shareUrlInput) return;
    readSettings();
    shareCreated = true;
    shareUrlInput.value = buildShareUrl();
    setShareStatus("Link erstellt – Nachricht & Einstellungen enthalten", true);
    shareUrlInput.focus();
    shareUrlInput.select();
  }

  function copyShareLink() {
    if (!shareUrlInput) return;
    if (!shareCreated || !shareUrlInput.value) {
      createShareLink();
    }
    var url = shareUrlInput.value;
    if (!url) return;
    var fallback = function () {
      shareUrlInput.focus();
      shareUrlInput.select();
      var copied = false;
      try {
        copied = document.execCommand("copy");
      } catch (error) {
        copied = false;
      }
      setShareStatus(
        copied ? "Link kopiert" : "Link markiert – bitte manuell kopieren",
        copied,
      );
    };
    if (
      navigator.clipboard &&
      navigator.clipboard.writeText &&
      window.isSecureContext
    ) {
      navigator.clipboard.writeText(url).then(function () {
        setShareStatus("Link kopiert", true);
      }, fallback);
    } else {
      fallback();
    }
  }

  function updateShareLinkIfCreated() {
    if (!shareCreated || !shareUrlInput) return;
    shareUrlInput.value = buildShareUrl();
    setShareStatus("Link aktualisiert", false);
  }

  function bindShare() {
    if (createLinkBtn) createLinkBtn.addEventListener("click", createShareLink);
    if (copyLinkBtn) copyLinkBtn.addEventListener("click", copyShareLink);
    if (input) {
      input.addEventListener("input", function () {
        updateShareLinkIfCreated();
      });
    }
  }

  function setRecordStoryStatus(message, success) {
    if (!recordStoryStatus) return;
    recordStoryStatus.textContent = message;
    if (success) recordStoryStatus.setAttribute("data-state", "ok");
    else recordStoryStatus.removeAttribute("data-state");
  }

  function getStoryMimeType() {
    var types = [
      "video/mp4;codecs=avc1.42E01E",
      "video/mp4",
      "video/webm;codecs=vp9",
      "video/webm",
    ];
    for (var i = 0; i < types.length; i++) {
      if (MediaRecorder.isTypeSupported(types[i])) return types[i];
    }
    return "";
  }

  async function recordStoryVideo() {
    if (!recordStoryBtn || recordStoryBtn.disabled) return;
    if (
      !navigator.mediaDevices ||
      !navigator.mediaDevices.getDisplayMedia ||
      typeof MediaRecorder === "undefined"
    ) {
      setRecordStoryStatus(
        "Videoaufnahme wird in diesem Browser nicht unterstützt.",
        false,
      );
      return;
    }

    recordStoryBtn.disabled = true;
    setRecordStoryStatus("Im Freigabedialog diesen Tab auswählen …", false);

    var displayStream = null;
    var outputStream = null;
    var sourceVideo = null;
    var recorder = null;
    var frameCanvas = null;
    var frameContext = null;
    var frameRequest = 0;
    var stopTimer = 0;
    var chunks = [];
    var cleaned = false;

    function cleanup() {
      if (cleaned) return;
      cleaned = true;
      clearTimeout(stopTimer);
      if (frameRequest) cancelAnimationFrame(frameRequest);
      root.classList.remove("nye-recording");
      if (displayStream) {
        displayStream.getTracks().forEach(function (track) {
          track.stop();
        });
      }
      if (outputStream) {
        outputStream.getTracks().forEach(function (track) {
          track.stop();
        });
      }
      if (sourceVideo) {
        sourceVideo.pause();
        sourceVideo.srcObject = null;
        sourceVideo.remove();
      }
      recordStoryBtn.disabled = false;
    }

    function drawStoryFrame() {
      if (!sourceVideo || sourceVideo.readyState < 2) {
        frameRequest = requestAnimationFrame(drawStoryFrame);
        return;
      }

      var sourceWidth = sourceVideo.videoWidth;
      var sourceHeight = sourceVideo.videoHeight;
      var coverScale = Math.max(
        frameCanvas.width / sourceWidth,
        frameCanvas.height / sourceHeight,
      );
      var coverWidth = sourceWidth * coverScale;
      var coverHeight = sourceHeight * coverScale;

      frameContext.fillStyle = "#050515";
      frameContext.fillRect(0, 0, frameCanvas.width, frameCanvas.height);
      frameContext.save();
      frameContext.filter = "blur(44px) brightness(0.62)";
      frameContext.drawImage(
        sourceVideo,
        (frameCanvas.width - coverWidth) / 2,
        (frameCanvas.height - coverHeight) / 2,
        coverWidth,
        coverHeight,
      );
      frameContext.restore();

      var fitScale = Math.min(
        frameCanvas.width / sourceWidth,
        frameCanvas.height / sourceHeight,
      );
      var fitWidth = sourceWidth * fitScale;
      var fitHeight = sourceHeight * fitScale;
      frameContext.drawImage(
        sourceVideo,
        (frameCanvas.width - fitWidth) / 2,
        (frameCanvas.height - fitHeight) / 2,
        fitWidth,
        fitHeight,
      );
      frameRequest = requestAnimationFrame(drawStoryFrame);
    }

    try {
      displayStream = await navigator.mediaDevices.getDisplayMedia({
        video: {
          displaySurface: "browser",
          frameRate: { ideal: 30, max: 30 },
          cursor: "never",
        },
        audio: false,
        preferCurrentTab: true,
      });

      sourceVideo = document.createElement("video");
      sourceVideo.muted = true;
      sourceVideo.playsInline = true;
      sourceVideo.srcObject = displayStream;
      sourceVideo.style.position = "fixed";
      sourceVideo.style.left = "-2px";
      sourceVideo.style.top = "-2px";
      sourceVideo.style.width = "1px";
      sourceVideo.style.height = "1px";
      sourceVideo.style.opacity = "0";
      sourceVideo.style.pointerEvents = "none";
      document.body.appendChild(sourceVideo);
      await sourceVideo.play();

      root.classList.add("nye-recording");
      await new Promise(function (resolve) {
        requestAnimationFrame(function () {
          requestAnimationFrame(resolve);
        });
      });
      syncPanelLayout(true);
      start();

      frameCanvas = document.createElement("canvas");
      frameCanvas.width = 1080;
      frameCanvas.height = 1920;
      frameContext = frameCanvas.getContext("2d");
      if (!frameContext || !frameCanvas.captureStream) {
        throw new Error("Canvas recording is not supported");
      }

      outputStream = frameCanvas.captureStream(30);
      var mimeType = getStoryMimeType();
      var recorderOptions = { videoBitsPerSecond: 5000000 };
      if (mimeType) recorderOptions.mimeType = mimeType;
      recorder = new MediaRecorder(outputStream, recorderOptions);
      recorder.ondataavailable = function (event) {
        if (event.data && event.data.size) chunks.push(event.data);
      };
      recorder.onstop = function () {
        var blob = new Blob(chunks, {
          type: recorder.mimeType || mimeType || "video/webm",
        });
        var extension = blob.type.indexOf("mp4") !== -1 ? "mp4" : "webm";
        cleanup();
        if (!blob.size) {
          setRecordStoryStatus(
            "Die Aufnahme ist leer. Bitte erneut versuchen.",
            false,
          );
          return;
        }

        var url = URL.createObjectURL(blob);
        var download = document.createElement("a");
        download.className = "nye-record-download";
        download.href = url;
        download.download = "new-year-story." + extension;
        download.textContent =
          extension === "mp4" ? "MP4 herunterladen" : "WebM herunterladen";
        setRecordStoryStatus(
          extension === "mp4" ? "MP4 bereit." : "WebM bereit.",
          true,
        );
        recordStoryStatus.appendChild(download);
        download.click();
        window.setTimeout(function () {
          URL.revokeObjectURL(url);
        }, 60000);
      };
      recorder.onerror = function () {
        cleanup();
        setRecordStoryStatus(
          "Die Aufnahme ist fehlgeschlagen. Bitte erneut versuchen.",
          false,
        );
      };

      displayStream.getVideoTracks().forEach(function (track) {
        track.addEventListener("ended", function () {
          if (recorder && recorder.state !== "inactive") recorder.stop();
        });
      });

      recorder.start(1000);
      drawStoryFrame();
      setRecordStoryStatus("Aufnahme läuft …", false);
      stopTimer = window.setTimeout(function () {
        if (recorder && recorder.state !== "inactive") recorder.stop();
      }, 10000);
    } catch (error) {
      cleanup();
      setRecordStoryStatus(
        error && error.name === "NotAllowedError"
          ? "Freigabe abgebrochen. Es wurde nichts gespeichert."
          : "Aufnahme nicht möglich. Bitte Tabfreigabe und Browserunterstützung prüfen.",
        false,
      );
    }
  }

  if (recordStoryBtn) {
    recordStoryBtn.addEventListener("click", recordStoryVideo);
  }

  function resizeCanvas() {
    viewportW = Math.max(1, window.innerWidth);
    viewportH = Math.max(1, window.innerHeight);
    W = viewportW;
    VH = viewportH;
    panelOffset = getPanelOffset();
    updateSceneCssVars();
    H = Math.max(1, VH - panelOffset);
    DPR = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(W * DPR);
    canvas.height = Math.round(VH * DPR);
    canvas.style.width = W + "px";
    canvas.style.height = VH + "px";
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  }

  function fitFontSize(text, weight, family, maxWidth, initialSize) {
    var size = initialSize;
    for (var i = 0; i < 80 && size > 10; i++) {
      measureCtx.font = weight + " " + size.toFixed(2) + "px " + family;
      if (measureCtx.measureText(text).width <= maxWidth) break;
      size *= 0.96;
    }
    return size;
  }

  function getTextLayout() {
    var lines = currentLines.length ? currentLines : DEFAULT_LINES.slice();
    var titleText = lines[0];
    var bodyLines = lines.slice(1);
    var layoutH = VH > 0 ? VH : H;
    var horizontalPadding = W < 560 ? W * 0.035 : Math.max(16, W * 0.065);
    var maxWidth = Math.max(80, W - horizontalPadding * 2);
    var titleInitial = Math.min(W * 0.135, layoutH * 0.145, 182);
    var titleSize = fitFontSize(
      titleText,
      "800",
      TITLE_FONT,
      maxWidth,
      titleInitial,
    );

    var subSize = 0;
    if (bodyLines.length) {
      var subInitial = Math.min(
        Math.max(titleSize * 0.5, 17),
        58,
        layoutH * 0.065,
      );
      subSize = subInitial;
      for (var i = 0; i < bodyLines.length; i++) {
        subSize = Math.min(
          subSize,
          fitFontSize(bodyLines[i], "600", BODY_FONT, maxWidth, subInitial),
        );
      }
      subSize = Math.max(10, subSize);
    }

    var topLimit = layoutH * 0.075;
    var bottomLimit = Math.max(topLimit + 110, layoutH * 0.8);
    var availableHeight = bottomLimit - topLimit;

    var titleToBody = 0;
    var bodyGap = 0;
    var totalHeight = 0;
    for (var pass = 0; pass < 3; pass++) {
      titleToBody = bodyLines.length
        ? Math.max(
            titleSize * 1.15,
            subSize * 2.6,
            Math.min(layoutH * 0.145, titleSize * 3.2),
          )
        : 0;
      bodyGap = bodyLines.length > 1 ? Math.max(subSize * 1.62, 22) : 0;
      totalHeight = bodyLines.length
        ? titleSize * 0.55 +
          titleToBody +
          (bodyLines.length - 1) * bodyGap +
          subSize * 0.55
        : titleSize * 1.1;
      if (totalHeight <= availableHeight * 0.95) break;
      var factor = ((availableHeight * 0.95) / totalHeight) * 0.98;
      titleSize *= factor;
      if (subSize) subSize *= factor;
    }

    var centerY = (topLimit + bottomLimit) / 2;
    var startTop = centerY - totalHeight / 2;
    var titleY = startTop + titleSize * 0.55;
    var layoutLines = [
      {
        text: titleText,
        font: "800 " + titleSize.toFixed(2) + "px " + TITLE_FONT,
        y: titleY,
        size: titleSize,
        palette: TITLE_PALETTE,
      },
    ];

    for (var b = 0; b < bodyLines.length; b++) {
      layoutLines.push({
        text: bodyLines[b],
        font: "600 " + subSize.toFixed(2) + "px " + BODY_FONT,
        y: titleY + titleToBody + b * bodyGap,
        size: subSize,
        palette: BODY_PALETTE,
      });
    }

    return {
      titleSize: titleSize,
      subSize: subSize,
      lines: layoutLines,
    };
  }

  function makeStars() {
    var baseCount = clamp((W * H) / 8500 + 55, 70, 230);
    var count = Math.round(baseCount * clamp(settings.stars / 100, 0, 2));
    var paletteCount = STAR_TINTS.length;
    var out = [];
    for (var i = 0; i < count; i++) {
      out.push({
        x: Math.random() * W,
        y: Math.random() * H * 0.84,
        r: 0.35 + Math.random() * 1.15,
        alpha: 0.35 + Math.random() * 0.55,
        phase: Math.random() * TAU,
        speed: 0.5 + Math.random() * 1.8,
        color: STAR_TINTS[Math.floor(Math.random() * paletteCount)],
      });
    }
    return out;
  }

  function buildTextRockets() {
    var layout = getTextLayout();
    var layoutH = VH > 0 ? VH : H;
    var visibleScale = layoutH > 0 ? H / layoutH : 1;
    var off = document.createElement("canvas");
    off.width = Math.max(1, Math.round(W));
    off.height = Math.max(1, Math.round(layoutH));
    var octx = off.getContext("2d", { willReadFrequently: true });

    octx.clearRect(0, 0, off.width, off.height);
    octx.textAlign = "center";
    octx.textBaseline = "middle";
    octx.fillStyle = "#ffffff";
    layout.lines.forEach(function (line) {
      octx.font = line.font;
      octx.fillText(line.text, W / 2, line.y);
    });

    var pixels = octx.getImageData(0, 0, off.width, off.height).data;
    var minSize = layout.subSize || layout.titleSize;
    var baseSpacing = Math.max(
      2,
      Math.min(W < 560 ? 2 : 5, Math.round(minSize * 0.105)),
    );
    var densityScale = clamp(settings.density / 100, 0.5, 1.5);
    var spacing = Math.max(1.6, baseSpacing / Math.sqrt(densityScale));
    var points = [];

    for (var y = spacing * 0.5; y < layoutH; y += spacing) {
      var iy = Math.min(off.height - 1, Math.floor(y));
      for (var x = spacing * 0.5; x < off.width; x += spacing) {
        var ix = Math.min(off.width - 1, Math.floor(x));
        var alpha = pixels[(iy * off.width + ix) * 4 + 3];
        if (alpha <= 128) continue;

        var lineIndex = 0;
        for (var li = 1; li < layout.lines.length; li++) {
          if (
            Math.abs(y - layout.lines[li].y) <
            Math.abs(y - layout.lines[lineIndex].y)
          ) {
            lineIndex = li;
          }
        }

        var line = layout.lines[lineIndex];
        var palette = line.palette;
        var paletteIndex = Math.floor(
          clamp(x / W + (Math.random() - 0.5) * 0.14, 0, 0.999) *
            palette.length,
        );
        var px = x + (Math.random() - 0.5) * spacing * 0.32;
        var py = y + (Math.random() - 0.5) * spacing * 0.32;

        points.push({
          x: W * 0.5 + (px - W * 0.5) * visibleScale,
          y: py * visibleScale,
          color: palette[paletteIndex],
        });
      }
    }

    expectedTextCount = points.length;
    if (!points.length) return;

    var groupCount = W < 560 ? 5 : 7;
    var sorted = points.slice().sort(function (a, b) {
      return a.x - b.x;
    });
    var radius =
      (W < 560 ? 1.4 : clamp(baseSpacing * 0.4, 1.8, 2.6)) *
      clamp(settings.size / 100, 0.5, 1.6) *
      visibleScale;
    var textStart = 3.15;

    for (var g = 0; g < groupCount; g++) {
      var start = Math.floor((sorted.length * g) / groupCount);
      var end = Math.floor((sorted.length * (g + 1)) / groupCount);
      var chunk = sorted.slice(start, end);
      if (!chunk.length) continue;

      var sumX = 0;
      var minY = H;
      for (var c = 0; c < chunk.length; c++) {
        sumX += chunk[c].x;
        if (chunk[c].y < minY) minY = chunk[c].y;
      }
      var centerX = sumX / chunk.length;
      var startX = clamp(centerX, 28, W - 28);
      var apexY = clamp(minY - Math.max(55, H * 0.085), H * 0.1, H * 0.55);

      rockets.push({
        ambient: false,
        group: chunk,
        particleRadius: radius,
        launchAt: textStart + g * 0.11,
        x0: startX,
        apexX: startX,
        y0: H + 16,
        apexY: apexY,
        x: startX,
        y: H + 16,
        duration: 0.82 + Math.random() * 0.12,
        color: SPARK_PALETTE[0],
        trail: [],
        exploded: false,
      });
    }
  }

  function createAmbientRocket(launchAt, xNorm, apexNorm) {
    var startX =
      W * (xNorm !== undefined ? xNorm : 0.14 + Math.random() * 0.72);
    var drift = (Math.random() - 0.5) * W * 0.1;
    var apexX = clamp(startX + drift, 24, W - 24);
    var apexY =
      H * (apexNorm !== undefined ? apexNorm : 0.14 + Math.random() * 0.3);

    return {
      ambient: true,
      group: null,
      launchAt: launchAt,
      x0: clamp(startX, 24, W - 24),
      apexX: apexX,
      y0: H + 16,
      apexY: apexY,
      x: startX,
      y: H + 16,
      duration: 0.72 + Math.random() * 0.35,
      color: SPARK_PALETTE[Math.floor(Math.random() * SPARK_PALETTE.length)],
      trail: [],
      exploded: false,
    };
  }

  function maybeLaunchLoopRocket() {
    if (!settings.loop || settings.intensity <= 0 || !textComplete) return;
    if (elapsed < nextAmbientAt) return;
    rockets.push(createAmbientRocket(elapsed));
    var interval = settings.loopInterval * (0.75 + Math.random() * 0.6);
    nextAmbientAt = elapsed + Math.max(0.35, interval);
  }

  function spawnBurst(x, y, color, count, power, lifeBase) {
    var shape = settings.shape;
    for (var i = 0; i < count; i++) {
      var angle = Math.random() * TAU;
      var speed = power * (0.22 + Math.pow(Math.random(), 0.55) * 0.86);
      var lifeMult = 1;
      var gravityScale = 1;
      var sizeMult = 1;

      if (shape === "ring") {
        angle = (i / count) * TAU + (Math.random() - 0.5) * 0.14;
        speed = power * (0.72 + Math.random() * 0.06);
        lifeMult = 0.95;
      } else if (shape === "willow") {
        speed = power * (0.38 + Math.pow(Math.random(), 0.8) * 0.42);
        lifeMult = 1.55;
        gravityScale = 1.65;
        sizeMult = 0.86;
      } else if (shape === "palm") {
        angle = -Math.PI / 2 + (Math.random() - 0.5) * Math.PI * 1.05;
        speed = power * (0.55 + Math.pow(Math.random(), 0.6) * 0.65);
        lifeMult = 1.3;
        gravityScale = 1.35;
      }

      var sparkColor =
        Math.random() < 0.18
          ? SPARK_PALETTE[Math.floor(Math.random() * SPARK_PALETTE.length)]
          : color;
      sparks.push({
        x: x,
        y: y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        gravity: 118 * gravityScale,
        color: sparkColor,
        life: 0,
        maxLife: lifeBase * lifeMult * (0.65 + Math.random() * 0.6),
        size: (1.1 + Math.random() * 1.5) * sizeMult,
        flicker: Math.random() * TAU,
      });
    }
  }

  function explodeAmbient(rocket) {
    var intensityFactor = clamp(settings.intensity / 100, 0.35, 1.6);
    var count = Math.round(clamp(W / 9, 70, 170) * intensityFactor);
    var power =
      clamp(Math.min(W, H) * 0.34, 175, 360) * (0.7 + 0.3 * intensityFactor);
    spawnBurst(
      rocket.x,
      rocket.y,
      rocket.color,
      count,
      power,
      1.35 + Math.random() * 0.6,
    );
    spawnBurst(
      rocket.x,
      rocket.y,
      SPARK_PALETTE[0],
      Math.round(count * 0.3),
      power * 0.45,
      1.0 + Math.random() * 0.35,
    );
  }

  function explodeText(rocket) {
    var points = rocket.group;
    var motion = settings.textMotion;
    for (var i = 0; i < points.length; i++) {
      var target = points[i];
      var angle = Math.random() * TAU;
      var speed = 32 + Math.random() * 165;
      var startX = rocket.x + (Math.random() - 0.5) * 5;
      var startY = rocket.y + (Math.random() - 0.5) * 5;
      var vx = Math.cos(angle) * speed;
      var vy = Math.sin(angle) * speed;
      var formStart = elapsed + 0.08 + Math.random() * 0.34;

      if (motion === "drop") {
        startX = target.x + (Math.random() - 0.5) * Math.min(W * 0.3, 180);
        startY = -20 - Math.random() * H * 0.42;
        vx = (Math.random() - 0.5) * 36;
        vy = 90 + Math.random() * 130;
        formStart = elapsed + 0.04 + Math.random() * 0.3;
      } else if (motion === "rise") {
        startX = target.x + (Math.random() - 0.5) * Math.min(W * 0.3, 180);
        startY = H + 20 + Math.random() * H * 0.32;
        vx = (Math.random() - 0.5) * 36;
        vy = -(80 + Math.random() * 120);
        formStart = elapsed + 0.04 + Math.random() * 0.3;
      } else if (motion === "sides") {
        var fromLeft = target.x < W * 0.5;
        startX = fromLeft
          ? -24 - Math.random() * W * 0.28
          : W + 24 + Math.random() * W * 0.28;
        startY = target.y + (Math.random() - 0.5) * Math.min(H * 0.45, 280);
        vx = (fromLeft ? 1 : -1) * (90 + Math.random() * 130);
        vy = (Math.random() - 0.5) * 46;
        formStart = elapsed + 0.04 + Math.random() * 0.3;
      }

      letterParticles.push({
        x: startX,
        y: startY,
        prevX: startX,
        prevY: startY,
        vx: vx,
        vy: vy,
        tx: target.x,
        ty: target.y,
        color: target.color,
        formStart: formStart,
        formDuration: 1.0 + Math.random() * 0.5,
        forming: false,
        formed: false,
        formT: 0,
        sx: 0,
        sy: 0,
        curve: (Math.random() - 0.5) * Math.min(84, W * 0.06),
        radius: rocket.particleRadius,
        twinkle: Math.random() * TAU,
      });
    }
    spawnBurst(rocket.x, rocket.y, SPARK_PALETTE[0], 24, 150, 0.85);
  }

  function resetScene() {
    resizeCanvas();
    stars = makeStars();
    rockets = [];
    sparks = [];
    letterParticles = [];
    elapsed = 0;
    lastFrame = 0;
    textComplete = false;
    expectedTextCount = 0;

    var ambientTimes = [0.12, 0.58, 1.05, 1.52, 1.98, 2.45];
    if (settings.intensity > 0) {
      var ambientCount = Math.max(
        1,
        Math.round(
          ambientTimes.length * clamp(settings.intensity / 100, 0.2, 1.6),
        ),
      );
      for (var a = 0; a < ambientCount; a++) {
        var timeRatio = ambientCount === 1 ? 0 : a / (ambientCount - 1);
        var launchTime =
          0.12 + timeRatio * (ambientTimes[ambientTimes.length - 1] - 0.12);
        rockets.push(
          createAmbientRocket(launchTime + (Math.random() - 0.5) * 0.05),
        );
      }
    }
    nextAmbientAt = settings.loop && settings.intensity > 0 ? 2.85 : 0;

    buildTextRockets();
    root.classList.add("nye-js");
  }

  function updateRockets() {
    var trailScale = clamp(settings.trail / 100, 0, 2.5);
    var maxTrail = Math.round(18 * trailScale);
    for (var i = rockets.length - 1; i >= 0; i--) {
      var rocket = rockets[i];
      if (elapsed < rocket.launchAt) continue;

      var progress = Math.min(1, (elapsed - rocket.launchAt) / rocket.duration);
      var eased = 1 - Math.pow(1 - progress, 2);
      rocket.x = rocket.x0 + (rocket.apexX - rocket.x0) * progress;
      rocket.y = rocket.y0 + (rocket.apexY - rocket.y0) * eased;

      if (maxTrail <= 0) {
        rocket.trail.length = 0;
      } else {
        rocket.trail.push({ x: rocket.x, y: rocket.y });
        while (rocket.trail.length > maxTrail) rocket.trail.shift();
      }

      if (progress >= 1) {
        rocket.exploded = true;
        if (rocket.ambient) explodeAmbient(rocket);
        else explodeText(rocket);
        rockets.splice(i, 1);
      }
    }
  }

  function updateSparks(dt) {
    var drag = Math.pow(0.964, dt * 60);
    for (var i = sparks.length - 1; i >= 0; i--) {
      var s = sparks[i];
      s.life += dt;
      if (s.life >= s.maxLife) {
        sparks.splice(i, 1);
        continue;
      }
      s.vx *= drag;
      s.vy = s.vy * drag + s.gravity * dt;
      s.x += s.vx * dt;
      s.y += s.vy * dt;
    }
  }

  function updateLetterParticles(dt) {
    var drag = Math.pow(0.93, dt * 60);
    for (var i = 0; i < letterParticles.length; i++) {
      var p = letterParticles[i];
      p.prevX = p.x;
      p.prevY = p.y;

      if (elapsed < p.formStart) {
        p.vx *= drag;
        p.vy *= drag;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        continue;
      }

      if (!p.forming) {
        p.forming = true;
        p.sx = p.x;
        p.sy = p.y;
        p.formT = 0;
      }

      p.formT += dt / p.formDuration;
      var t = Math.min(1, p.formT);
      var ease = 1 - Math.pow(1 - t, 3);
      var arc = Math.sin(Math.PI * ease);
      p.x = p.sx + (p.tx - p.sx) * ease + p.curve * arc;
      p.y = p.sy + (p.ty - p.sy) * ease - Math.abs(p.curve) * 0.32 * arc;

      if (t >= 1) {
        p.formed = true;
        p.x = p.tx;
        p.y = p.ty;
      }
    }
  }

  function checkTextComplete() {
    if (textComplete || expectedTextCount === 0) return;
    if (letterParticles.length < expectedTextCount) return;
    for (var i = 0; i < letterParticles.length; i++) {
      if (!letterParticles[i].formed) return;
    }
    textComplete = true;
  }

  function drawStars() {
    ctx.globalCompositeOperation = "source-over";
    ctx.globalAlpha = 1;
    for (var i = 0; i < stars.length; i++) {
      var star = stars[i];
      var twinkle = 0.55 + 0.45 * Math.sin(elapsed * star.speed + star.phase);
      ctx.globalAlpha = star.alpha * twinkle;
      ctx.fillStyle = star.color.css;
      ctx.beginPath();
      ctx.arc(star.x, star.y, star.r, 0, TAU);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  function drawRockets() {
    for (var i = 0; i < rockets.length; i++) {
      var rocket = rockets[i];
      if (elapsed < rocket.launchAt) continue;

      var trail = rocket.trail;
      for (var j = 1; j < trail.length; j++) {
        var a = j / trail.length;
        ctx.globalAlpha = a * (rocket.ambient ? 0.48 : 0.7);
        ctx.strokeStyle = rocket.ambient
          ? rocket.color.css
          : SPARK_PALETTE[0].css;
        ctx.lineWidth = a * (rocket.ambient ? 2.1 : 2.6);
        ctx.beginPath();
        ctx.moveTo(trail[j - 1].x, trail[j - 1].y);
        ctx.lineTo(trail[j].x, trail[j].y);
        ctx.stroke();
      }

      var headColor = rocket.ambient ? rocket.color.css : SPARK_PALETTE[0].css;
      ctx.fillStyle = headColor;
      ctx.globalAlpha = 0.22;
      ctx.beginPath();
      ctx.arc(rocket.x, rocket.y, 7, 0, TAU);
      ctx.fill();
      ctx.globalAlpha = 1;
      ctx.beginPath();
      ctx.arc(rocket.x, rocket.y, 2.2, 0, TAU);
      ctx.fill();
    }
  }

  function drawSparks() {
    var streak = 0.036 * clamp(settings.trail / 100, 0, 2.5);
    for (var i = 0; i < sparks.length; i++) {
      var s = sparks[i];
      var lifeLeft = Math.max(0, 1 - s.life / s.maxLife);
      var flicker = 0.76 + 0.24 * Math.sin(s.life * 34 + s.flicker);
      var alpha = Math.pow(lifeLeft, 0.8) * flicker;

      if (streak > 0.0005) {
        ctx.strokeStyle = s.color.css;
        ctx.globalAlpha = alpha * 0.72;
        ctx.lineWidth = s.size * (0.45 + 0.55 * lifeLeft);
        ctx.beginPath();
        ctx.moveTo(s.x - s.vx * streak, s.y - s.vy * streak);
        ctx.lineTo(s.x, s.y);
        ctx.stroke();
      }

      ctx.fillStyle = s.color.css;
      ctx.globalAlpha = alpha;
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.size * (0.55 + 0.45 * lifeLeft), 0, TAU);
      ctx.fill();
    }
  }

  function drawLetterParticles() {
    var glowScale = clamp(settings.glow / 100, 0, 2.2);
    for (var i = 0; i < letterParticles.length; i++) {
      var p = letterParticles[i];
      if (p.formed) {
        var twinkle = 0.87 + 0.13 * Math.sin(elapsed * 3.3 + p.twinkle);
        ctx.fillStyle = p.color.css;
        if (glowScale > 0) {
          ctx.globalAlpha = Math.min(0.42, 0.13 * glowScale) * twinkle;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.radius * (1.15 + 1.2 * glowScale), 0, TAU);
          ctx.fill();
        }
        ctx.globalAlpha = 0.96 * twinkle;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.radius, 0, TAU);
        ctx.fill();
      } else {
        if (p.forming) {
          ctx.strokeStyle = p.color.css;
          ctx.globalAlpha = 0.3;
          ctx.lineWidth = Math.max(1, p.radius * 0.85);
          ctx.beginPath();
          ctx.moveTo(p.prevX, p.prevY);
          ctx.lineTo(p.x, p.y);
          ctx.stroke();
        }
        ctx.fillStyle = p.color.css;
        if (glowScale > 0) {
          ctx.globalAlpha = Math.min(0.42, 0.18 * glowScale);
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.radius * (1 + 1.05 * glowScale), 0, TAU);
          ctx.fill();
        }
        ctx.globalAlpha = 0.95;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.radius * 1.05, 0, TAU);
        ctx.fill();
      }
    }
  }

  function draw() {
    ctx.clearRect(0, 0, W, VH);
    drawStars();
    ctx.globalCompositeOperation = "lighter";
    drawRockets();
    drawSparks();
    drawLetterParticles();
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = "source-over";
  }

  function frame(now) {
    rafId = requestAnimationFrame(frame);
    syncPanelLayout(false);
    if (!lastFrame) lastFrame = now;
    var dt = (now - lastFrame) / 1000;
    lastFrame = now;
    if (dt > 0.05) dt = 0.05;
    if (dt < 0) dt = 0;
    dt *= clamp(settings.speed, 0.5, 2);
    elapsed += dt;

    maybeLaunchLoopRocket();
    updateRockets();
    updateSparks(dt);
    updateLetterParticles(dt);
    checkTextComplete();
    draw();
  }

  function launchPointerRocket(clientX, clientY) {
    var x = clamp(clientX, 28, W - 28);
    var y = clamp(clientY, H * 0.08, H * 0.62);
    var startX = clamp(x + (Math.random() - 0.5) * W * 0.08, 28, W - 28);

    rockets.push({
      ambient: true,
      group: null,
      launchAt: elapsed,
      x0: startX,
      apexX: x,
      y0: H + 16,
      apexY: y,
      x: startX,
      y: H + 16,
      duration: 0.62 + Math.random() * 0.28,
      color: SPARK_PALETTE[Math.floor(Math.random() * SPARK_PALETTE.length)],
      trail: [],
      exploded: false,
    });
  }

  window.addEventListener(
    "pointerdown",
    function (event) {
      if (!settings.click) return;
      if (
        event.target &&
        event.target.closest &&
        event.target.closest(".nye-ui")
      ) {
        return;
      }
      if (event.pointerType === "mouse" && event.button !== 0) return;
      launchPointerRocket(event.clientX, event.clientY);
    },
    { passive: true },
  );

  window.addEventListener("resize", function () {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(function () {
      var nextW = window.innerWidth;
      var nextH = window.innerHeight;
      if (Math.abs(nextW - viewportW) < 50 && Math.abs(nextH - viewportH) < 90)
        return;
      resetScene();
    }, 260);
  });

  function waitForFonts() {
    if (!document.fonts || !document.fonts.load) return Promise.resolve();
    var fontsLoaded = Promise.all([
      document.fonts.load('800 64px "Playfair Display"'),
      document.fonts.load('600 24px "Montserrat"'),
    ]).then(function () {
      return document.fonts.ready;
    });
    var timeout = new Promise(function (resolve) {
      setTimeout(resolve, 1700);
    });
    return Promise.race([fontsLoaded, timeout]);
  }

  function restartScene(delay) {
    clearTimeout(settingsRestartTimer);
    settingsRestartTimer = setTimeout(function () {
      if (!sceneReady) return;
      start();
    }, delay || 0);
  }

  function start() {
    readSettings();
    sceneReady = true;
    if (rafId) cancelAnimationFrame(rafId);
    rafId = 0;
    resetScene();
    rafId = requestAnimationFrame(frame);
  }

  if (input) {
    if (!input.value.trim()) input.value = DEFAULT_LINES.join("\n");
    currentLines = parseMessage(input.value);
    renderStaticMessage(currentLines);
  }

  bindControls(function () {
    currentLines = readInputLines();
    renderStaticMessage(currentLines);
    start();
  });

  bindSettings();
  bindShare();

  window.addEventListener("hashchange", function () {
    if (!applySharedStateFromHash()) return;
    currentLines = readInputLines();
    renderStaticMessage(currentLines);
    start();
    updateShareLinkIfCreated();
  });

  waitForFonts()
    .catch(function () {})
    .then(start);
})();
