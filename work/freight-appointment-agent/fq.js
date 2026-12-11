// Freight case study: the dock calendar follows the thread, the Charleston day can be read hour by hour,
// messages arrive as they reach the screen, and clips play only while on screen. Reduced motion keeps it all still.
(() => {
  const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const hasIO = "IntersectionObserver" in window;

  // clips load and play only while on screen; reduced motion keeps the poster
  if (!still && hasIO) {
    const io = new IntersectionObserver((es) => es.forEach((e) => {
      const v = e.target;
      if (e.isIntersecting) { if (!v.src) v.src = v.dataset.src; v.play().catch(() => {}); } else v.pause();
    }), { rootMargin: "200px 0px" });
    document.querySelectorAll("video[data-src]").forEach((v) => io.observe(v));
  }

  // The Knoxville calendar steps along with whichever part of the thread is in the middle of the screen.
  const cal = document.querySelector(".fq-cal");
  const steps = [...document.querySelectorAll(".fq-thread > li[data-cal]")];
  if (cal && steps.length && hasIO) {
    const say = cal.querySelector(".fq-cal__say");
    const lines = [
      "Nothing checked yet. Maria wants the earliest delivery at Knoxville.",
      "Load L-20413. The customer's window is December 9 to 10, and the dock books by portal, 07:00 to 15:00.",
      "The truck gets in Tuesday at 16:00, after the dock closes. 16 open slots are left, the earliest Wednesday at 07:00.",
      "Portal error, HTTP 503, twice on Wednesday 07:00. Nothing booked.",
      "Booked by email instead. Confirmation KNX-DC-AF76B.",
      "Booked by email, confirmation KNX-DC-AF76B. The reply goes to Maria.",
    ];
    let cur = -1;
    const set = (n) => {
      if (n === cur) return;
      cur = n;
      cal.dataset.state = n;
      for (let k = 1; k <= 5; k++) cal.classList.toggle("is-s" + k, k <= n);
      if (say.textContent !== lines[n]) say.textContent = lines[n];
      steps.forEach((s) => s.classList.toggle("is-now", +s.dataset.cal === n));
    };
    set(0);
    const seen = new Set();
    const io = new IntersectionObserver((es) => {
      es.forEach((e) => { if (e.isIntersecting) seen.add(e.target); else seen.delete(e.target); });
      if (!seen.size) {
        // above the thread: the start; below it: the finished booking
        if (steps[steps.length - 1].getBoundingClientRect().bottom < innerHeight * 0.5) set(5);
        else if (steps[0].getBoundingClientRect().top > innerHeight * 0.5) set(0);
        return;
      }
      set(Math.max(...[...seen].map((s) => +s.dataset.cal)));
    }, { rootMargin: "-38% 0px -50% 0px" });
    steps.forEach((s) => io.observe(s));
  }

  // Charleston, December 9: pick an hour and read what it holds.
  const day = document.querySelector(".fq-day");
  if (day) {
    const btns = [...day.querySelectorAll(".fq-hr")];
    const t = day.querySelector(".fq-day__say b"), s = day.querySelector(".fq-day__say span");
    const pick = (b) => {
      const h = +b.dataset.h;
      btns.forEach((x) => x.setAttribute("aria-pressed", String(x === b)));
      t.textContent = String(h).padStart(2, "0") + ":00";
      s.textContent = h === 10
        ? "Open, the only free hour all day. L-20421 and L-20422 both need it, so the agent booked neither and handed both to a coordinator to choose."
        : "Taken. Booked before these emails arrived.";
      day.classList.toggle("is-open", h === 10);
    };
    btns.forEach((b) => b.addEventListener("click", () => { day.classList.add("is-touched"); pick(b); }));
    pick(btns.find((b) => b.dataset.h === "10"));
    // the first time it's seen, walk from the opening hour to the open one
    if (!still && hasIO) {
      const io = new IntersectionObserver((es) => {
        if (!es[0].isIntersecting) return;
        io.disconnect();
        btns.slice(0, 4).forEach((b, i) => setTimeout(() => { if (!day.classList.contains("is-touched")) pick(b); }, 300 + i * 450));
      }, { threshold: 0.6 });
      io.observe(day);
    }
  }

  // messages and figures arrive as they reach the screen
  if (!still && hasIO) {
    const els = document.querySelectorAll(".fq-rv");
    const io = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { e.target.classList.add("is-in"); io.unobserve(e.target); } }), { rootMargin: "0px 0px -10% 0px" });
    els.forEach((el) => { el.classList.add("is-pre"); io.observe(el); });
    // the gate's squares fill thread by thread
    const g = document.querySelector(".fq-gate");
    if (g) { g.classList.add("is-armed"); const gi = new IntersectionObserver((es) => { if (es[0].isIntersecting) { g.classList.add("is-go"); gi.disconnect(); } }, { threshold: 0.4 }); gi.observe(g); }
  }
})();
