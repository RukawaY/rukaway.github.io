document.addEventListener("DOMContentLoaded", function() {
  initHeroGrid();
  initClipSwitchers();
  initSideToc();
  initFramework();
  initQuantCharts();
});

// Quantitative comparison (the paper's physics table): one small horizontal bar chart per metric, for one dataset at a
// time, the charts of a metric group in one card. PERFORM's bars are blue and the other methods' gray, each bar's value
// printed at its end. A metric's axis is shared by both datasets; a method whose value is more than twice every other
// method's gets a broken bar past the axis end.
function initQuantCharts() {
  var root = document.getElementById("quant");
  var charts = root && root.querySelector(".qc-charts");
  if (!charts) return;

  var M = {
    srb0: { name: "SR-B", sub: "0", up: true, max: 100,
      tip: "Rollouts from frame 0 that reach the clip's end (fail if object > 6 cm from GT)" },
    srf0: { name: "SR-F", sub: "0", up: true, max: 100,
      tip: "Frames tracked by rollouts from frame 0 before they fail" },
    srb: { name: "SR-B", up: true, max: 100, tip: "SR-B\u2080 over rollouts started every 25 frames" },
    srf: { name: "SR-F", up: true, max: 100, tip: "SR-F\u2080 over rollouts started every 25 frames" },
    gap: { name: "Contact Gap (mm)", up: false, tip: "Mean distance of GT contact vertices to the object" },
    rate: { name: "Contact Rate (%)", up: true, max: 100, tip: "Hand parts in GT contact that also touch the object" },
    f1: { name: "F1 (%)", up: true, tip: "F1 of per-vertex contact labels vs. GT" },
    mpjpe: { name: "MPJPE (mm)", up: false, tip: "Mean joint error vs. GT relative to the wrist" },
    pen: { name: "Penetration (mm)", up: false, tip: "Mean depth of hand vertices inside the object" },
    flt: { name: "Floating (%)", up: false, tip: "Frames where neither the hand nor the table supports the object" },
    jerk: { name: "Jerking (m/s\u00b3)", up: false, tip: "Mean \u2016d\u00b3x/dt\u00b3\u2016 of the hand joints" },
    cd: { name: "Chamfer Distance (mm)", up: false, tip: "Chamfer distance to the GT object with wrists aligned" }
  };
  // why a method has no value for a metric (the paper's table caption), shown when its "–" is hovered
  var NA = {
    srb: "Method only starts from frame 0",
    srf: "Method only starts from frame 0",
    gap: "No MANO hand surface",
    rate: "No MANO hand surface",
    f1: "No MANO hand surface",
    pen: "No MANO hand surface",
    flt: "No MANO hand surface",
    jerk: "Evaluated on every 3rd frame"
  };
  var LAYOUT = [
    [["Success rate (%)", ["srb0", "srf0", "srb", "srf"]]],
    [["Contact", ["gap", "rate", "f1"]], ["Hand", ["mpjpe"]]],
    [["Physical Plausibility", ["pen", "flt", "jerk"]], ["Object", ["cd"]]]
  ];
  // the rows of every chart: PERFORM, the physics tracking baselines, then the video-to-physics pipelines (pipe)
  var METHODS = [
    { name: "PERFORM", kind: "ours" },
    { name: "ManipTrans", kind: "base" },
    { name: "SPIDER", kind: "base" },
    { name: "SPIDER+C", kind: "base" },
    { name: "HOIC", kind: "base" },
    { name: "DexTrack", kind: "base" },
    { name: "Do As I Do", kind: "base", pipe: true },
    { name: "DexImit", kind: "base", pipe: true }
  ];
  // the paper's values per dataset and metric, METHODS in order; null = not reported
  var DATA = {
    "HO-3D": {
      srb0: ["70", "0", "0", "0", "40", "21", "10", "0"],
      srf0: ["77", "13", "6", "6", "49", "38", "22", "12"],
      srb: ["83", "23", "10", "4", "33", null, "14", null],
      srf: ["89", "35", "21", "11", "50", null, "23", null],
      gap: ["11.6", "19.8", "27.8", "16.2", null, null, "14.9", null],
      rate: ["83", "56", "40", "30", null, null, "67", null],
      f1: ["41.6", "23.4", "17.8", "18.1", null, null, "28.6", null],
      mpjpe: ["11.7", "29.5", "31.5", "36.3", "15.8", "34.1", "16.3", "66.2"],
      pen: ["0.39", "0.40", "0.84", "0.52", null, null, "1.11", null],
      flt: ["7", "23", "37", "37", null, null, "0", null],
      jerk: ["26", "198", "109", "221", "62", "262", "42", null],
      cd: ["12.9", "24.7", "42.9", "34.9", "17.9", "27.7", "27.3", "173.6"]
    },
    "OakInk2": {
      srb0: ["79", "10", "0", "0", "60", "21", "0", "0"],
      srf0: ["89", "28", "17", "15", "72", "31", "25", "11"],
      srb: ["89", "20", "5", "7", "51", null, "17", null],
      srf: ["94", "35", "20", "17", "65", null, "42", null],
      gap: ["7.0", "8.4", "16.6", "14.7", null, null, "20.6", null],
      rate: ["90", "78", "39", "59", null, null, "69", null],
      f1: ["40.4", "30.2", "9.1", "10.9", null, null, "24.4", null],
      mpjpe: ["18.4", "30.6", "30.1", "42.0", "21.6", "28.7", "17.4", "91.4"],
      pen: ["0.43", "0.71", "2.00", "1.90", null, null, "1.19", null],
      flt: ["0", "6", "25", "7", null, null, "0", null],
      jerk: ["27", "177", "83", "174", "50", "393", "31", null],
      cd: ["13.8", "27.1", "35.3", "47.5", "16.0", "27.2", "38.1", "194.9"]
    }
  };

  function num(s) { return s == null ? null : parseFloat(s); }
  function el(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  }
  function niceMax(v) {
    if (!(v > 0)) return 1;
    var e = Math.pow(10, Math.floor(Math.log(v) / Math.LN10));
    var steps = [1, 1.2, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10];
    for (var i = 0; i < steps.length; i++) if (steps[i] * e >= v - 1e-9) return steps[i] * e;
    return 10 * e;
  }
  function tick(x) { return String(Math.round(x * 100) / 100); }

  var datasets = Object.keys(DATA);
  // each metric's axis, over both datasets
  Object.keys(M).forEach(function(k) {
    var m = M[k], best = {};
    m.key = k;
    datasets.forEach(function(d) {
      DATA[d][k].forEach(function(s, i) {
        var v = num(s), id = METHODS[i].name;
        if (v != null) best[id] = Math.max(best[id] || 0, v);
      });
    });
    var vals = Object.keys(best).map(function(n) { return best[n]; }).sort(function(a, b) { return b - a; });
    var top = vals[0] || 0;
    if (vals.length > 1 && top > 2 * vals[1]) top = vals[1] * 1.1;
    m.axis = m.max || niceMax(top);
  });

  function rowLabel(r) { return r.name + (r.pipe ? "†" : ""); }
  function isSplit(i) {
    var r = METHODS[i], prev = METHODS[i - 1];
    return i > 0 && (prev.kind === "ours" || (r.pipe && !prev.pipe));
  }

  function buildPanel(m) {
    var p = el("div", "qc-panel");
    p.setAttribute("role", "group");
    p.setAttribute("aria-label", m.name + (m.sub || "") + ", " + (m.up ? "higher" : "lower") + " is better");
    var t = el("div", "qc-ptitle");
    t.tabIndex = 0;
    var name = el("span", "qc-metric", m.name);
    if (m.sub) name.appendChild(el("sub", null, m.sub));
    t.appendChild(name);
    t.appendChild(el("span", "qc-dir", m.up ? "↑" : "↓"));
    // what the metric measures, shown on hover / focus
    var tipBox = el("span", "qc-ptip", m.tip);
    tipBox.setAttribute("role", "tooltip");
    t.appendChild(tipBox);
    p.appendChild(t);
    var plot = el("div", "qc-plot");
    var grid = el("div", "qc-grid"), axis = el("div", "qc-axis");
    [0, 0.5, 1].forEach(function(f) {
      var g = el("div", "qc-gl");
      g.style.left = (f * 100) + "%";
      grid.appendChild(g);
      var s = el("span", null, tick(f * m.axis));
      s.style.left = (f * 100) + "%";
      axis.appendChild(s);
    });
    plot.appendChild(grid);
    m.rows = METHODS.map(function(r, i) {
      var row = el("div", "qc-row qc-row--" + r.kind + (isSplit(i) ? " is-split" : ""));
      row.setAttribute("role", "img");
      row.appendChild(el("span", "qc-plabel", rowLabel(r)));
      var track = el("span", "qc-track");
      track.appendChild(el("span", "qc-fill"));
      track.appendChild(el("span", "qc-val"));
      var na = el("span", "qc-natip");
      na.setAttribute("role", "tooltip");
      track.appendChild(na);
      row.appendChild(track);
      plot.appendChild(row);
      return row;
    });
    p.appendChild(plot);
    p.appendChild(axis);
    return p;
  }

  LAYOUT.forEach(function(line) {
    var labels = el("div", "qc-labels");
    labels.setAttribute("aria-hidden", "true");
    METHODS.forEach(function(r, i) {
      var cls = "qc-lrow" + (r.kind === "ours" ? " qc-lrow--ours" : "") + (isSplit(i) ? " is-split" : "");
      labels.appendChild(el("div", cls, rowLabel(r)));
    });
    charts.appendChild(labels);
    line.forEach(function(group) {
      var g = el("div", "qc-group");
      g.style.setProperty("--span", group[1].length);
      g.appendChild(el("div", "qc-group-title", group[0]));
      var panels = el("div", "qc-panels");
      group[1].forEach(function(k) { panels.appendChild(buildPanel(M[k])); });
      g.appendChild(panels);
      charts.appendChild(g);
    });
  });

  function render(d) {
    Object.keys(M).forEach(function(k) {
      var m = M[k], col = DATA[d][k], vals = col.map(num);
      METHODS.forEach(function(r, i) {
        var row = m.rows[i], v = vals[i], val = row.querySelector(".qc-val");
        var broken = v != null && v > m.axis;
        row.classList.toggle("is-na", v == null);
        row.classList.toggle("is-broken", broken);
        row.style.setProperty("--v", v == null ? 0 : Math.min(v / m.axis, 1));
        val.textContent = v == null ? "–" : col[i];
        var na = row.querySelector(".qc-natip");
        na.textContent = "";
        if (v == null) {
          na.appendChild(el("strong", null, "Not applicable"));
          na.appendChild(el("span", null, NA[k] || ""));
        }
        row.setAttribute("aria-label", rowLabel(r) + ": " + (v == null ? "not applicable" : col[i]));
      });
    });
  }

  var seg = root.querySelector('[data-qc="dataset"]');
  if (seg) seg.addEventListener("click", function(e) {
    var b = e.target.closest("button");
    if (!b || b.classList.contains("is-active")) return;
    Array.prototype.forEach.call(seg.querySelectorAll("button"), function(x) {
      x.classList.toggle("is-active", x === b);
      x.setAttribute("aria-pressed", x === b ? "true" : "false");
    });
    render(b.dataset.value);
  });

  // touch screens have no hover: a tap on a metric's title or on a "–" opens its note, a tap elsewhere closes it
  var openTip = null;
  document.addEventListener("pointerup", function(e) {
    if (e.pointerType === "mouse") return;
    var t = charts.contains(e.target) ? e.target.closest(".qc-ptitle, .qc-row.is-na .qc-track") : null;
    if (openTip && openTip !== t) openTip.classList.remove("is-tip");
    openTip = t;
    if (openTip) openTip.classList.add("is-tip");
  });

  render(datasets[0]);
}

