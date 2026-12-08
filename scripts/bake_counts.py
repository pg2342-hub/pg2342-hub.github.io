"""Write the live commit and build counts into the HTML, so the page is right before site.js runs.

site.js redraws the About wall, its caption and the homepage's mini wall from the Worker's
/commits feed. When that call doesn't land (a blocker, a slow network, before the script runs)
the page shows whatever is baked in here. The daily routine runs this after build_index.py.

    python3 scripts/bake_counts.py          # rewrites about/index.html and index.html in place
"""
import html
import json
import re
import sys
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
FEED = "https://pranavgudise-live.pg2342.workers.dev/commits"
ORDER = ["agents", "evals", "go-live-gates", "rollout-readiness", "other"]
LABEL = {
    "agents": "Agents and tools",
    "evals": "Evals",
    "go-live-gates": "Go-live gates",
    "rollout-readiness": "Rollout checks",
    "other": "This site, the profile and builds not listed here",
}
CELLS = 108  # squares in the homepage's mini wall, same as site.js


def sub1(pattern: str, repl, text: str, what: str) -> str:
    out, n = re.subn(pattern, repl, text, count=1, flags=re.S)
    if n != 1:
        sys.exit(f"bake_counts: could not find {what}")
    return out


def sub_opt(pattern: str, repl, text: str) -> str:
    """Like sub1, for parts a page may no longer have (the About wall and its key were retired 2026-12-08)."""
    return re.sub(pattern, repl, text, count=1, flags=re.S)


def main() -> int:
    req = urllib.request.Request(FEED, headers={"User-Agent": "site-build"})
    d = json.load(urllib.request.urlopen(req, timeout=30))
    if not d.get("repos") or not d.get("total"):
        sys.exit("bake_counts: the feed came back empty; leaving the pages alone")

    src = (ROOT / "work/index.js").read_text()
    builds = json.loads(src[src.index("{"): src.rindex("}") + 1])["builds"]
    kind = {b["repo"]: b["cat"] for b in builds}
    name = {b["repo"]: b["name"] for b in builds}

    by = {k: [] for k in ORDER}
    for r in d["repos"]:
        by[kind.get(r["name"]) if kind.get(r["name"]) in by else "other"].append(r)
    sums = {k: sum(r["commits"] for r in by[k]) for k in ORDER}
    total, repos = d["total"], len(d["repos"])
    label = f"{total} commits: " + ", ".join(f"{LABEL[k]} {sums[k]}" for k in ORDER) + "."

    # About: caption, key, and one square per commit
    p = ROOT / "about/index.html"
    a = p.read_text()
    a = sub_opt(r'(data-commits="total">)\d+', rf"\g<1>{total}", a)
    a = sub_opt(r'(data-commits="repos">)\d+', rf"\g<1>{repos}", a)
    a = sub_opt(r'(data-count="total">)\d+', rf"\g<1>{len(builds)}", a)
    for k in ORDER:
        a = sub_opt(rf'(data-commits-kind="{k}">)\d+', rf"\g<1>{sums[k]}", a)
    squares = "".join(
        f'<i data-k="{k}" title="{html.escape(name.get(r["name"], r["name"]), quote=True)}"></i>' * r["commits"]
        for k in ORDER for r in sorted(by[k], key=lambda r: -r["commits"])
    )
    a = sub_opt(r'<div class="wall" role="img" aria-label="[^"]*">.*?</div>',
                lambda _: f'<div class="wall" role="img" aria-label="{html.escape(label, quote=True)}">{squares}</div>', a)
    p.write_text(a)

    # Homepage: the mini wall and its number
    seq = [k for k in ORDER for _ in range(round(sums[k] / total * CELLS))]
    seq = (seq + ["other"] * CELLS)[:CELLS]
    p = ROOT / "index.html"
    h = p.read_text()
    h = sub1(r'(class="hx__commits" href="about/" aria-label=")\d+', rf"\g<1>{total}", h, "the homepage label")
    h = sub1(r'(<span class="wall wall--mini" aria-hidden="true">).*?(</span>)',
             lambda m: m.group(1) + "".join(f'<i data-k="{k}"></i>' for k in seq) + m.group(2), h, "the mini wall")
    h = sub1(r'(<b data-commits="total">)\d+', rf"\g<1>{total}", h, "the homepage total")
    p.write_text(h)

    print(f"{total} commits across {repos} repos; {len(builds)} builds; " + ", ".join(f"{k} {sums[k]}" for k in ORDER))
    return 0


if __name__ == "__main__":
    sys.exit(main())
