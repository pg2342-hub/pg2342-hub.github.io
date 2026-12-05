// Flagship tiles: a slow liquid gradient drawn on the GPU behind each build's screen.
// Colours come from the tile's --g0..--g5 CSS variables. Rendered small and scaled up (a soft
// gradient loses nothing), paused off screen, and still for visitors who ask for reduced motion.
(() => {
  const tiles = document.querySelectorAll(".ft__pic.flow:not(.fl-curtain)");
  if (!tiles.length) return;
  const still = matchMedia("(prefers-reduced-motion: reduce)").matches;

  const VS = "attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}";
  const FS = `precision mediump float;
uniform vec2 res;uniform float t;uniform float seed;uniform vec3 c[6];
void main(){
  float a=res.x/res.y;
  vec2 uv=gl_FragCoord.xy/res;uv.x*=a;
  vec2 q=uv+0.12*vec2(sin(uv.y*2.7+t*0.31+seed),cos(uv.x*2.3-t*0.27+seed*1.3));
  q+=0.05*vec2(sin(q.y*5.1-t*0.23),cos(q.x*4.4+t*0.19));
  vec3 col=vec3(0.);float ws=0.;
  for(int i=0;i<6;i++){
    float f=float(i);
    vec2 ctr=vec2(a*(0.5+0.42*sin(t*(0.13+0.031*f)+f*1.9+seed)),0.5+0.42*cos(t*(0.11+0.027*f)+f*2.4+seed*0.7));
    float d=length(q-ctr);
    float w=exp(-d*d*(i==0?2.2:6.5));w*=w;
    col+=c[i]*w;ws+=w;
  }
  gl_FragColor=vec4(col/(ws+1e-4),1.);
}`;

  const hex = (s) => {
    s = s.trim().replace("#", "");
    if (s.length === 3) s = [...s].map((x) => x + x).join("");
    const n = parseInt(s, 16);
    return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
  };

  const live = [];
  tiles.forEach((tile, idx) => {
    const cv = document.createElement("canvas");
    cv.className = "flow__cv";
    cv.setAttribute("aria-hidden", "true");
    const gl = cv.getContext("webgl", { antialias: false, alpha: false, preserveDrawingBuffer: false, powerPreference: "low-power" });
    if (!gl) return;
    const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); return s; };
    const pr = gl.createProgram();
    gl.attachShader(pr, sh(gl.VERTEX_SHADER, VS));
    gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, FS));
    gl.linkProgram(pr);
    if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) return;
    gl.useProgram(pr);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(pr, "p");
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    const cs = getComputedStyle(tile);
    const cols = [0, 1, 2, 3, 4, 5].flatMap((i) => hex(cs.getPropertyValue(`--g${i}`) || "#888"));
    gl.uniform3fv(gl.getUniformLocation(pr, "c"), new Float32Array(cols));
    gl.uniform1f(gl.getUniformLocation(pr, "seed"), idx * 2.17 + 0.5);
    const uRes = gl.getUniformLocation(pr, "res"), uT = gl.getUniformLocation(pr, "t");

    tile.prepend(cv);
    tile.classList.add("has-gl");
    const st = { tile, cv, gl, uRes, uT, on: false, t0: idx * 37 };
    const size = () => {
      const r = tile.getBoundingClientRect();
      cv.width = Math.max(32, Math.round(r.width / 5));
      cv.height = Math.max(32, Math.round(r.height / 5));
      gl.viewport(0, 0, cv.width, cv.height);
      gl.uniform2f(uRes, cv.width, cv.height);
    };
    size();
    new ResizeObserver(() => { size(); draw(st, performance.now()); }).observe(tile);
    live.push(st);
  });
  if (!live.length) return;

  function draw(st, now) {
    st.gl.uniform1f(st.uT, st.t0 + (still ? 0 : now / 1000) * 0.3);
    st.gl.drawArrays(st.gl.TRIANGLE_STRIP, 0, 4);
  }
  live.forEach((st) => draw(st, 0));
  if (still) return;

  const io = new IntersectionObserver((es) => es.forEach((e) => {
    const st = live.find((s) => s.tile === e.target);
    if (st) st.on = e.isIntersecting;
  }));
  live.forEach((st) => io.observe(st.tile));
  const loop = (now) => {
    if (!document.hidden) live.forEach((st) => st.on && draw(st, now));
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
})();

// Flagship stories: each .mo plays its scenes on a loop. A scene shows between data-from and data-to
// (seconds); anything with data-at switches on at that second. Runs only while on screen.
(() => {
  const stories = [...document.querySelectorAll(".mo")];
  if (!stories.length) return;
  const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const set = (mo, t) => {
    mo.querySelectorAll(".mo__scene").forEach((sc) => {
      const from = +sc.dataset.from, to = +sc.dataset.to;
      sc.classList.toggle("is-on", t >= from && t < to);
      sc.classList.toggle("is-off", t >= to);
    });
    mo.querySelectorAll("[data-at]").forEach((el) => el.classList.toggle("is-on", t >= +el.dataset.at));
  };
  if (still) { stories.forEach((mo) => set(mo, +mo.dataset.still || 9.5)); return; }
  const st = stories.map((mo) => ({ mo, len: +mo.dataset.mo || 10, t: 0, on: false }));
  // A story can be held and stepped from outside (cs.js's play controls): mo.__story.t, .held, and .set(t).
  st.forEach((s) => { s.held = false; s.set = (t) => { s.t = t; set(s.mo, t); }; s.mo.__story = s; });
  const io = new IntersectionObserver((es) => es.forEach((e) => { const s = st.find((x) => x.mo === e.target); if (s) s.on = e.isIntersecting; }), { threshold: 0.25 });
  st.forEach((s) => io.observe(s.mo));
  let last = performance.now();
  const loop = (now) => {
    const dt = Math.min(0.1, (now - last) / 1000); last = now;
    if (!document.hidden) st.forEach((s) => { if (!s.on || s.held) return; s.t = (s.t + dt) % s.len; set(s.mo, s.t); });
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
})();

// In-page pieces (.once): anything with data-at switches on at that second, played once when the piece
// is first a third on screen, then held.
(() => {
  const els = [...document.querySelectorAll(".once")];
  if (!els.length) return;
  const all = (el) => el.querySelectorAll("[data-at]").forEach((x) => x.classList.add("is-on"));
  if (matchMedia("(prefers-reduced-motion: reduce)").matches || !("IntersectionObserver" in window)) { els.forEach(all); return; }
  const io = new IntersectionObserver((es) => es.forEach((e) => {
    if (!e.isIntersecting) return;
    io.unobserve(e.target);
    e.target.querySelectorAll("[data-at]").forEach((x) => setTimeout(() => x.classList.add("is-on"), +x.dataset.at * 1000));
  }), { threshold: 0.33 });
  els.forEach((el) => io.observe(el));
})();
