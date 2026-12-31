# `spec/` — Local Specification Drop Folder

Place approved feature specification files here for `fine-shop-engineer` (for example, a single `spec/<feature>.md` file or a multi-file folder such as `spec/cart/`).

- Everything inside `spec/` except this `README.md` is ignored by Git (`.gitignore`), because specs are maintained in a separate repository.
- Run `node .agents/tools/fine-shop-engineer/live-map.mjs --spec` to inspect what is currently placed here.
- When specs follow the 6-doc `spec-harness` format, `fine-shop-engineer` validates them against `validate-specs.mjs --docs-root ./spec` before planning.
