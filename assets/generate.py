#!/usr/bin/env python3
"""Regenerates the README artwork (SVG, dark and light).

    python3 assets/generate.py

With a captured scan output, it also renders the terminal GIF (needs Pillow and a monospace font):

    python3 assets/generate.py --scan-output scan.txt
"""
import sys
from pathlib import Path
from xml.sax.saxutils import escape

OUT = Path(__file__).resolve().parent
W = 840
SANS = "'Segoe UI', -apple-system, 'Helvetica Neue', Arial, sans-serif"
MONO = "ui-monospace, 'SF Mono', Menlo, Consolas, 'Courier New', monospace"

THEMES = {
    "dark": dict(bg="#0b1117", card="#111a23", line="#223140", text="#e6edf3", muted="#8b9cad",
                 mint="#34d399", amber="#fbbf24", red="#f87171", blue="#60a5fa"),
    "light": dict(bg="#f6faf8", card="#ffffff", line="#d5e2dc", text="#0f1c17", muted="#54665e",
                  mint="#047857", amber="#b45309", red="#c62828", blue="#1d4ed8"),
}


def svg(h, body, t, w=W, label="", frame=True):
    bg = (f'<rect x="0.5" y="0.5" width="{w-1}" height="{h-1}" rx="14" fill="{t["bg"]}" stroke="{t["line"]}"/>'
          if frame else "")
    return (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {w} {h}" width="{w}" height="{h}" '
            f'role="img" aria-label="{escape(label)}">{bg}{body}</svg>\n')


def text(x, y, s, size, fill, weight=400, font=SANS, anchor="start", extra=""):
    return (f'<text x="{x}" y="{y}" font-family="{font}" font-size="{size}" font-weight="{weight}" '
            f'fill="{fill}" text-anchor="{anchor}" {extra}>{escape(s)}</text>')


def shield(x, y, s, t):
    """The logo: a shield holding a small git branch."""
    return (f'<g transform="translate({x} {y}) scale({s})">'
            f'<path d="M50 4 L92 20 V52 C92 78 74 95 50 104 C26 95 8 78 8 52 V20 Z" fill="{t["card"]}" '
            f'stroke="{t["mint"]}" stroke-width="5" stroke-linejoin="round"/>'
            f'<path d="M36 30 V78 M36 64 C36 50 66 56 66 42" fill="none" stroke="{t["text"]}" stroke-width="5" '
            f'stroke-linecap="round"/>'
            f'<circle cx="36" cy="30" r="8" fill="{t["mint"]}"/><circle cx="36" cy="78" r="8" fill="{t["mint"]}"/>'
            f'<circle cx="66" cy="38" r="8" fill="{t["mint"]}"/></g>')


def logo(t):
    return svg(108, shield(0, 0, 1, t), t, w=100, label="polinrider-guard logo", frame=False)


def banner(t):
    b = [f'<defs><pattern id="g" width="28" height="28" patternUnits="userSpaceOnUse">'
         f'<path d="M28 0H0V28" fill="none" stroke="{t["line"]}" stroke-width="1" opacity="0.5"/></pattern>'
         f'<linearGradient id="beam" x1="0" x2="1"><stop offset="0" stop-color="{t["mint"]}" stop-opacity="0"/>'
         f'<stop offset="1" stop-color="{t["mint"]}" stop-opacity="0.22"/></linearGradient>'
         f'<clipPath id="c"><rect width="{W}" height="280" rx="14"/></clipPath></defs>',
         '<g clip-path="url(#c)">', f'<rect width="{W}" height="280" fill="url(#g)"/>',
         '<rect x="-160" y="0" width="160" height="280" fill="url(#beam)">'
         '<animate attributeName="x" values="-160;840" dur="6s" repeatCount="indefinite"/></rect>', '</g>',
         shield(44, 58, 0.78, t),
         text(142, 108, "polinrider-guard", 46, t["text"], 800, extra='letter-spacing="-1.5"'),
         text(144, 138, "Find, trace and clean PolinRider supply-chain malware", 17, t["muted"])]
    for i, (label, col) in enumerate([("scan", "mint"), ("trace", "blue"), ("clean", "amber")]):
        x = 144 + i * 92
        b.append(f'<rect x="{x}" y="156" width="80" height="28" rx="14" fill="none" stroke="{t[col]}"/>')
        b.append(text(x + 40, 175, label, 13, t[col], 600, MONO, "middle"))
    # git branch: one commit is infected, then gets cleaned
    b.append(f'<path d="M44 236 H796" stroke="{t["line"]}" stroke-width="3"/>')
    b.append(f'<path d="M300 236 C330 236 330 212 360 212 H470 C500 212 500 236 530 236" fill="none" '
             f'stroke="{t["line"]}" stroke-width="3"/>')
    for cx in (80, 190, 300, 530, 640, 750):
        b.append(f'<circle cx="{cx}" cy="236" r="7" fill="{t["bg"]}" stroke="{t["mint"]}" stroke-width="3"/>')
    b.append(f'<circle cx="415" cy="212" r="8" fill="{t["red"]}">'
             f'<animate attributeName="fill" values="{t["red"]};{t["red"]};{t["mint"]};{t["mint"]}" '
             f'keyTimes="0;0.45;0.55;1" dur="6s" repeatCount="indefinite"/></circle>')
    b.append(f'<circle cx="415" cy="212" r="8" fill="none" stroke="{t["red"]}" stroke-width="2">'
             f'<animate attributeName="r" values="8;20;8" dur="2s" repeatCount="indefinite"/>'
             f'<animate attributeName="opacity" values="0.8;0;0" dur="6s" repeatCount="indefinite"/></circle>')
    b.append(text(80, 260, "every branch", 11, t["muted"], font=MONO, anchor="middle"))
    b.append(text(750, 260, "never a force-push", 11, t["muted"], font=MONO, anchor="middle"))
    return svg(280, "".join(b), t, label="polinrider-guard: find, trace and clean PolinRider malware")


