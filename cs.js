// Case-study details: a before/after slider, numbers that roll into place, and a soft blur at the screen's edges.
(() => {
  const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const seen = (el, fn, threshold = 0.4) => {
    if (!("IntersectionObserver" in window)) return fn();
    const io = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { io.disconnect(); fn(); } }), { threshold });
    io.observe(el);
  };

  // Before/after slider. The range input covers the picture, so dragging, clicking and the arrow keys all work.
  document.querySelectorAll(".cmp").forEach((fig) => {
    const stage = fig.querySelector(".cmp__stage");
    const range = fig.querySelector(".cmp__range");
    const set = (v) => stage.style.setProperty("--x", v + "%");
    range.addEventListener("input", () => { stage.classList.remove("is-hint"); set(range.value); });
    set(range.value);
    // Drag anywhere on the picture. The hidden range only moves on its own thumb in some browsers, so pointer
    // events drive it directly; the range stays for the keyboard and screen readers.
    const at = (e) => { const r = stage.getBoundingClientRect(); const v = Math.round(Math.max(0, Math.min(100, ((e.clientX - r.left) / r.width) * 100)) * 10) / 10; range.value = v; set(v); };
    let drag = null;
    stage.addEventListener("pointerdown", (e) => {
      if (e.button !== 0) return;
      drag = e.pointerId; stage.classList.remove("is-hint"); stage.classList.add("is-drag");
      try { stage.setPointerCapture(e.pointerId); } catch (_) {}
      range.focus({ preventScroll: true }); at(e); e.preventDefault();
    });
    stage.addEventListener("pointermove", (e) => { if (e.pointerId === drag) at(e); });
    const end = (e) => { if (e.pointerId !== drag) return; drag = null; stage.classList.remove("is-drag"); try { stage.releasePointerCapture(e.pointerId); } catch (_) {} };
    stage.addEventListener("pointerup", end); stage.addEventListener("pointercancel", end);
    const pairs = JSON.parse(fig.dataset.pairs || "[]");
    const btns = fig.querySelectorAll(".cmp__pick button");
    btns.forEach((b, i) => b.addEventListener("click", () => {
      const [bs, bl, ba, as, al, aa, cap] = pairs[i];
      const before = fig.querySelector(".cmp__before img"), after = fig.querySelector(".cmp__after");
      before.src = bs; before.alt = ba; after.src = as; after.alt = aa;
      fig.querySelector(".cmp__lab--l").textContent = bl;
      fig.querySelector(".cmp__lab--r").textContent = al;
      range.setAttribute("aria-label", `Slide to compare the ${bl} and ${al} versions`);
      fig.querySelector(":scope > figcaption").innerHTML = cap;
      btns.forEach((x) => x.setAttribute("aria-pressed", String(x === b)));
      range.value = 50; set(50);
    }));
    // A small nudge the first time it comes into view, so it reads as something to drag.
    if (!still) seen(stage, () => {
      stage.classList.add("is-hint");
      [[0, 50], [350, 64], [900, 40], [1400, 50]].forEach(([t, v]) => setTimeout(() => { if (stage.classList.contains("is-hint")) { range.value = v; set(v); } }, t));
      setTimeout(() => stage.classList.remove("is-hint"), 1900);
    }, 0.6);
  });

  // Dock day scrubber: drag through a facility's day and read what each hour holds.
  document.querySelectorAll(".dk").forEach((fig) => {
    const range = fig.querySelector("input"), head = fig.querySelector(".dk__head");
    const time = fig.querySelector(".dk__time"), say = fig.querySelector(".dk__say");
    const ticks = fig.querySelector(".dk__ticks");
    const lo = +range.min, hi = +range.max;
    for (let m = lo; m <= hi; m += 15) {
      const t = document.createElement("i");
      if (m % 60 === 0) { t.className = "h"; t.dataset.l = String(m / 60).padStart(2, "0"); }
      ticks.append(t);
    }
    const tickEls = [...ticks.children];
    const fmt = (m) => `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
    const upd = () => {
      const m = +range.value, h = Math.floor(m / 60);
      const pct = ((m - lo) / (hi - lo)) * 100;
      head.style.left = pct + "%";
      fig.style.setProperty("--p", pct + "%");
      tickEls.forEach((t, i) => t.classList.toggle("on", lo + i * 15 <= m));
      fig.querySelectorAll(".dk__h").forEach((c) => c.classList.toggle("is-at", +c.dataset.h === h && m < 900 && m >= 420));
      time.textContent = fmt(m);
      range.setAttribute("aria-valuetext", fmt(m));
      let t;
      if (m < 420) t = "Closed. The dock opens at 07:00.";
      else if (m >= 900) t = "Closed for the day at 15:00.";
      else if (h === 10) t = "Open, the only free hour all day. L-20421 and L-20422 both need it, so the agent booked neither and handed both to a coordinator to choose.";
      else t = "Taken. Booked before these emails arrived.";
      if (say.textContent !== t) say.textContent = t;
      fig.classList.toggle("is-open", h === 10 && m < 900);
    };
    range.addEventListener("input", () => { fig.classList.add("is-touched"); upd(); });
    upd();
    if (!still) seen(fig, () => {
      const start = performance.now(), from = 420, to = 600, dur = 1800;
      const step = (now) => {
        if (fig.classList.contains("is-touched")) return;
        const k = Math.min(1, (now - start) / dur), e = 1 - Math.pow(1 - k, 3);
        range.value = Math.round((from + (to - from) * e) / 15) * 15;
        upd();
        if (k < 1) requestAnimationFrame(step);
      };
      setTimeout(() => requestAnimationFrame(step), 400);
    }, 0.6);
  });

  // Pipeline figures: draw the wires from each input into the step, and from the step out to each lens.
  document.querySelectorAll(".cs__route").forEach((r) => {
    const NS = "http://www.w3.org/2000/svg";
    const svg = document.createElementNS(NS, "svg");
    svg.setAttribute("class", "cs__wires");
    svg.setAttribute("aria-hidden", "true");
    r.prepend(svg);
    const mid = r.querySelector(".cs__route-mid");
    const ins = [...r.querySelectorAll(".cs__route-in span")], outs = [...r.querySelectorAll(".cs__route-out span")];
    const draw = () => {
      const b = r.getBoundingClientRect(), m = mid.getBoundingClientRect();
      svg.setAttribute("viewBox", `0 0 ${b.width} ${b.height}`);
      const stacked = getComputedStyle(r).gridTemplateColumns.split(" ").length < 3;
      if (stacked) { svg.innerHTML = ""; return; }
      const path = (x1, y1, x2, y2, cls, i) => { const dx = (x2 - x1) / 2; return `<path class="${cls}" style="--i:${i}" d="M${x1} ${y1}C${x1 + dx} ${y1} ${x2 - dx} ${y2} ${x2} ${y2}"/>`; };
      const my = m.top + m.height / 2 - b.top;
      svg.innerHTML =
        ins.map((e, i) => { const q = e.getBoundingClientRect(); return path(q.right - b.left, q.top + q.height / 2 - b.top, m.left - b.left, my, "w-in", i); }).join("") +
        outs.map((e, i) => { const q = e.getBoundingClientRect(); return path(m.right - b.left, my, q.left - b.left, q.top + q.height / 2 - b.top, "w-out", i); }).join("");
    };
    draw();
    addEventListener("resize", draw, { passive: true });
    if (document.fonts) document.fonts.ready.then(draw);
    // Inputs light up, their wires run into the step, the step pulses, then the wires run out to each lens.
    [...ins, ...outs].forEach((e, i) => e.style.setProperty("--i", i < ins.length ? i : i - ins.length));
    if (still) r.classList.add("is-on"); else { r.classList.add("is-armed"); seen(r, () => setTimeout(() => r.classList.add("is-on"), 500), 0.85); }
  });

  // Headline numbers roll into place, digit by digit, the first time they're seen.
  document.querySelectorAll(".cs__nums b, .cs__glance b").forEach((b) => {
    const text = b.textContent;
    if (!/\d/.test(text)) return;
    b.setAttribute("aria-label", text);
    const cols = [];
    b.innerHTML = "";
    const wrap = document.createElement("span");
    wrap.className = "rn";
    wrap.setAttribute("aria-hidden", "true");
    [...text].forEach((ch) => {
      if (!/\d/.test(ch)) { wrap.append(ch); return; }
      const c = document.createElement("span");
      c.className = "rn__c";
      c.innerHTML = `<span class="rn__w">${ch}</span><span class="rn__s">${"0123456789".split("").map((d) => `<span>${d}</span>`).join("")}</span>`;
      c.style.setProperty("--d", ch);
      wrap.append(c);
      cols.push(c);
    });
    b.append(wrap);
    if (still) { b.classList.add("is-on"); return; }
    cols.forEach((c, i) => c.style.setProperty("--delay", `${(cols.length - 1 - i) * 90}ms`));
    seen(b, () => setTimeout(() => b.classList.add("is-on"), 450), 0.9); // fully in view, then a beat, so the roll is seen
  });

  // Play controls for anything that loops on its own: a pause button, and for the animated scenes a row of dots,
  // one per beat, that shows where it is and jumps there when pressed. Nothing loops under reduced motion.
  if (!still) {
    const I_PAUSE = '<svg viewBox="0 0 16 16"><path d="M5.5 3.5v9M10.5 3.5v9"/></svg>';
    const I_PLAY = '<svg viewBox="0 0 16 16"><path d="M5 3.2v9.6L12.6 8z"/></svg>';
    const control = (host, what, { pause, play, dots }) => {
      const pc = document.createElement("div");
      pc.className = "pc";
      pc.innerHTML = (dots ? `<span class="pc__dots" role="group" aria-label="Steps of the ${what}">${dots.map((d, i) => `<button type="button" aria-label="Step ${i + 1} of ${dots.length}"></button>`).join("")}</span>` : "") +
        `<button type="button" class="pc__btn" aria-label="Pause the ${what}">${I_PAUSE}</button>`;
      if (getComputedStyle(host).position === "static") host.style.position = "relative";
      host.append(pc);
      const btn = pc.querySelector(".pc__btn");
      let held = false;
      const show = () => { btn.innerHTML = held ? I_PLAY : I_PAUSE; btn.setAttribute("aria-label", `${held ? "Play" : "Pause"} the ${what}`); pc.classList.toggle("is-held", held); };
      btn.addEventListener("click", (e) => { e.preventDefault(); e.stopPropagation(); held = !held; (held ? pause : play)(); show(); });
      return { pc, hold: () => { held = true; pause(); show(); } };
    };

    document.querySelectorAll("video[data-src]").forEach((v) => {
      const wrap = document.createElement("span");
      wrap.className = "pc-wrap";
      v.replaceWith(wrap);
      wrap.append(v);
      control(wrap, "video", { pause: () => { v.dataset.held = "1"; v.pause(); }, play: () => { delete v.dataset.held; v.play().catch(() => {}); } });
      v.addEventListener("play", () => { if (v.dataset.held) v.pause(); }); // the page's own play-on-screen won't override a pause
    });

    document.querySelectorAll(".mo").forEach((mo) => {
      const s = mo.__story;
      if (!s) return;
      let beats = [...new Set([...mo.querySelectorAll("[data-at]")].map((el) => +el.dataset.at))].sort((a, b) => a - b);
      if (beats[0] !== 0) beats.unshift(0);
      if (beats.length > 5) beats = Array.from({ length: 5 }, (_, i) => beats[Math.round((i * (beats.length - 1)) / 4)]);
      const { pc, hold } = control(mo.parentElement, "animation", { pause: () => { s.held = true; }, play: () => { s.held = false; }, dots: beats });
      const dots = [...pc.querySelectorAll(".pc__dots button")];
      dots.forEach((d, i) => d.addEventListener("click", (e) => { e.preventDefault(); e.stopPropagation(); s.set(beats[i] + 0.05); hold(); }));
      const tick = () => {
        let k = 0;
        beats.forEach((b, i) => { if (s.t >= b) k = i; });
        dots.forEach((d, i) => d.classList.toggle("is-on", i === k));
        requestAnimationFrame(tick);
      };
      tick();
    });
  }

  // "On this page": the case study's sections down the side on wide screens, the current one marked.
  const col = document.querySelector(".cs__col");
  if (col && "IntersectionObserver" in window) {
    const ks = [...col.querySelectorAll(".cs__k")].filter((k) => k.closest("section") && k.textContent.trim() !== "Case study");
    if (ks.length >= 3) {
      const nav = document.createElement("nav");
      nav.className = "otp";
      nav.setAttribute("aria-label", "On this page");
      nav.innerHTML = `<p>On this page</p><ol>${ks.map((k, i) => { const sec = k.closest("section"); if (!sec.id) sec.id = "s-" + (k.textContent.trim().toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || i); return `<li><a href="#${sec.id}">${k.textContent.trim()}</a></li>`; }).join("")}</ol>`;
      document.body.append(nav);
      const links = [...nav.querySelectorAll("a")];
      const secs = ks.map((k) => k.closest("section"));
      links.forEach((a, i) => a.addEventListener("click", (e) => { e.preventDefault(); secs[i].scrollIntoView({ behavior: still ? "auto" : "smooth", block: "start" }); history.replaceState(history.state, "", "#" + secs[i].id); }));
      let raf2 = 0;
      const mark = () => {
        raf2 = 0;
        const line = innerHeight * 0.35;
        let k = -1;
        secs.forEach((sec, i) => { if (sec.getBoundingClientRect().top <= line) k = i; });
        links.forEach((a, i) => a.toggleAttribute("aria-current", i === k));
        const first = secs[0].getBoundingClientRect().top, last = secs[secs.length - 1].getBoundingClientRect().bottom;
        nav.classList.toggle("is-on", first < innerHeight * 0.8 && last > innerHeight * 0.3);
      };
      addEventListener("scroll", () => { if (!raf2) raf2 = requestAnimationFrame(mark); }, { passive: true });
      mark();
    }
  }

  // A soft blur at the top and bottom of the screen on long reads. Off at the very top and bottom of the page,
  // so the header and the footer are never blurred.
  if (document.querySelector(".cs") && (CSS.supports("backdrop-filter", "blur(1px)") || CSS.supports("-webkit-backdrop-filter", "blur(1px)"))) {
    const mk = (side) => {
      const d = document.createElement("div");
      d.className = `pblur pblur--${side}`;
      d.setAttribute("aria-hidden", "true");
      d.innerHTML = "<i></i><i></i><i></i><i></i>";
      document.body.append(d);
      return d;
    };
    const top = mk("top"), bot = mk("bot");
    let raf = 0;
    const upd = () => {
      raf = 0;
      const y = scrollY, max = document.documentElement.scrollHeight - innerHeight;
      top.classList.toggle("is-on", y > 120);
      bot.classList.toggle("is-on", max - y > 140);
    };
    addEventListener("scroll", () => { if (!raf) raf = requestAnimationFrame(upd); }, { passive: true });
    addEventListener("resize", upd, { passive: true });
    upd();
  }
})();
