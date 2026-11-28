#!/usr/bin/env python3
"""Procedural dragon letters: each letter's skeleton becomes a dragon.

GUI:   python dragon_letters.py
SVG:   python dragon_letters.py --svg out.svg --text "HELLO" --seed 7
No third-party dependencies (tkinter only).
"""
import argparse
import colorsys
import math
import random

BG = "#14110f"

# Letter skeletons: lists of strokes, points in a 0..1 box (y down).
# Each stroke becomes one dragon (tail at one end, head at the other).
LETTERS = {
    "A": [[(0, 1), (0.5, 0), (1, 1)], [(0.2, 0.65), (0.8, 0.65)]],
    "B": [[(0, 1), (0, 0), (0.65, 0), (0.92, 0.24), (0.65, 0.5), (0, 0.5)],
          [(0.65, 0.5), (1, 0.75), (0.65, 1), (0, 1)]],
    "C": [[(1, 0.15), (0.7, 0), (0.3, 0), (0, 0.3), (0, 0.7), (0.3, 1), (0.7, 1), (1, 0.85)]],
    "D": [[(0, 0), (0, 1)],
          [(0.05, 0), (0.55, 0), (1, 0.3), (1, 0.7), (0.55, 1), (0.05, 1)]],
    "E": [[(1, 0), (0, 0), (0, 1), (1, 1)], [(0, 0.5), (0.75, 0.5)]],
    "F": [[(1, 0), (0, 0), (0, 1)], [(0, 0.5), (0.75, 0.5)]],
    "G": [[(1, 0.15), (0.7, 0), (0.3, 0), (0, 0.3), (0, 0.7), (0.3, 1), (0.7, 1),
           (1, 0.75), (1, 0.55), (0.55, 0.55)]],
    "H": [[(0, 0), (0, 1)], [(1, 0), (1, 1)], [(0, 0.5), (1, 0.5)]],
    "I": [[(0.5, 0), (0.5, 1)]],
    "J": [[(1, 0), (1, 0.7), (0.7, 1), (0.3, 1), (0, 0.75)]],
    "K": [[(0, 0), (0, 1)], [(1, 0), (0.05, 0.55), (1, 1)]],
    "L": [[(0, 0), (0, 1), (1, 1)]],
    "M": [[(0, 1), (0, 0), (0.5, 0.6), (1, 0), (1, 1)]],
    "N": [[(0, 1), (0, 0), (1, 1), (1, 0)]],
    "O": [[(0.62, 0.03), (0.85, 0.15), (1, 0.5), (0.85, 0.85), (0.5, 1),
           (0.15, 0.85), (0, 0.5), (0.15, 0.15), (0.3, 0.02)]],
    "P": [[(0, 1), (0, 0), (0.7, 0), (1, 0.25), (0.7, 0.55), (0, 0.55)]],
    "Q": [[(0.62, 0.03), (0.85, 0.15), (1, 0.5), (0.85, 0.85), (0.5, 1),
           (0.15, 0.85), (0, 0.5), (0.15, 0.15), (0.3, 0.02)],
          [(0.6, 0.7), (1, 1.05)]],
    "R": [[(0, 1), (0, 0), (0.7, 0), (1, 0.25), (0.7, 0.55), (0, 0.55)],
          [(0.45, 0.55), (1, 1)]],
    "S": [[(1, 0.15), (0.7, 0), (0.3, 0), (0, 0.2), (0.3, 0.48), (0.7, 0.55),
           (1, 0.78), (0.7, 1), (0.3, 1), (0, 0.85)]],
    "T": [[(0, 0), (1, 0)], [(0.5, 0), (0.5, 1)]],
    "U": [[(0, 0), (0, 0.7), (0.3, 1), (0.7, 1), (1, 0.7), (1, 0)]],
    "V": [[(0, 0), (0.5, 1), (1, 0)]],
    "W": [[(0, 0), (0.25, 1), (0.5, 0.35), (0.75, 1), (1, 0)]],
    "X": [[(0, 0), (1, 1)], [(1, 0), (0, 1)]],
    "Y": [[(0, 0), (0.5, 0.5), (1, 0)], [(0.5, 0.5), (0.5, 1)]],
    "Z": [[(0, 0), (1, 0), (0, 1), (1, 1)]],
}
WIDTH = {"I": 0.25, "J": 0.6, "L": 0.7, "M": 1.1, "W": 1.2, " ": 0.5}


def hexcol(h, s, v):
    r, g, b = colorsys.hsv_to_rgb(h % 1.0, s, v)
    return "#%02x%02x%02x" % (int(r * 255), int(g * 255), int(b * 255))