// Framework: each button under the overview figure opens the details of its module below it, one at a time. A panel's
// videos load when it first opens and play only while it is open and on screen.
function initFramework() {
  var wrap = document.getElementById("fw-details");
  var bar = document.querySelector(".fw-buttons");
  if (!wrap || !bar) return;
  var btns = Array.prototype.slice.call(bar.querySelectorAll(".fw-btn"));
  var panels = Array.prototype.slice.call(wrap.querySelectorAll(".fw-panel"));
  var current = null, onScreen = false, hideTimer = 0;

  function videos(p) { return Array.prototype.slice.call(p.querySelectorAll("video.fw-video")); }
  function syncVideos() {
    panels.forEach(function(p) {
      var run = !p.hidden && p.dataset.fwPanel === current && onScreen;
      videos(p).forEach(function(v) {
        if (run) {
          if (!v.getAttribute("src")) v.setAttribute("src", v.dataset.src);
          if (v.paused) playQuietly(v);
        } else if (!v.paused) {
          v.pause();
        }
      });
    });
  }

  function show(name) {
    current = name;
    bar.classList.add("is-touched");
    btns.forEach(function(b) {
      var on = b.dataset.fw === name;
      b.classList.toggle("is-active", on);
      b.setAttribute("aria-expanded", on ? "true" : "false");
    });
    clearTimeout(hideTimer);
    if (name) {
      panels.forEach(function(p) { p.hidden = p.dataset.fwPanel !== name; });
      wrap.classList.add("is-open");
      onScreen = true;
      // keep the buttons in view, the panel right under them
      var top = bar.getBoundingClientRect().top;
      if (top > window.innerHeight * 0.45) {
        window.scrollTo({ top: window.scrollY + top - 96, behavior: "smooth" });
      }
    } else {
      wrap.classList.remove("is-open");
      hideTimer = setTimeout(function() { if (!current) panels.forEach(function(p) { p.hidden = true; }); }, 460);
    }
    syncVideos();
  }

  btns.forEach(function(b) {
    b.addEventListener("click", function() { show(current === b.dataset.fw ? null : b.dataset.fw); });
  });
  panels.forEach(function(p) {
    var x = p.querySelector(".fw-close");
    if (x) x.addEventListener("click", function() { show(null); });
  });
  if ("IntersectionObserver" in window) {
    new IntersectionObserver(function(entries) {
      onScreen = entries[entries.length - 1].isIntersecting;
      syncVideos();
    }).observe(wrap);
  }
}

