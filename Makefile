# rigframe-lf280k-battery — a 4S EVE LF280K battery built on Rigframe.
#
# The battery is src/; models/<name>.brep.ts are its printed parts and views, which
# the brep CLI verifies and renders; web/ is the viewer. Model targets act on every
# model, or on one with MODEL=<name> (e.g. `make verify MODEL=end-plate`).
# Requires Node 24+ (`brew install node`).

MODELS  := $(patsubst models/%.brep.ts,%,$(wildcard models/*.brep.ts))
MODEL   ?=
SELECT  := $(or $(MODEL),$(MODELS))
OUT     := out
# The brep CLI's own loader warns on Node 26; nothing for us to act on.
BREP    := NODE_OPTIONS=--no-deprecation npx brep
NODE    := node --import ./scripts/ts-hooks.mjs
# `make test K=pocket` runs only the tests whose name contains "pocket".
K       ?=
# `make hero FRAMES=16` averages fewer frames, for a quicker draft.
FRAMES  ?=
TEST    := $(NODE) --test $(if $(K),--test-name-pattern="$(K)")

.DEFAULT_GOAL := help

## help: list the available targets and models
help:
	@echo "rigframe-lf280k-battery — make targets:"
	@echo
	@sed -n 's/^## //p' $(MAKEFILE_LIST) | awk -F': ' '{printf "  \033[1m%-15s\033[0m %s\n", $$1, $$2}'
	@echo
	@echo "models: $(MODELS)"
	@echo

## install: install the toolchain (Rigframe, brepjs + OCCT kernel, brep CLI)
install: node_modules

node_modules: package.json
	npm install
	@touch node_modules

## update-rigframe: move to the newest Rigframe on its main branch (then `make all`)
update-rigframe: node_modules
	npm update rigframe

## typecheck: type-check the battery, its models, tests and scripts
typecheck: node_modules
	npx tsc -p tsconfig.json

## test: the fit cases, the placement checks, the bill of materials and the web state (K=<pattern>)
test: node_modules
	$(TEST) tests/*.test.ts

## verify: check each model is valid and matches its declared dimensions
verify: node_modules
	@set -e; for m in $(SELECT); do \
		mkdir -p $(OUT)/$$m; \
		$(BREP) verify models/$$m.brep.ts --check --json $(OUT)/$$m/report.json > /dev/null \
			&& echo "  ok    $$m" || { echo "  FAIL  $$m (see $(OUT)/$$m/report.json)"; exit 1; }; \
	done

## render: render each model's preview into media/<name>.png (needs ImageMagick)
render: node_modules
	$(NODE) scripts/render.mjs $(SELECT)

## hero: render the battery as built, panels on, into media/hero.png (FRAMES=<n>, fewer for a draft)
hero: node_modules
	$(NODE) scripts/hero.ts $(FRAMES)

## preview: open the live viewer for MODEL, re-evaluating on save
preview: node_modules
	@test -n "$(MODEL)" || { echo "usage: make preview MODEL=<name>  (one of: $(MODELS))"; exit 2; }
	$(BREP) preview models/$(MODEL).brep.ts --watch

## bom: print the bill of materials, every screw length worked out from the geometry
bom: node_modules
	@$(NODE) scripts/bom.ts

## export: write each model as STEP + STL into out/<name>/
export: node_modules
	@set -e; for m in $(SELECT); do \
		mkdir -p $(OUT)/$$m; \
		$(BREP) export models/$$m.brep.ts --step --stl --out $(OUT)/$$m; \
	done

## web: run the viewer locally at http://localhost:5175/
web: node_modules
	npx vite web

## web-build: type-check and build the viewer into web/dist, a static site
web-build: node_modules
	npx tsc -p web
	npx vite build web

## all: typecheck, test, verify and build the viewer
all: typecheck test verify web-build

## clean: remove generated output (keeps the media/ previews)
clean:
	rm -rf $(OUT) web/dist

.PHONY: help install update-rigframe typecheck test verify render hero preview bom export web web-build all clean