def chaikin(pts, n=3):
    """Corner-cutting: turns a polyline into a smooth curve (ends preserved)."""
    for _ in range(n):
        new = [pts[0]]
        for p, q in zip(pts, pts[1:]):
            new.append((0.75 * p[0] + 0.25 * q[0], 0.75 * p[1] + 0.25 * q[1]))
            new.append((0.25 * p[0] + 0.75 * q[0], 0.25 * p[1] + 0.75 * q[1]))
        new.append(pts[-1])
        pts = new
    return pts


def resample(pts, step):
    """Evenly spaced points along a polyline."""
    cum = [0.0]
    for a, b in zip(pts, pts[1:]):
        cum.append(cum[-1] + math.dist(a, b))
    total = cum[-1]
    n = max(int(total / step), 6)
    out, j = [], 0
    for k in range(n + 1):
        s = total * k / n
        while j < len(cum) - 2 and cum[j + 1] < s:
            j += 1
        f = (s - cum[j]) / ((cum[j + 1] - cum[j]) or 1)
        a, b = pts[j], pts[j + 1]
        out.append((a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f))
    return out


def profile(t):
    """Body thickness along the dragon: pointed tail -> full body -> neck."""
    if t < 0.45:
        v = (t / 0.45) ** 0.7
    elif t < 0.8:
        v = 1.0
    else:
        v = 1.0 - 0.4 * (t - 0.8) / 0.2
    return max(v, 0.04)


def build_head(p, d, h, pal):
    nx, ny = -d[1], d[0]

    def W(x, y):
        return (p[0] + d[0] * x * h + nx * y * h, p[1] + d[1] * x * h + ny * y * h)

    items = []
    for s in (-1, 1):  # horns
        items.append(("poly", [W(0.0, s * 0.45), W(-0.9, s * 1.15), W(0.55, s * 0.5)],
                      pal["spike"], pal["line"], 1.5))
    half = [(-0.2, 0.55), (0.5, 0.6), (1.1, 0.38), (1.7, 0.24)]
    skull = [W(x, -y) for x, y in half] + [W(1.85, 0)] + [W(x, y) for x, y in reversed(half)]
    items.append(("poly", skull, pal["body"], pal["line"], 2))
    for s in (-1, 1):
        ex, ey = W(0.6, s * 0.32)
        items.append(("oval", ex, ey, h * 0.13, "#ffd23a", pal["line"]))
        items.append(("oval", ex, ey, h * 0.06, "#000000", ""))
        nx_, ny_ = W(1.65, s * 0.1)
        items.append(("oval", nx_, ny_, h * 0.05, pal["line"], ""))
    return items