// Side contents list: shown once the hero is mostly scrolled past; the active entry is the last section whose top is
// above 40 % of the window height (the last one at the bottom of the page).
function initSideToc() {
  var toc = document.querySelector(".side-toc");
  if (!toc) return;
  var hero = document.querySelector(".hero-cover");
  var links = Array.prototype.slice.call(toc.querySelectorAll("a[data-target]"));
  var sections = links.map(function(a) { return document.getElementById(a.dataset.target); });
  var ticking = false;

  function update() {
    ticking = false;
    var heroBottom = hero ? hero.getBoundingClientRect().bottom : 0;
    toc.classList.toggle("is-visible", heroBottom < window.innerHeight * 0.35);
    var line = window.innerHeight * 0.4;
    var current = 0;
    sections.forEach(function(sec, i) {
      if (sec && sec.getBoundingClientRect().top <= line) current = i;
    });
    if (window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 2) current = sections.length - 1;
    links.forEach(function(a, i) { a.classList.toggle("is-active", i === current); });
  }

  window.addEventListener("scroll", function() {
    if (!ticking) {
      ticking = true;
      requestAnimationFrame(update);
    }
  }, { passive: true });
  window.addEventListener("resize", update);
  update();
}

// Hero background: the displayed cell videos are downloaded in full while their posters show, then start together from
// frame 0. After 15 s the ones that are ready start anyway. They pause while the hero is out of view.
function initHeroGrid() {
  var grid = document.querySelector(".hero-grid");
  if (!grid) return;
  var videos = Array.prototype.filter.call(grid.querySelectorAll("video[data-src]"), function(v) {
    return v.getClientRects().length > 0;
  });
  if (!videos.length) return;
  var started = false;
  var heroVisible = true;
  if ("IntersectionObserver" in window) {
    new IntersectionObserver(function(entries) {
      heroVisible = entries[entries.length - 1].isIntersecting;
      if (!started) return;
      videos.forEach(function(v) {
        if (!heroVisible) v.pause();
        else if (v.paused && v.readyState >= 2) playQuietly(v, { decorative: true });
      });
    }).observe(grid);
  }

  function whenPlayable(v) {
    return new Promise(function(resolve) {
      if (v.readyState >= 3) { resolve(); return; }
      v.addEventListener("canplaythrough", resolve, { once: true });
      v.addEventListener("error", resolve, { once: true });
    });
  }

  // seek every ready video to frame 0 and play them together once all the seeks are done
  function startAll() {
    if (started) return;
    started = true;
    var ready = videos.filter(function(v) { return v.readyState >= 2; });
    videos.forEach(function(v) {
      if (ready.indexOf(v) < 0) {
        v.addEventListener("canplay", function() {
          if (heroVisible) playQuietly(v, { decorative: true });
        }, { once: true });
      }
    });
    Promise.all(ready.map(function(v) {
      return new Promise(function(resolve) {
        v.addEventListener("seeked", resolve, { once: true });
        setTimeout(resolve, 1000);
        v.currentTime = 0;
      });
    })).then(function() {
      if (heroVisible) ready.forEach(function(v) { playQuietly(v, { decorative: true }); });
    });
  }

  var loads = videos.map(function(v) {
    var url = v.dataset.src;
    v.preload = "auto";
    var got = window.fetch
      ? fetch(url).then(function(r) {
          if (!r.ok) throw new Error(r.status);
          return r.blob();
        }).then(function(blob) {
          v.src = URL.createObjectURL(blob);
        })
      : Promise.reject(new Error("no fetch"));
    return got.catch(function() { v.src = url; }).then(function() { return whenPlayable(v); });
  });

  Promise.all(loads).then(startAll);
  setTimeout(startAll, 15000);
}

