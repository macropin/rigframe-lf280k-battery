#!/usr/bin/env python3
"""Lightweight smoke test runner for battery-compression.

Renders every part to a binary STL and checks: it rendered successfully, it has
some geometry (or, for the empty-expected case, that it does NOT), and — for the
single-solid parts in MANIFOLD_NAMES — that the STL is a closed manifold.

render_stl() / parse_stl_metrics() are trimmed from
../openscad-modular-box/tests/run.py; see that file for the fuller L1-L6 test
taxonomy (golden metrics, parameter assertions, BOM/export checks) this much
smaller project doesn't need.

Usage:
    OPENSCAD=openscad python3 tests/run.py
"""
import os
import struct
import subprocess
import sys
import tempfile
from collections import defaultdict

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
SRC = os.path.join(ROOT, "battery-assembly.scad")
BOX_SRC = os.path.join(ROOT, "pack-in-box.scad")

OPENSCAD = os.environ.get("OPENSCAD", "openscad")

# Renders expected to produce non-empty geometry: (name, src, [-D defines]).
RENDER_CASES = [
    ("end_plate",   SRC,     ['part="end_plate"']),
    ("cell",        SRC,     ['part="cell"']),
    ("assembled",   SRC,     ['part="assembled"']),
    ("exploded",    SRC,     ['part="exploded"']),
    ("pack_in_box", BOX_SRC, ['pack_part="assembled"']),
    ("pack_in_box_panels", BOX_SRC, ['pack_part="assembled"', 'show_side_panels=true']),
]

# Single-solid parts where a strict closed-manifold edge check is meaningful.
# (The multi-part assemblies are siblings, not a single CSG union, so a naive
# edge-pair check on them isn't meaningful — same distinction
# openscad-modular-box's own tests draw for its "assembled" configs.)
MANIFOLD_NAMES = {"end_plate", "cell"}

# Renders expected to produce EMPTY geometry: every rod must clear the cell
# footprint over the whole stack length, the frame's posts must clear the
# seated pack (caught a real ~8.85mm collision once), and the pack must seat
# in the pocketed plates without touching them (caught the end plates' rib
# grids punching into the pocket's end walls once — see pack-in-box.scad).
# hardwarnings is deliberately off here — OpenSCAD warns on an empty top-level
# object, and --hardwarnings would turn that expected warning into a hard
# failure.
EMPTY_CASES = [
    ("rod_clearance",    SRC,     ['part="rod_clearance"']),
    ("post_pack_clear",  BOX_SRC, ['pack_part="collision_check"']),
    ("pocket_fit",       BOX_SRC, ['pack_part="pocket_check"']),
]

# --- ANSI helpers ------------------------------------------------------------
_USE_COLOR = sys.stdout.isatty() and os.environ.get("NO_COLOR") is None
def _c(code, s): return f"\033[{code}m{s}\033[0m" if _USE_COLOR else s
def green(s): return _c("32", s)
def red(s):   return _c("31", s)
def dim(s):   return _c("2", s)
PASS = green("PASS")
FAIL = red("FAIL")

# --- OpenSCAD invocation + STL parsing ---------------------------------------

def render_stl(defines, src, hardwarnings=False):
    """Render a .scad file to a binary STL. Returns (rc, output, stl_path_or_None).

    Caller is responsible for deleting the returned path.
    """
    out_fd, out_path = tempfile.mkstemp(suffix=".stl")
    os.close(out_fd)
    cmd = [OPENSCAD]
    if hardwarnings:
        cmd.append("--hardwarnings")
    for d in defines:
        cmd += ["-D", d]
    cmd += ["--export-format", "binstl", "-o", out_path, src]
    proc = subprocess.run(cmd, capture_output=True, text=True)
    out = proc.stdout + proc.stderr
    if proc.returncode != 0 or os.path.getsize(out_path) == 0:
        if os.path.exists(out_path):
            os.remove(out_path)
        return proc.returncode, out, None
    return proc.returncode, out, out_path

def parse_stl_metrics(path):
    """Parse a binary STL and return {triangles, closed}."""
    with open(path, "rb") as f:
        data = f.read()
    if len(data) < 84:
        raise ValueError("STL too short to be valid")
    (ntri,) = struct.unpack_from("<I", data, 80)
    if len(data) != 84 + 50 * ntri:
        raise ValueError(
            f"not a binary STL (len {len(data)} != 84 + 50*{ntri}); "
            "expected --export-format binstl")
    rec = struct.Struct("<12fH")
    edges = defaultdict(int)
    off = 84
    for _ in range(ntri):
        vals = rec.unpack_from(data, off)
        off += 50
        v0, v1, v2 = vals[3:6], vals[6:9], vals[9:12]
        a = tuple(round(c, 4) for c in v0)
        b = tuple(round(c, 4) for c in v1)
        d = tuple(round(c, 4) for c in v2)
        for p, q in ((a, b), (b, d), (d, a)):
            edges[tuple(sorted((p, q)))] += 1
    closed = ntri > 0 and all(cnt == 2 for cnt in edges.values())
    return {"triangles": ntri, "closed": closed}

def _emit(out):
    if out.strip():
        print(dim("    " + out.strip().replace("\n", "\n    ")))

def run():
    ok = True
    print(dim("render — every part produces valid, manifold geometry"))
    for name, src, defines in RENDER_CASES:
        rc, out, path = render_stl(defines, src, hardwarnings=True)
        problems = []
        if path is None:
            problems.append(f"render failed (exit {rc})")
        else:
            try:
                m = parse_stl_metrics(path)
                if m["triangles"] == 0:
                    problems.append("empty geometry")
                if name in MANIFOLD_NAMES and not m["closed"]:
                    problems.append("not a closed manifold")
            except Exception as e:  # noqa: BLE001
                problems.append(f"STL parse error: {e}")
            finally:
                os.remove(path)
        if problems:
            ok = False
            print(f"  {FAIL} {name}: {', '.join(problems)}")
            _emit(out)
        else:
            print(f"  {PASS} {name}")

    print(dim("fit — no M6 rod intersects the cell footprint"))
    for name, src, defines in EMPTY_CASES:
        rc, out, path = render_stl(defines, src, hardwarnings=False)
        problems = []
        if path is None:
            # OpenSCAD exits non-zero and writes no STL for a genuinely empty top-
            # level object ("Current top level object is empty.") — that IS the
            # pass condition here. Any other non-zero exit is a real failure.
            if rc == 0 or "is empty" not in out:
                problems.append(f"render failed unexpectedly (exit {rc})")
        else:
            try:
                m = parse_stl_metrics(path)
                if m["triangles"] != 0:
                    problems.append(f"expected empty, got {m['triangles']} triangles")
            except Exception as e:  # noqa: BLE001
                problems.append(f"STL parse error: {e}")
            finally:
                os.remove(path)
        if problems:
            ok = False
            print(f"  {FAIL} {name}: {', '.join(problems)}")
            _emit(out)
        else:
            print(f"  {PASS} {name}")

    return ok

if __name__ == "__main__":
    sys.exit(0 if run() else 1)
