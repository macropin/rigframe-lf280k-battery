# Makefile — battery-compression: LF280K x4 end plates + fit-check inside a box.
#
# Mirrors ../openscad-modular-box/Makefile's style: OPENSCAD is unquoted here and
# quoted at every use site so the spaced, snapshot-versioned .app path survives
# the shell. Override it like `make OPENSCAD=openscad`.

OPENSCAD ?= /Applications/OpenSCAD (2026.04.26 Snapshot).app/Contents/MacOS/OpenSCAD
PY        = python3
SRC       = battery-assembly.scad
LIBS      = $(wildcard lib/*.scad)
BOXLIB    = ../openscad-modular-box/box.scad $(wildcard ../openscad-modular-box/lib/*.scad)
IMG       = images
RUNNER    = tests/run.py
STL       = end-plate.stl assembled-exploded.stl pack-in-box.stl \
            pack-in-box-exploded.stl middle-plate.stl top-plate.stl
PREVIEWS  = $(IMG)/preview-assembled.png $(IMG)/preview-exploded.png \
            $(IMG)/preview-end-plate.png $(IMG)/preview-pack-in-box.png \
            $(IMG)/preview-pack-in-box-exploded.png \
            $(IMG)/preview-middle-plate.png

.PHONY: all stl previews bom test clean

all: stl previews

## stl: render the printable / reference STLs (end plate, exploded assembly, pack-in-box fit-check)
stl: $(STL)

end-plate.stl: $(SRC) $(LIBS)
	"$(OPENSCAD)" -D 'part="end_plate"' -o $@ $<

assembled-exploded.stl: $(SRC) $(LIBS)
	"$(OPENSCAD)" -D 'part="exploded"' -o $@ $<

pack-in-box.stl: pack-in-box.scad $(SRC) $(LIBS) $(BOXLIB)
	"$(OPENSCAD)" -D 'pack_part="assembled"' -o $@ $<

# Exploded two-level box (bottom plate + seated pack, pack-bay posts, middle
# plate + BMS, BMS-bay posts, top plate, spread vertically). Not a printable
# part — a reference model for viewing/sharing.
pack-in-box-exploded.stl: pack-in-box.scad $(SRC) $(LIBS) $(BOXLIB)
	"$(OPENSCAD)" -D 'pack_part="exploded"' -o $@ $<

# The middle plate alone (a printable part): pack pocket in its underside, the
# 4 BMS mounting holes, panel grooves, and the through-rod holes.
middle-plate.stl: pack-in-box.scad $(SRC) $(LIBS) $(BOXLIB)
	"$(OPENSCAD)" -D 'pack_part="middle_plate"' -o $@ $<

# The top plate alone (a printable part): round bolt counterbores, panel
# grooves, and the SB175's mounting + cable holes.
top-plate.stl: pack-in-box.scad $(SRC) $(LIBS) $(BOXLIB)
	"$(OPENSCAD)" -D 'pack_part="top_plate"' -o $@ $<

## previews: render the README preview images into images/
previews: $(PREVIEWS)

$(IMG):
	mkdir -p $(IMG)

$(IMG)/preview-assembled.png: $(SRC) $(LIBS) | $(IMG)
	"$(OPENSCAD)" -D 'part="assembled"' -o $@ --render --imgsize 1000,900 \
		--autocenter --viewall --camera 0,0,0,60,0,25,0 --colorscheme Tomorrow $<

$(IMG)/preview-exploded.png: $(SRC) $(LIBS) | $(IMG)
	"$(OPENSCAD)" -D 'part="exploded"' -o $@ --render --imgsize 1000,900 \
		--autocenter --viewall --camera 0,0,0,60,0,25,0 --colorscheme Tomorrow $<

$(IMG)/preview-end-plate.png: $(SRC) $(LIBS) | $(IMG)
	"$(OPENSCAD)" -D 'part="end_plate"' -o $@ --render --imgsize 1000,900 \
		--autocenter --viewall --camera 0,0,0,45,0,0,0 --colorscheme Tomorrow $<

$(IMG)/preview-pack-in-box.png: pack-in-box.scad $(SRC) $(LIBS) $(BOXLIB) | $(IMG)
	"$(OPENSCAD)" -D 'pack_part="assembled"' -o $@ --render --imgsize 1100,850 \
		--autocenter --viewall --camera 0,0,0,60,0,30,0 --colorscheme Tomorrow $<

# The two-level box blown apart vertically: bottom plate, pack-bay posts,
# middle plate + BMS, BMS-bay posts, top plate (the pack stays seated in the
# bottom pocket — see pack_in_box()). The wall panels are shown too, slid 70mm
# out along their wall normals so they float clear of the frame instead of
# obscuring it (they're hidden entirely in the assembled preview — only their
# grooves show there).
$(IMG)/preview-pack-in-box-exploded.png: pack-in-box.scad $(SRC) $(LIBS) $(BOXLIB) | $(IMG)
	"$(OPENSCAD)" -D 'pack_part="exploded"' -D 'show_side_panels=true' \
		-D 'side_panel_offset=70' -o $@ --render --imgsize 1100,1100 \
		--autocenter --viewall --camera 0,0,0,62,0,28,0 --colorscheme Tomorrow $<

# The middle plate alone, seen from below: shows the pack pocket in its
# underside, the 4 BMS mounting holes, and the through-rod holes.
$(IMG)/preview-middle-plate.png: pack-in-box.scad $(SRC) $(LIBS) $(BOXLIB) | $(IMG)
	"$(OPENSCAD)" -D 'pack_part="middle_plate"' -o $@ --render --imgsize 1100,850 \
		--autocenter --viewall --camera 0,0,0,215,0,25,0 --colorscheme Tomorrow $<

## bom: print the bill of materials (computed by battery-assembly.scad itself)
bom:
	@mkdir -p tmp
	@"$(OPENSCAD)" -D 'part="bom"' -o tmp/bom.stl $(SRC) 2>&1 | grep 'BOM|' || true

## test: render every part and check for a valid, closed-manifold STL
test:
	OPENSCAD="$(OPENSCAD)" $(PY) $(RUNNER)

## clean: remove rendered output
clean:
	rm -f $(STL) $(PREVIEWS)
	rm -rf tmp