// A muted inline video can still be refused autoplay (iOS Low Power Mode, Safari's "Never Auto-Play" setting). A
// refused video shows its native controls (the hero's background videos excepted), and the next tap or click anywhere
// on the page starts the refused videos that are on screen.
var refusedVideos = [];

function playQuietly(video, opts) {
  opts = opts || {};
  var playPromise = video.play();
  if (playPromise && typeof playPromise.catch === "function") {
    playPromise.catch(function(err) {
      if (!err || err.name !== "NotAllowedError") return;
      if (!opts.decorative && !video.controls) {
        video.controls = true;
        video.addEventListener("playing", function() { video.controls = false; }, { once: true });
      }
      var known = refusedVideos.some(function(r) { return r.video === video; });
      if (!known) refusedVideos.push({ video: video, opts: opts });
      if (opts.onRefused) opts.onRefused();
    });
  }
}

function retryRefusedVideos() {
  var list = refusedVideos;
  refusedVideos = [];
  list.forEach(function(r) {
    var box = r.video.getBoundingClientRect();
    if (box.width > 0 && box.bottom > 0 && box.top < window.innerHeight) playQuietly(r.video, r.opts);
    else refusedVideos.push(r);
  });
}

document.addEventListener("click", retryRefusedVideos, true);
document.addEventListener("touchend", retryRefusedVideos, true);

