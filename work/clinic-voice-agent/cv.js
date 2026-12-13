// Clinic voice agent case study: the call recorder (lanes, playhead, live captions, the card the call fills in),
// transcripts that arrive turn by turn, and the reschedule card. Under reduced motion everything is shown finished.
(() => {
  const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (!still) document.documentElement.classList.add("cv-js");
  const seen = (el, fn, threshold = 0.35) => {
    if (!("IntersectionObserver" in window)) return fn();
    const io = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { io.disconnect(); fn(); } }), { threshold });
    io.observe(el);
  };
  const mmss = (t) => { t = Math.max(0, Math.floor(t)); return `${Math.floor(t / 60)}:${String(t % 60).padStart(2, "0")}`; };

  // ---------- the recorder ----------
  const fig = document.getElementById("cvr");
  const ev = window.CV_CALL;
  if (fig && ev) {
    const END = 126.6, SPEED = 4;
    const pct = (t) => (t / END) * 100;
    const tracks = {};
    fig.querySelectorAll(".cvr__lane").forEach((l) => (tracks[l.dataset.lane] = l.querySelector(".cvr__track")));
    const feed = fig.querySelector(".cvr__feed"), live = fig.querySelector(".cvr__live");
    const range = fig.querySelector(".cvr__range"), ph = fig.querySelector(".cvr__ph");
    const clock = fig.querySelector(".cvr__clock b"), btn = fig.querySelector(".cvr__play");
    const timed = [...fig.querySelectorAll(".cvr__card [data-from]")];
    const picks = [...fig.querySelectorAll(".cvr__card [data-pick]")];
    ev.forEach((e) => {
      const seg = document.createElement("i");
      seg.style.left = pct(e.t) + "%";
      if (e.w !== "k") seg.style.width = Math.max(0.6, pct(Math.min(e.d, END - e.t))) + "%";
      tracks[e.w].append(seg);
      e.seg = seg;
      const li = document.createElement("li");
      li.className = `cvr__it cvr__it--${e.w}`;
      const p = document.createElement("p");
      p.textContent = e.x;
      if (e.w === "k") { const tm = document.createElement("time"); tm.textContent = mmss(e.t); li.append(tm, p); }
      else { const tm = document.createElement("time"); tm.textContent = mmss(e.t); const b = document.createElement("b"); b.textContent = e.w === "a" ? "Agent" : "Caller"; li.append(tm, b, p); }
      feed.append(li);
      e.li = li;
    });

    let t = END, playing = false, last = 0, cur = -2;
    const render = (nt) => {
      t = Math.max(0, Math.min(END, nt));
      let k = -1;
      ev.forEach((e, i) => { if (e.t <= t) k = i; });
      ph.style.left = pct(t) + "%";
      range.value = t.toFixed(1);
      clock.textContent = mmss(t);
      ev.forEach((e, i) => { e.seg.classList.toggle("is-on", i <= k); e.seg.classList.toggle("is-now", i === k && e.w !== "k"); });
      timed.forEach((el) => el.classList.toggle("is-on", t >= +el.dataset.from && (!el.dataset.to || t < +el.dataset.to)));
      picks.forEach((el) => el.classList.toggle("is-on", t >= +el.dataset.pick));
      if (k !== cur) {
        cur = k;
        ev.forEach((e, i) => { e.li.classList.toggle("is-now", i === k); e.li.classList.toggle("is-later", i > k); });
        const now = k >= 0 ? ev[k].li : null;
        const off = now ? Math.max(0, now.offsetTop + now.offsetHeight - live.clientHeight + 6) : 0;
        feed.style.transform = `translateY(${-off}px)`;
        const e = ev[k];
        range.setAttribute("aria-valuetext", e ? `${mmss(t)}, ${e.w === "k" ? "the agent: " : e.w === "a" ? "agent: " : "caller: "}${e.x}` : mmss(t));
      }
    };
    const loop = (now) => {
      if (!playing) return;
      t += ((now - last) / 1000) * SPEED;
      last = now;
      render(t);
      if (t >= END) { setPlaying(false); return; }
      requestAnimationFrame(loop);
    };
    const setPlaying = (on) => {
      playing = on;
      fig.classList.toggle("is-playing", on);
      btn.setAttribute("aria-label", on ? "Pause the call" : "Play the call");
      if (on) { if (t >= END - 0.05) render(0); last = performance.now(); requestAnimationFrame(loop); }
    };
    btn.addEventListener("click", () => setPlaying(!playing));
    range.addEventListener("input", () => { setPlaying(false); render(+range.value); });
    // drag anywhere on the timeline: an invisible native range only follows its (hidden) thumb in some browsers
    const scrub = range.parentElement;
    let drag = null;
    const at = (e) => { const r = scrub.getBoundingClientRect(); const v = Math.max(0, Math.min(END, ((e.clientX - r.left) / r.width) * END)); setPlaying(false); render(Math.round(v * 10) / 10); };
    scrub.addEventListener("pointerdown", (e) => {
      if (e.button !== 0) return;
      drag = e.pointerId; try { scrub.setPointerCapture(e.pointerId); } catch (_) {}
      range.focus({ preventScroll: true }); at(e); e.preventDefault();
    });
    scrub.addEventListener("pointermove", (e) => { if (e.pointerId === drag) at(e); });
    const end = (e) => { if (e.pointerId !== drag) return; drag = null; try { scrub.releasePointerCapture(e.pointerId); } catch (_) {} };
    scrub.addEventListener("pointerup", end); scrub.addEventListener("pointercancel", end);
    addEventListener("resize", () => { cur = -2; render(t); }, { passive: true });
    render(END);
    if (!still) {
      seen(fig, () => { render(0); setPlaying(true); }, 0.45);
      if ("IntersectionObserver" in window) {
        // scrolled away mid-call: pause, and pick up again on return unless the visitor paused or scrubbed it
        let auto = false;
        fig.addEventListener("pointerdown", () => (auto = false));
        new IntersectionObserver((es) => es.forEach((e) => {
          if (!e.isIntersecting && playing) { setPlaying(false); auto = true; }
          else if (e.isIntersecting && auto && !playing && t < END) { auto = false; setPlaying(true); }
        }), { threshold: 0.3 }).observe(fig);
        btn.addEventListener("click", () => (auto = false));
        range.addEventListener("input", () => (auto = false));
      }
    }
  }

  // ---------- transcripts arrive turn by turn, at a pace you can read ----------
  if (!still) {
    document.querySelectorAll(".cvt--play").forEach((ol) => {
      const items = [...ol.children];
      seen(ol, () => items.forEach((li, i) => setTimeout(() => li.classList.add("is-on"), 200 + i * 420)), 0.2);
    });
    document.querySelectorAll(".cvc").forEach((c) => seen(c, () => setTimeout(() => c.classList.add("is-on"), 300), 0.6));
  }
})();
