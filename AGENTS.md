# AGENTS.md

Guidance for coding agents working in this repository.

- **Drive everything through Make.** `make` lists the targets. Add a `## name: description` target
  rather than running a long ad-hoc command.
- **Coverage ships with the change.** Never change geometry or behaviour without a test that pins
  it in the same change, and never leave `make test` or `make verify` red. See
  [Tests](docs/development.md#tests).
- **A new model ships with its preview** (`make render MODEL=<name>`), referenced from the README,
  and is listed in `src/parts.ts` if it is printed.
- **A new parameter is documented where it is declared**: the viewer's form is made from the
  parameters and their doc comments ([The viewer](docs/development.md#the-viewer)).
- **Rigframe is a dependency**, not code to edit here: a change it needs is made in
  [its repository](https://github.com/macropin/rigframe), then taken with `make update-rigframe`.
- **Reuse the project's vocabulary.** One name per thing, the name the project already uses — see
  [Conventions](docs/development.md#conventions). The library is *Rigframe* in prose.
- **Name the parameter, don't restate its value** in comments and docs.
- **Terse, plain prose**, British spelling.
- **Scratch files go in `./tmp/`** (git-ignored).
- **Do not stage or commit**: that is the user's to do.