def divider(t):
    body = (f'<defs><linearGradient id="d" x1="0" x2="1"><stop offset="0" stop-color="{t["mint"]}" stop-opacity="0"/>'
            f'<stop offset="0.5" stop-color="{t["mint"]}"/><stop offset="1" stop-color="{t["mint"]}" stop-opacity="0"/>'
            f'</linearGradient></defs><rect x="0" y="9" width="{W}" height="1" fill="{t["line"]}"/>'
            f'<rect x="-200" y="8" width="200" height="3" fill="url(#d)">'
            f'<animate attributeName="x" values="-200;840" dur="5s" repeatCount="indefinite"/></rect>')
    return svg(20, body, t, frame=False)


def card(x, y, w, h, col, title, lines, t):
    out = [f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="12" fill="{t["card"]}" stroke="{t["line"]}"/>',
           f'<rect x="{x+18}" y="{y+18}" width="28" height="4" rx="2" fill="{t[col]}"/>',
           text(x + 18, y + 48, title, 17, t["text"], 700)]
    out += [text(x + 18, y + 72 + i * 19, s, 13, t["muted"]) for i, s in enumerate(lines)]
    return "".join(out)


def features(t):
    items = [("mint", "Scan", ["Every branch of every repo you", "can reach, plus a history search"]),
             ("blue", "Trace", ["Who force-pushed what,", "and when"]),
             ("amber", "Clean", ["One commit per branch,", "never a force-push, with undo"]),
             ("red", "Check this computer", ["Read-only look for processes,", "startup items and dropper files"]),
             ("amber", "Start fresh", ["node-reset removes project", "node_modules (dry run first)"]),
             ("mint", "Stays local", ["Uses your gh login.", "No telemetry"])]
    body = "".join(card(16 + (i % 3) * 272, 16 + (i // 3) * 132, 264, 120, c, n, ls, t)
                   for i, (c, n, ls) in enumerate(items))
    return svg(280, body, t, label="Features: scan, trace, clean, check this computer, start fresh, stays local")


def box(x, y, w, h, col, title, sub, t):
    return (f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="10" fill="{t["card"]}" stroke="{t[col]}"/>'
            + text(x + w / 2, y + 25, title, 14, t["text"], 700, anchor="middle")
            + text(x + w / 2, y + 44, sub, 11, t["muted"], font=MONO, anchor="middle"))


def wire(d, t):
    return (f'<path d="{d}" fill="none" stroke="{t["muted"]}" stroke-width="1.5" stroke-dasharray="5 5">'
            f'<animate attributeName="stroke-dashoffset" values="20;0" dur="1s" repeatCount="indefinite"/></path>')


def architecture(t):
    b = [text(24, 32, "REPOSITORIES", 11, t["mint"], 700, MONO),
         wire("M194 76 H228", t), wire("M398 76 H432", t), wire("M602 76 H636", t),
         wire("M721 106 V150", t), wire("M313 106 V150", t), wire("M313 210 V240", t),
         box(24, 46, 170, 60, "line", "gh login", "gh auth token", t),
         box(228, 46, 170, 60, "blue", "Local mirrors", "git clone --bare", t),
         box(432, 46, 170, 60, "mint", "Scanner rules", "reads git objects", t),
         box(636, 46, 170, 60, "blue", "Attribution", "history + activity API", t),
         box(636, 150, 170, 60, "mint", "Report", "HTML / MD / JSON", t),
         box(228, 150, 170, 60, "amber", "Clean plan", "dry run by default", t),
         box(228, 240, 170, 60, "amber", "GitHub write", "--apply, no force", t),
         text(24, 342, "THIS COMPUTER", 11, t["red"], 700, MONO),
         wire("M194 386 H228", t), wire("M398 386 H432", t),
         box(24, 356, 170, 60, "line", "Files + processes", "read only", t),
         box(228, 356, 170, 60, "red", "host checks", "polinrider-guard host", t),
         box(432, 356, 170, 60, "mint", "Verdict", "printed or --json", t),
         text(432, 186, "Scanned code is never", 13, t["muted"]),
         text(432, 205, "checked out or executed.", 13, t["muted"])]
    return svg(436, "".join(b), t, label="Architecture: gh login, local mirrors, scanner rules, attribution, "
               "report, clean plan, GitHub write, and a separate read-only computer check")


def steps(t):
    items = [("1", "doctor", "check your setup"), ("2", "report", "scan your repos"),
             ("3", "clean", "preview the fix"), ("4", "clean --apply", "commit it")]
    b = [f'<path d="M105 48 H735" stroke="{t["line"]}" stroke-width="3"/>',
         f'<circle r="5" cy="48" fill="{t["mint"]}"><animate attributeName="cx" values="105;735" dur="5s" '
         f'repeatCount="indefinite"/></circle>']
    for i, (n, cmd, what) in enumerate(items):
        x = 105 + i * 210
        b.append(f'<circle cx="{x}" cy="48" r="18" fill="{t["card"]}" stroke="{t["mint"]}" stroke-width="2"/>')
        b.append(text(x, 53, n, 14, t["mint"], 700, MONO, "middle"))
        b.append(text(x, 94, cmd, 15, t["text"], 700, MONO, "middle"))
        b.append(text(x, 116, what, 13, t["muted"], anchor="middle"))
    return svg(136, "".join(b), t, label="Workflow: doctor, report, clean preview, clean --apply")


def stack(t):
    items = [("TS", "TypeScript", "source", "blue"), ("20+", "Node.js", "runtime", "mint"),
             ("git", "git", "mirrors", "red"), ("gh", "GitHub CLI", "sign-in", "amber"),
             ("vi", "Vitest", "tests", "mint"), ("CI", "GitHub Actions", "3 systems", "blue")]
    b = []
    for i, (mark, name, role, col) in enumerate(items):
        x = 16 + i * 136
        b.append(f'<rect x="{x}" y="16" width="128" height="112" rx="12" fill="{t["card"]}" stroke="{t["line"]}"/>')
        b.append(f'<rect x="{x+42}" y="30" width="44" height="44" rx="10" fill="none" stroke="{t[col]}" stroke-width="2"/>')
        b.append(text(x + 64, 58, mark, 15, t[col], 800, MONO, "middle"))
        b.append(text(x + 64, 98, name, 13, t["text"], 700, anchor="middle"))
        b.append(text(x + 64, 116, role, 11, t["muted"], anchor="middle"))
    return svg(144, "".join(b), t, label="Built with TypeScript, Node.js, git, GitHub CLI, Vitest and GitHub Actions")


def terminal_gif(scan_output):
    from PIL import Image, ImageDraw, ImageFont
    font = None
    for p in ("/System/Library/Fonts/Menlo.ttc", "/usr/share/fonts/truetype/dejavu/DejaVuSansMono.ttf",
              "C:/Windows/Fonts/consola.ttf"):
        if Path(p).exists():
            font = ImageFont.truetype(p, 14)
            break
    if font is None:
        sys.exit("no monospace font found")
    t = THEMES["dark"]
    lines = [l[:92] for l in Path(scan_output).read_text().rstrip().split("\n")]
    cmd = "$ polinrider-guard scan ."
    w, lh, top, rows = 840, 19, 46, 24
    h = top + rows * lh + 14

    def frame(shown):
        im = Image.new("RGB", (w, h), t["bg"])
        d = ImageDraw.Draw(im)
        d.rectangle([0, 0, w, 30], fill=t["card"])
        for i, c in enumerate((t["red"], t["amber"], t["mint"])):
            d.ellipse([14 + i * 20, 10, 24 + i * 20, 20], fill=c)
        d.text((w / 2, 15), "sample project with inert stand-in files", font=font, fill=t["muted"], anchor="mm")
        for i, line in enumerate(shown[-rows:]):
            col = (t["red"] if line.startswith("[HIGH]") else t["amber"] if line.startswith("[MEDIUM]")
                   else t["mint"] if line.startswith("$") else t["text"] if "finding(s)" in line else t["muted"])
            d.text((18, top + i * lh), line, font=font, fill=col)
        return im

    frames, times = [], []
    for n in range(2, len(cmd) + 1, 2):
        frames.append(frame([cmd[:n]])); times.append(70)
    frames.append(frame([cmd])); times.append(500)
    shown = [cmd, ""]
    for line in lines:
        shown.append(line)
        if line.startswith("         first added") or "finding(s)" in line or not line:
            frames.append(frame(shown)); times.append(650)
    times[-1] = 5000
    frames[0].save(OUT / "demo-scan.gif", save_all=True, append_images=frames[1:], duration=times, loop=0,
                   optimize=True)


def main():
    for name, fn in [("banner", banner), ("logo", logo), ("divider", divider), ("features", features),
                     ("architecture", architecture), ("steps", steps), ("stack", stack)]:
        for theme, t in THEMES.items():
            (OUT / f"{name}-{theme}.svg").write_text(fn(t), encoding="utf-8")
    if "--scan-output" in sys.argv:
        terminal_gif(sys.argv[sys.argv.index("--scan-output") + 1])


if __name__ == "__main__":
    main()