// Clip lists ([data-clip-target]) that switch the video of one player. A player loads its first clip when it comes near
// the window and pauses while it is far off screen.
function initClipSwitchers() {
  document.querySelectorAll("[data-clip-target]").forEach(function(group) {
    var shell = document.getElementById(group.dataset.clipTarget);
    if (!shell) return;
    var video = shell.querySelector("video");
    var status = shell.querySelector(".video-shell-status");
    var buttons = group.querySelectorAll(".clip-item");
    if (!video || !buttons.length) return;
    var requestId = 0;

    function select(button) {
      var label = button.dataset.label || button.textContent.trim();
      var src = button.dataset.src;
      var id = ++requestId;

      buttons.forEach(function(b) {
        b.classList.toggle("is-active", b === button);
      });
      shell.classList.add("is-loading");
      if (status) status.textContent = "Loading " + label + "...";
      // a refused autoplay may never load the clip's data: leave the loading state so its play control shows
      var playOpts = { onRefused: function() { if (id === requestId) shell.classList.remove("is-loading"); } };
      var ready = function() {
        if (id !== requestId || !shell.classList.contains("is-loading")) return;
        shell.classList.remove("is-loading");
        playQuietly(video, playOpts);
      };
      video.onloadeddata = video.oncanplay = ready;
      var poll = setInterval(function() {
        if (id !== requestId) { clearInterval(poll); return; }
        if (video.readyState >= 2) { clearInterval(poll); ready(); }
      }, 200);
      video.onerror = function() {
        if (id !== requestId) return;
        if (status) status.textContent = "Unable to load " + label + ".";
      };
      video.setAttribute("src", src);
      video.load();
      playQuietly(video, playOpts);
    }

    buttons.forEach(function(button) {
      button.addEventListener("click", function() {
        select(button);
      });
    });
    buttons[0].classList.add("is-active");
    if (!("IntersectionObserver" in window)) { select(buttons[0]); return; }
    new IntersectionObserver(function(entries) {
      entries.forEach(function(e) {
        if (e.isIntersecting) {
          if (!requestId) select(group.querySelector(".is-active") || buttons[0]);
          else if (video.paused && !shell.classList.contains("is-loading")) playQuietly(video);
        } else if (!video.paused) {
          video.pause();
        }
      });
    }, { rootMargin: "600px 0px" }).observe(shell);
  });
}
