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