def build_dragon(path, rng, pal, unit, maxhw, step, wings):
    n = len(path)
    T = []
    for i in range(n):
        a, b = path[max(i - 1, 0)], path[min(i + 1, n - 1)]
        dx, dy = b[0] - a[0], b[1] - a[1]
        l = math.hypot(dx, dy) or 1
        T.append((dx / l, dy / l))
    N = [(-t[1], t[0]) for t in T]
    hw = [maxhw * profile(i / (n - 1)) for i in range(n)]

    def off(i, k):
        return (path[i][0] + N[i][0] * hw[i] * k, path[i][1] + N[i][1] * hw[i] * k)

    items = []

    # Wing (behind everything, on the +normal side)
    if wings and n >= 14:
        ia, ib = int(n * 0.3), int(n * 0.52)
        a, b = off(ia, 0.7), off(ib, 0.7)
        mid = ((a[0] + b[0]) / 2, (a[1] + b[1]) / 2)
        Lw = min(unit * 0.3, n * step * 0.5)
        nm, dm = N[(ia + ib) // 2], T[(ia + ib) // 2]

        def tip(base, out, fwd):
            return (base[0] + nm[0] * Lw * out + dm[0] * Lw * fwd,
                    base[1] + nm[1] * Lw * out + dm[1] * Lw * fwd)

        t1, t2, t3 = tip(a, 0.7, -0.9), tip(mid, 1.0, -0.15), tip(b, 0.6, 0.5)

        def scallop(p, q):
            m = ((p[0] + q[0]) / 2, (p[1] + q[1]) / 2)
            return (mid[0] + (m[0] - mid[0]) * 0.62, mid[1] + (m[1] - mid[1]) * 0.62)

        items.append(("poly", [a, t1, scallop(t1, t2), t2, scallop(t2, t3), t3, b],
                      pal["wing"], pal["line"], 2))
        for base, t in ((a, t1), (mid, t2), (b, t3)):
            items.append(("line", [base, t], pal["line"], 1.5))

    # Dorsal spikes (on the -normal side)
    for i in range(2, n - 3, 2):
        size = hw[i] * rng.uniform(0.7, 1.3) * 0.9
        e0 = (path[i][0] - N[i][0] * hw[i] * 0.7, path[i][1] - N[i][1] * hw[i] * 0.7)
        e1 = (path[i + 1][0] - N[i + 1][0] * hw[i + 1] * 0.7,
              path[i + 1][1] - N[i + 1][1] * hw[i + 1] * 0.7)
        mx = (path[i][0] + path[i + 1][0]) / 2 - N[i][0] * (hw[i] + size * 0.9) - T[i][0] * size * 0.7
        my = (path[i][1] + path[i + 1][1]) / 2 - N[i][1] * (hw[i] + size * 0.9) - T[i][1] * size * 0.7
        items.append(("poly", [e0, (mx, my), e1], pal["spike"], pal["line"], 1.5))

    # Body, belly stripe, belly plates
    left = [off(i, 1) for i in range(n)]
    right = [off(i, -1) for i in range(n)]
    items.append(("poly", left + right[::-1], pal["body"], pal["line"], 2))
    items.append(("poly", [off(i, 0.4) for i in range(n)] + [off(i, -0.4) for i in range(n)][::-1],
                  pal["belly"], "", 1))
    for i in range(1, n - 1, 2):
        items.append(("line", [off(i, 0.4), off(i, -0.4)], pal["line"], 1))

    items += build_head(path[-1], T[-1], maxhw * 1.15, pal)
    return items


def build_scene(text, seed, wings, W, H, wrap=False):
    words = [[c for c in w if c in LETTERS] for w in text.upper().split()]
    words = [w for w in words if w]
    if not words:
        return []
    gap = 0.45
    sp = WIDTH[" "] + 2 * gap  # space between words, in letter-box units

    def wwidth(w):
        return sum(WIDTH.get(c, 0.8) for c in w) + gap * (len(w) - 1)

    def lwidth(line):
        return sum(wwidth(w) for w in line) + sp * (len(line) - 1)

    def pack(maxw):
        lines, cur = [[]], 0
        for w in words:
            ww = wwidth(w)
            if not lines[-1]:
                lines[-1].append(w)
                cur = ww
            elif wrap and cur + sp + ww > maxw:
                lines.append([w])
                cur = ww
            else:
                lines[-1].append(w)
                cur += sp + ww
        return lines

    line_gap = 1.45  # line pitch as a multiple of letter height
    if wrap:
        unit = H * 0.6
        while True:  # shrink until the wrapped block fits the canvas
            lines = pack(W * 0.9 / unit)
            fits = (max(wwidth(w) for w in words) * unit <= W * 0.9
                    and ((len(lines) - 1) * line_gap + 1) * unit <= H * 0.9)
            if fits or unit < 10:
                break
            unit *= 0.93
    else:
        lines = pack(0)
        unit = min(H * 0.6, W * 0.9 / lwidth(lines[0]))

    pitch = unit * line_gap
    top = (H - ((len(lines) - 1) * pitch + unit)) / 2
    maxhw = unit * 0.065
    step = unit * 0.035
    base_hue = random.Random(seed).random()

    items, i = [], 0
    for li, line in enumerate(lines):
        x = (W - lwidth(line) * unit) / 2
        y0 = top + li * pitch
        for word in line:
            for c in word:
                w = WIDTH.get(c, 0.8)
                h = base_hue + 0.11 * i
                pal = {"body": hexcol(h, 0.7, 0.5), "line": hexcol(h, 0.8, 0.15),
                       "belly": hexcol(h + 0.04, 0.45, 0.85), "spike": hexcol(h + 0.08, 0.7, 0.95),
                       "wing": hexcol(h + 0.08, 0.55, 0.55)}
                for si, stroke in enumerate(LETTERS[c]):
                    rng = random.Random(f"{seed}-{i}-{si}")
                    pts = [(x + px * w * unit, y0 + py * unit) for px, py in stroke]
                    path = resample(chaikin(pts), step)
                    if rng.random() < 0.5:
                        path.reverse()
                    items += build_dragon(path, rng, pal, unit, maxhw, step, wings)
                x += (w + gap) * unit
                i += 1
            x += (WIDTH[" "] + gap) * unit
    return items


def export_svg(items, W, H, path):
    def ps(pts):
        return " ".join(f"{x:.1f},{y:.1f}" for x, y in pts)

    out = [f'<svg xmlns="http://www.w3.org/2000/svg" width="{W}" height="{H}" viewBox="0 0 {W} {H}">',
           f'<rect width="100%" height="100%" fill="{BG}"/>']
    for it in items:
        if it[0] == "poly":
            _, pts, fill, line, lw = it
            out.append(f'<polygon points="{ps(pts)}" fill="{fill}" stroke="{line or "none"}" '
                       f'stroke-width="{lw}" stroke-linejoin="round"/>')
        elif it[0] == "line":
            _, pts, col, lw = it
            out.append(f'<polyline points="{ps(pts)}" fill="none" stroke="{col}" '
                       f'stroke-width="{lw}" stroke-linecap="round"/>')
        else:
            _, cx, cy, r, fill, line = it
            out.append(f'<circle cx="{cx:.1f}" cy="{cy:.1f}" r="{r:.1f}" fill="{fill}" '
                       f'stroke="{line or "none"}"/>')
    out.append("</svg>")
    with open(path, "w") as f:
        f.write("\n".join(out))


def run_gui(text, seed, wings, wrap):
    import tkinter as tk
    from tkinter import filedialog

    root = tk.Tk()
    root.title("Dragon Letters")
    bar = tk.Frame(root)
    bar.pack(fill="x", padx=6, pady=6)

    text_var = tk.StringVar(value=text)
    seed_var = tk.IntVar(value=seed)
    wings_var = tk.BooleanVar(value=wings)
    wrap_var = tk.BooleanVar(value=wrap)
    tk.Entry(bar, textvariable=text_var, width=32, font=("TkDefaultFont", 14)).pack(side="left")
    canvas = tk.Canvas(root, width=1000, height=480, bg=BG, highlightthickness=0)
    state = {"job": None, "items": [], "size": (1000, 480)}

    def redraw(*_):
        W, H = canvas.winfo_width(), canvas.winfo_height()
        try:
            seed = seed_var.get()
        except tk.TclError:
            return
        items = build_scene(text_var.get(), seed, wings_var.get(), W, H, wrap_var.get())
        state["items"], state["size"] = items, (W, H)
        canvas.delete("all")
        for it in items:
            if it[0] == "poly":
                _, pts, fill, line, lw = it
                canvas.create_polygon([c for p in pts for c in p], fill=fill, outline=line,
                                      width=lw, joinstyle="round")
            elif it[0] == "line":
                _, pts, col, lw = it
                canvas.create_line([c for p in pts for c in p], fill=col, width=lw, capstyle="round")
            else:
                _, cx, cy, r, fill, line = it
                canvas.create_oval(cx - r, cy - r, cx + r, cy + r, fill=fill, outline=line)

    def schedule(*_):
        if state["job"]:
            root.after_cancel(state["job"])
        state["job"] = root.after(120, redraw)

    def reroll():
        seed_var.set(random.randint(0, 99999))
        redraw()

    def save():
        p = filedialog.asksaveasfilename(defaultextension=".svg", filetypes=[("SVG", "*.svg")])
        if p:
            export_svg(state["items"], *state["size"], p)

    tk.Button(bar, text="Reroll", command=reroll).pack(side="left", padx=6)
    tk.Label(bar, text="Seed").pack(side="left")
    tk.Spinbox(bar, from_=0, to=99999, textvariable=seed_var, width=7, command=redraw).pack(side="left")
    tk.Checkbutton(bar, text="Wings", variable=wings_var, command=redraw).pack(side="left", padx=6)
    tk.Checkbutton(bar, text="Wrap text", variable=wrap_var, command=redraw).pack(side="left", padx=6)
    tk.Button(bar, text="Export SVG", command=save).pack(side="right")
    canvas.pack(fill="both", expand=True)

    text_var.trace_add("write", schedule)
    canvas.bind("<Configure>", schedule)
    root.mainloop()


if __name__ == "__main__":
    ap = argparse.ArgumentParser(description="Procedural dragon letters")
    ap.add_argument("--text", default="DRAGON")
    ap.add_argument("--seed", type=int, default=1)
    ap.add_argument("--no-wings", action="store_true")
    ap.add_argument("--wrap", action="store_true", help="wrap long text onto multiple lines")
    ap.add_argument("--svg", help="export to this SVG file instead of opening the GUI")
    args = ap.parse_args()
    if args.svg:
        export_svg(build_scene(args.text, args.seed, not args.no_wings, 1200, 500, args.wrap), 1200, 500, args.svg)
        print("wrote", args.svg)
    else:
        run_gui(args.text, args.seed, not args.no_wings, args.wrap)
