/*
 * Animated ECMWF weather background for the homepage hero.
 *
 * Inspired by the Japan-focused hero on eilath.dk, adapted here for a
 * Europe-focused domain and the academicpages light/dark themes.
 *
 * Expects window.TOPO_WX from assets/weather/hero-wind-data.js and a
 * .wx-hero container holding a <canvas class="wx-canvas"> and an optional
 * <p class="wx-note"> element for the forecast timestamp.
 */
(function () {
  "use strict";

  var canvas = document.querySelector(".wx-hero canvas.wx-canvas");
  var data = window.TOPO_WX;
  if (!canvas || !canvas.getContext || !data) {
    return;
  }

  var ctx = canvas.getContext("2d");
  var motionQuery = window.matchMedia
    ? window.matchMedia("(prefers-reduced-motion: reduce)")
    : null;
  var reducedMotion = !!(motionQuery && motionQuery.matches);

  var nx = data.nx;
  var ny = data.ny;
  var stepCount = data.steps.length;
  var cells = nx * ny;
  var box = data.box || [
    data.lon0,
    data.lon0 + (nx - 1) * data.step,
    data.lat0,
    data.lat0 + (ny - 1) * data.step
  ];

  // Forecast steps stored as flat typed arrays: [step][lat][lon].
  var uSteps = new Float32Array(stepCount * cells);
  var vSteps = new Float32Array(stepCount * cells);
  var pSteps = new Float32Array(stepCount * cells);
  var uNow = new Float32Array(cells);
  var vNow = new Float32Array(cells);
  var pNow = new Float32Array(cells);

  // Projection: simple equirectangular view centred on Europe.
  var VIEW_LAT_SPAN = 29; // degrees visible when height-driven
  var VIEW_LON_SPAN = 103; // degrees visible when width-driven
  var VIEW_LAT_CENTER = 51.0;
  var lonCenter = (box[0] + box[1]) / 2;
  var latCenter = VIEW_LAT_CENTER;
  var cosLat = Math.cos(latCenter * Math.PI / 180);

  var d = 0;
  var w = 0;
  var dpr = 1;
  var pxPerLat = 1;
  var pxPerLon = 1;

  function updateProjection() {
    pxPerLat = Math.max(w / VIEW_LAT_SPAN, d / (VIEW_LON_SPAN * cosLat));
    pxPerLon = pxPerLat * cosLat;
  }

  function projectX(lon) {
    return d / 2 + (lon - lonCenter) * pxPerLon;
  }

  function projectY(lat) {
    return w / 2 - (lat - latCenter) * pxPerLat;
  }

  function gridX(x) {
    return ((lonCenter + (x - d / 2) / pxPerLon) - data.lon0) / data.step;
  }

  function gridY(y) {
    return ((latCenter - (y - w / 2) / pxPerLat) - data.lat0) / data.step;
  }

  var PALETTE_LIGHT = {
    key: "light",
    coastLine: "rgba(44,60,112,0.42)",
    contourMinor: "rgba(44,60,112,0.26)",
    contourMajor: "rgba(44,60,112,0.50)",
    particles: [
      "rgba(138,158,218,0.50)",
      "rgba(92,114,186,0.62)",
      "rgba(44,60,112,0.80)"
    ]
  };
  var PALETTE_DARK = {
    key: "dark",
    coastLine: "rgba(215,225,250,0.38)",
    contourMinor: "rgba(215,225,250,0.22)",
    contourMajor: "rgba(215,225,250,0.44)",
    particles: [
      "rgba(175,193,236,0.55)",
      "rgba(208,222,252,0.70)",
      "rgba(242,247,255,0.88)"
    ]
  };

  function currentPalette() {
    return document.documentElement.getAttribute("data-theme") === "dark"
      ? PALETTE_DARK
      : PALETTE_LIGHT;
  }

  var palette = currentPalette();

  // Offscreen layers: static coastlines, fading wind trails, pressure contours.
  var coastCanvas = document.createElement("canvas");
  var trailCanvas = document.createElement("canvas");
  var contourCanvas = document.createElement("canvas");
  var trailCtx = trailCanvas.getContext("2d");
  var contourCtx = contourCanvas.getContext("2d");

  var coastStrokePath = null;
  var coastDrawn = false;
  var dataReady = false;

  var blendT = 0;
  var lowPressure = Infinity;
  var frameCount = 0;
  var resizeToken = 0;
  var particles = [];
  var pointer = { x: -1e4, y: -1e4, on: false };
  var lastNote = "";
  var noteEl = document.querySelector(".wx-hero .wx-note");
  var animating = false;
  var rafId = 0;
  var visible = true;

  // Coastlines are traced into offscreen paths for the current size.
  function buildCoastPaths() {
    var raw = atob(data.coast || "");
    var line = [];
    var stroke = new Path2D();
    var count = raw.length / 4;
    var i;

    function flush() {
      if (line.length < 2) {
        line.length = 0;
        return;
      }
      for (var j = 0; j < line.length; j++) {
        var point = line[j];
        var px = projectX(point[0]);
        var py = projectY(point[1]);
        if (j === 0) {
          stroke.moveTo(px, py);
        } else {
          stroke.lineTo(px, py);
        }
      }
      line.length = 0;
    }

    for (i = 0; i < count; i++) {
      var x = raw.charCodeAt(4 * i) | (raw.charCodeAt(4 * i + 1) << 8);
      var y = raw.charCodeAt(4 * i + 2) | (raw.charCodeAt(4 * i + 3) << 8);
      if (x === 32767 && y === 32767) {
        flush();
        continue;
      }
      line.push([
        (x > 32767 ? x - 65536 : x) / 100,
        (y > 32767 ? y - 65536 : y) / 100
      ]);
    }
    flush();
    coastStrokePath = stroke;
  }

  function drawCoastlines() {
    var cctx = coastCanvas.getContext("2d");
    cctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    cctx.clearRect(0, 0, d, w);

    if (!coastStrokePath) {
      buildCoastPaths();
    }

    cctx.strokeStyle = palette.coastLine;
    cctx.lineWidth = 0.8;
    cctx.lineJoin = "round";
    cctx.lineCap = "round";
    cctx.stroke(coastStrokePath);
    coastDrawn = true;
  }

  function decodeImage(image, done) {
    var off = document.createElement("canvas");
    off.width = image.width;
    off.height = image.height;
    var octx = off.getContext("2d", { willReadFrequently: true });
    octx.drawImage(image, 0, 0);
    var pixels = octx.getImageData(0, 0, off.width, off.height).data;
    var imageWidth = off.width;

    var windMin = data.wind[0];
    var windScale = (data.wind[1] - data.wind[0]) / 255;
    var mslMin = data.msl[0];
    var mslScale = (data.msl[1] - data.msl[0]) / 65535;

    var stepIndex = 0;
    function loadChunk() {
      var t0 = performance.now();
      while (stepIndex < stepCount && performance.now() - t0 < 30) {
        for (var row = 0; row < ny; row++) {
          for (var col = 0; col < nx; col++) {
            var p = ((stepIndex * ny + row) * imageWidth + col) * 4;
            var p2 = p + nx * 4;
            var dest = stepIndex * cells + row * nx + col;
            uSteps[dest] = windMin + pixels[p] * windScale;
            vSteps[dest] = windMin + pixels[p + 1] * windScale;
            pSteps[dest] = mslMin + (pixels[p2] * 256 + pixels[p2 + 1]) * mslScale;
          }
        }
        stepIndex++;
      }
      if (stepIndex < stepCount) {
        setTimeout(loadChunk, 0);
      } else {
        done();
      }
    }
    loadChunk();
  }

  function blendSteps(t) {
    var r = t * (stepCount - 1);
    var i = Math.min(stepCount - 2, Math.floor(r));
    var frac = r - i;
    var inv = 1 - frac;
    var a = i * cells;
    var b = a + cells;
    for (var q = 0; q < cells; q++) {
      uNow[q] = uSteps[a + q] * inv + uSteps[b + q] * frac;
      vNow[q] = vSteps[a + q] * inv + vSteps[b + q] * frac;
      pNow[q] = pSteps[a + q] * inv + pSteps[b + q] * frac;
    }
  }

  function clampIndex(value, max) {
    return value < 0 ? 0 : value > max ? max : value;
  }

  function catmullRom(p0, p1, p2, p3, t) {
    return p1 + 0.5 * t * (p2 - p0 + t * (2 * p0 - 5 * p1 + 4 * p2 - p3 +
      t * (3 * (p1 - p2) + p3 - p0)));
  }

  var SUB = 3;
  var fieldB = null;
  var fieldG = null;

  function drawContours() {
    var gx0 = Math.max(0, Math.floor(gridX(0)) - 1);
    var gx1 = Math.min(nx - 1, Math.ceil(gridX(d)) + 1);
    var gy0 = Math.max(0, Math.floor(gridY(w)) - 1);
    var gy1 = Math.min(ny - 1, Math.ceil(gridY(0)) + 1);
    if (gx1 <= gx0 || gy1 <= gy0) {
      return;
    }

    var cols = gx1 - gx0 + 1;
    var rows = gy1 - gy0 + 1;
    var subCols = (cols - 1) * SUB + 1;
    var subRows = (rows - 1) * SUB + 1;

    if (!fieldG || fieldG.length < subCols * subRows) {
      fieldG = new Float32Array(subCols * subRows);
    }
    if (!fieldB || fieldB.length < subCols * rows) {
      fieldB = new Float32Array(subCols * rows);
    }

    var v;
    var n;
    var s;
    var frac;
    var h;

    // Interpolate along longitude for every grid row.
    for (v = 0; v < rows; v++) {
      var rowOffset = (gy0 + v) * nx;
      for (n = 0; n < subCols; n++) {
        s = Math.floor(n / SUB);
        frac = n / SUB - s;
        h = gx0 + s;
        if (frac === 0) {
          fieldB[v * subCols + n] = pNow[rowOffset + h];
        } else {
          fieldB[v * subCols + n] = catmullRom(
            pNow[rowOffset + clampIndex(h - 1, nx - 1)],
            pNow[rowOffset + h],
            pNow[rowOffset + clampIndex(h + 1, nx - 1)],
            pNow[rowOffset + clampIndex(h + 2, nx - 1)],
            frac
          );
        }
      }
    }

    // Interpolate along latitude.
    for (v = 0; v < subRows; v++) {
      s = Math.floor(v / SUB);
      frac = v / SUB - s;
      var b0 = clampIndex(s - 1, rows - 1) * subCols;
      var b1 = s * subCols;
      var b2 = clampIndex(s + 1, rows - 1) * subCols;
      var b3 = clampIndex(s + 2, rows - 1) * subCols;
      for (n = 0; n < subCols; n++) {
        fieldG[v * subCols + n] = frac === 0
          ? fieldB[b1 + n]
          : catmullRom(fieldB[b0 + n], fieldB[b1 + n], fieldB[b2 + n], fieldB[b3 + n], frac);
      }
    }

    var minor = new Path2D();
    var major = new Path2D();
    var dx = data.step / SUB * pxPerLon;
    var dy = data.step / SUB * pxPerLat;
    var x0 = projectX(data.lon0 + gx0 * data.step);
    var y0 = projectY(data.lat0 + gy0 * data.step);

    var minP = Infinity;
    var ys = [0, 0, 0, 0, 0, 0, 0, 0];

    for (v = 0; v < subRows - 1; v++) {
      for (n = 0; n < subCols - 1; n++) {
        var idx = v * subCols + n;
        var p00 = fieldG[idx];
        var p10 = fieldG[idx + 1];
        var p01 = fieldG[idx + subCols];
        var p11 = fieldG[idx + subCols + 1];
        if (p00 < minP) {
          minP = p00;
        }

        var lo = Math.min(p00, p10, p01, p11);
        var hi = Math.max(p00, p10, p01, p11);
        for (var level = Math.ceil(lo / 2) * 2; level <= hi; level += 2) {
          var o = 0;
          if ((p00 < level) !== (p10 < level)) {
            ys[o++] = n + (level - p00) / (p10 - p00);
            ys[o++] = v;
          }
          if ((p10 < level) !== (p11 < level)) {
            ys[o++] = n + 1;
            ys[o++] = v + (level - p10) / (p11 - p10);
          }
          if ((p01 < level) !== (p11 < level)) {
            ys[o++] = n + (level - p01) / (p11 - p01);
            ys[o++] = v + 1;
          }
          if ((p00 < level) !== (p01 < level)) {
            ys[o++] = n;
            ys[o++] = v + (level - p00) / (p01 - p00);
          }
          var target = level % 10 === 0 ? major : minor;
          for (var q = 0; q + 3 < o; q += 4) {
            target.moveTo(x0 + ys[q] * dx, y0 - ys[q + 1] * dy);
            target.lineTo(x0 + ys[q + 2] * dx, y0 - ys[q + 3] * dy);
          }
        }
      }
    }

    contourCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
    contourCtx.clearRect(0, 0, d, w);
    contourCtx.lineCap = "round";
    contourCtx.strokeStyle = palette.contourMinor;
    contourCtx.lineWidth = 0.7;
    contourCtx.stroke(minor);
    contourCtx.strokeStyle = palette.contourMajor;
    contourCtx.lineWidth = 1;
    contourCtx.stroke(major);
    lowPressure = minP;
  }

  function seedParticle(particle) {
    particle.x = Math.random() * d;
    particle.y = Math.random() * w;
    particle.life = 70 + Math.random() * 170;
    particle.fresh = true;
    return particle;
  }

  function drawParticles() {
    trailCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
    trailCtx.globalCompositeOperation = "destination-out";
    trailCtx.fillStyle = "rgba(0,0,0,0.038)";
    trailCtx.fillRect(0, 0, d, w);
    trailCtx.globalCompositeOperation = "source-over";

    var paths = [new Path2D(), new Path2D(), new Path2D()];
    var speedScale = 0.36 * pxPerLat / 34;
    var maxX = nx - 1.001;
    var maxY = ny - 1.001;

    for (var i = 0; i < particles.length; i++) {
      var p = particles[i];
      var gx = gridX(p.x);
      var gy = gridY(p.y);
      if (--p.life < 0 || gx < 0 || gy < 0 || gx > maxX || gy > maxY) {
        seedParticle(p);
        continue;
      }

      var ix = gx | 0;
      var iy = gy | 0;
      var fx = gx - ix;
      var fy = gy - iy;
      var cell = iy * nx + ix;

      var u = (uNow[cell] * (1 - fx) + uNow[cell + 1] * fx) * (1 - fy) +
        (uNow[cell + nx] * (1 - fx) + uNow[cell + nx + 1] * fx) * fy;
      var v = (vNow[cell] * (1 - fx) + vNow[cell + 1] * fx) * (1 - fy) +
        (vNow[cell + nx] * (1 - fx) + vNow[cell + nx + 1] * fx) * fy;

      var speed = Math.sqrt(u * u + v * v);
      var g = speed > 0.01 ? speedScale * Math.pow(speed, 0.7 - 1) : 0;
      var pu = u * g;
      var pv = -v * g;

      if (pointer.on) {
        var dxp = p.x - pointer.x;
        var dyp = p.y - pointer.y;
        var dist2 = dxp * dxp + dyp * dyp;
        var radius = 140;
        if (dist2 < radius * radius) {
          var dist = Math.sqrt(dist2) || 1;
          var swirl = 2.4 * (1 - dist / radius) * (1 - dist / radius);
          pu += dyp / dist * swirl;
          pv += -dxp / dist * swirl;
        }
      }

      var oldX = p.x;
      var oldY = p.y;
      p.x += pu;
      p.y += pv;
      if (p.x < -5 || p.x > d + 5 || p.y < -5 || p.y > w + 5) {
        p.life = 0;
        continue;
      }
      if (p.fresh) {
        p.fresh = false;
        continue;
      }

      var bucket = speed < 6 ? 0 : speed < 13 ? 1 : 2;
      paths[bucket].moveTo(oldX, oldY);
      paths[bucket].lineTo(p.x, p.y);
    }

    trailCtx.lineCap = "round";
    for (var k = 0; k < 3; k++) {
      trailCtx.strokeStyle = palette.particles[k];
      trailCtx.lineWidth = k === 2 ? 1.15 : 0.9;
      trailCtx.stroke(paths[k]);
    }
  }

  function drawFrame() {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, d, w);
    ctx.drawImage(coastCanvas, 0, 0, d, w);

    var alpha = reducedMotion
      ? 1
      : Math.max(0, Math.min(1, blendT / 0.035, (1 - blendT) / 0.035));
    ctx.globalAlpha = alpha;
    ctx.drawImage(trailCanvas, 0, 0, d, w);
    ctx.drawImage(contourCanvas, 0, 0, d, w);
    ctx.globalAlpha = 1;

    var left = projectX(box[0]);
    var right = projectX(box[1]);
    if (left > -200 || right < d + 80) {
      var span = box[1] - box[0];
      var grad = ctx.createLinearGradient(left, 0, right, 0);
      grad.addColorStop(0, "rgba(0,0,0,0)");
      grad.addColorStop(Math.min(1, 10 / span), "#000");
      grad.addColorStop(Math.max(0, 1 - 4 / span), "#000");
      grad.addColorStop(1, "rgba(0,0,0,0)");
      ctx.globalCompositeOperation = "destination-in";
      ctx.fillStyle = grad;
      ctx.fillRect(left, 0, right - left, w);
      ctx.globalCompositeOperation = "destination-out";
      ctx.fillStyle = "#000";
      if (left > 0) {
        ctx.fillRect(0, 0, left, w);
      }
      if (right < d) {
        ctx.fillRect(right, 0, d - right, w);
      }
      ctx.globalCompositeOperation = "source-over";
    }
  }

  function pad2(value) {
    return ("0" + value).slice(-2);
  }

  function updateNote() {
    if (!noteEl) {
      return;
    }
    var start = Date.parse(data.run);
    if (isNaN(start)) {
      return;
    }
    var offsetHours = data.steps[0] + blendT * (data.steps[stepCount - 1] - data.steps[0]);
    var valid = new Date(start + offsetHours * 3600000);
    var validText = valid.toLocaleString("en-GB", {
      weekday: "short",
      day: "numeric",
      month: "short",
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
      timeZone: "UTC"
    }).replace(/,/g, "");
    var runDate = new Date(start);
    var runText = runDate.toLocaleDateString("en-GB", {
      day: "numeric",
      month: "short",
      year: "numeric",
      timeZone: "UTC"
    });
    var line1 = (data.name ? data.name + " \u00b7 " : "") + validText + " UTC";
    if (isFinite(lowPressure)) {
      line1 += " \u00b7 low " + Math.round(lowPressure) + " hPa";
    }
    var line2 = "ECMWF IFS, " + runText + " " + pad2(runDate.getUTCHours()) +
      " UTC run \u00b7 sea-level pressure and 10 m wind";
    var text = line1 + "\n" + line2;
    if (text !== lastNote) {
      lastNote = text;
      noteEl.textContent = text;
    }
  }

  function resize() {
    var rect = canvas.getBoundingClientRect();
    var newD = Math.max(1, Math.round(rect.width));
    var newW = Math.max(1, Math.round(rect.height));
    var newDpr = Math.min(window.devicePixelRatio || 1, 2);
    if (newD === d && newW === w && newDpr === dpr && coastDrawn) {
      return;
    }

    d = newD;
    w = newW;
    dpr = newDpr;
    [canvas, coastCanvas, trailCanvas, contourCanvas].forEach(function (c) {
      c.width = Math.round(d * dpr);
      c.height = Math.round(w * dpr);
    });
    updateProjection();
    coastStrokePath = null;
    coastDrawn = false;

    if (!dataReady) {
      return;
    }

    drawCoastlines();
    seedAndPrewarm();
  }

  function seedAndPrewarm() {
    var count = Math.max(300, Math.min(2400, Math.round(d * w / 420)));
    particles = [];
    for (var i = 0; i < count; i++) {
      particles.push(seedParticle({}));
    }

    blendSteps(blendT);
    var token = ++resizeToken;
    var remaining = reducedMotion ? 160 : 70;

    (function prewarm() {
      if (token !== resizeToken) {
        return;
      }
      var t0 = performance.now();
      while (remaining > 0 && performance.now() - t0 < 30) {
        drawParticles();
        remaining--;
      }
      if (remaining > 0) {
        setTimeout(prewarm, 0);
        return;
      }
      drawContours();
      drawFrame();
      updateNote();
    })();
  }

  function tick() {
    if (!animating) {
      return;
    }
    frameCount++;
    blendT += 1 / (64 * 60);
    if (blendT >= 1) {
      blendT = 0;
      trailCtx.setTransform(1, 0, 0, 1, 0, 0);
      trailCtx.clearRect(0, 0, trailCanvas.width, trailCanvas.height);
    }
    blendSteps(blendT);
    drawParticles();
    if (frameCount % 4 === 0) {
      drawContours();
    }
    drawFrame();
    if (frameCount % 20 === 0) {
      updateNote();
    }
    rafId = requestAnimationFrame(tick);
  }

  function syncAnimation() {
    var shouldRun = dataReady && visible && !document.hidden && !reducedMotion;
    if (shouldRun && !animating) {
      animating = true;
      rafId = requestAnimationFrame(tick);
    } else if (!shouldRun && animating) {
      animating = false;
      cancelAnimationFrame(rafId);
    }
  }

  var resizeRaf = 0;
  function queueResize() {
    if (resizeRaf) {
      return;
    }
    resizeRaf = requestAnimationFrame(function () {
      resizeRaf = 0;
      resize();
    });
  }

  if ("IntersectionObserver" in window) {
    new IntersectionObserver(function (entries) {
      visible = entries[0].isIntersecting;
      syncAnimation();
    }).observe(canvas);
  }
  if ("ResizeObserver" in window) {
    new ResizeObserver(queueResize).observe(canvas);
  }
  window.addEventListener("resize", queueResize);
  window.addEventListener("load", queueResize);
  document.addEventListener("visibilitychange", syncAnimation);
  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(queueResize);
  }

  if (motionQuery) {
    var onMotionChange = function () {
      reducedMotion = motionQuery.matches;
      if (reducedMotion) {
        blendT = 0.5;
        trailCtx.setTransform(1, 0, 0, 1, 0, 0);
        trailCtx.clearRect(0, 0, trailCanvas.width, trailCanvas.height);
        if (dataReady) {
          blendSteps(blendT);
          seedAndPrewarm();
        }
      }
      syncAnimation();
      if (dataReady && !reducedMotion) {
        frameCount = 0;
      }
    };
    if (motionQuery.addEventListener) {
      motionQuery.addEventListener("change", onMotionChange);
    } else if (motionQuery.addListener) {
      motionQuery.addListener(onMotionChange);
    }
  }

  var host = canvas.parentElement;
  if (host) {
    host.addEventListener("pointermove", function (event) {
      var rect = canvas.getBoundingClientRect();
      pointer.x = event.clientX - rect.left;
      pointer.y = event.clientY - rect.top;
      pointer.on = true;
    });
    host.addEventListener("pointerleave", function () {
      pointer.on = false;
    });
  }

  // Repaint static layers when the site's light/dark theme is toggled.
  new MutationObserver(function () {
    var next = currentPalette();
    if (next.key === palette.key) {
      return;
    }
    palette = next;
    if (!dataReady) {
      return;
    }
    trailCtx.setTransform(1, 0, 0, 1, 0, 0);
    trailCtx.clearRect(0, 0, trailCanvas.width, trailCanvas.height);
    drawCoastlines();
    if (reducedMotion) {
      blendT = 0.5;
      seedAndPrewarm();
    } else {
      drawContours();
      drawFrame();
    }
  }).observe(document.documentElement, {
    attributes: true,
    attributeFilter: ["data-theme"]
  });

  var image = new Image();
  image.onload = function () {
    decodeImage(image, function () {
      dataReady = true;
      if (reducedMotion) {
        blendT = 0.5;
      }
      resize();
      syncAnimation();
    });
  };
  image.onerror = function () {
    if (window.console && window.console.warn) {
      window.console.warn("Could not load ECMWF hero image.");
    }
  };
  image.src = data.img;
})();
