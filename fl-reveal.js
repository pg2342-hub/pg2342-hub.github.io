// Flagship tiles open their case study with one colour sweep: the tile's gradient grows to fill the screen with the
// build's name, the case study loads underneath, then the colour lifts away. The case study draws the full-screen
// curtain on its first paint (inline snippets: the page colour in <head>, the curtain after <body>); this script grows it on the Work page and lifts it there.
(() => {
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const arrived = document.querySelector(".fl-curtain.fl-arrived");
  if (arrived) {
    const lift = () => {
      // the white page comes back underneath as the colour starts to lift
      document.documentElement.classList.remove("fl-on");
      document.documentElement.style.background = "";
      arrived.classList.add("fl-up");
      setTimeout(() => arrived.remove(), 1000);
    };
    (document.fonts ? document.fonts.ready : Promise.resolve()).then(() => setTimeout(lift, 160));
  }
  // coming back with the browser's Back button can restore this page exactly as it was left: undo the hand-off
  addEventListener("pageshow", (e) => {
    if (!e.persisted) return;
    document.querySelectorAll(".fl-curtain").forEach((n) => n.remove());
    document.documentElement.classList.remove("fl-on", "fl-leaving");
    document.documentElement.style.background = "";
  });
  if (reduce) return;
  document.addEventListener("click", (e) => {
    const a = e.target.closest(".ft a[href*='work/']");
    if (!a || e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    const tile = a.closest(".ft");
    const pic = tile.querySelector(".ft__pic");
    const k = [...pic.classList].find((c) => c.startsWith("ft__pic--"));
    if (!k) return;
    e.preventDefault();
    const name = tile.querySelector(".ft__cap a").textContent.trim();
    const r = pic.getBoundingClientRect();
    const c = document.createElement("div");
    c.className = `ft__pic ${k} flow fl-curtain`;
    const p = document.createElement("p");
    p.className = "fl-name";
    p.textContent = name;
    c.append(p);
    c.style.clipPath = `inset(${r.top}px ${innerWidth - r.right}px ${innerHeight - r.bottom}px ${r.left}px round 12px)`;
    document.body.append(c);
    c.getBoundingClientRect(); // start from the tile's box before growing
    requestAnimationFrame(() => { c.classList.add("fl-grow", "is-in"); c.style.clipPath = "inset(0px 0px 0px 0px round 0px)"; });
    const cs = getComputedStyle(pic);
    const g = [0, 1, 2, 3, 4, 5].map((i) => cs.getPropertyValue(`--g${i}`).trim());
    try { sessionStorage.setItem("fl", JSON.stringify({ k, name, g })); } catch (err) {}
    // Fetch the case study while the colour grows, then swap it in (site.js); if that can't happen, load it normally
    const page = window.__fetchPage ? window.__fetchPage(a.href) : Promise.resolve(null);
    const grown = new Promise((done) => setTimeout(done, 760));
    Promise.all([page, grown]).then(([html]) => {
      const fallback = () => {
        // fallback, a normal page load: paint this page in the curtain's colours first and hide its content, so if the
        // browser drops the curtain layer while it swaps pages, what shows underneath is the same colour
        document.documentElement.style.background = `radial-gradient(38% 46% at 25% 30%,${g[1]},transparent 70%),radial-gradient(42% 50% at 75% 70%,${g[2]},transparent 72%),radial-gradient(36% 40% at 78% 22%,${g[3]},transparent 70%),radial-gradient(40% 44% at 22% 78%,${g[4]},transparent 70%),linear-gradient(135deg,${g[5]},${g[0]}) fixed ${g[0]}`;
        document.documentElement.classList.add("fl-on", "fl-leaving");
        location.href = a.href;
      };
      if (html && html.includes("fl-arrived") && window.__softGo) window.__softGo(a.href, html, fallback);
      else fallback();
    });
  });
})();
