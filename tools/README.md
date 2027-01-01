# Tools

- `make-land.js`: builds `halls/<id>-land.js` from Natural Earth (usage in the file).
- `mutation-check.js`: proves the tests can fail. Run it after adding tests: `node tools/mutation-check.js`. Add one mutant per new area; `NO-OP` means the source it edits has changed, so update that line.
- `lang-sim.js`: shows what a visitor with a saved language sees and what analytics records. Use it to confirm a fix for bugs 16 and 17 in `.planning/audits/coverage-2027-01-01.md`:

  ```
  curl -fsSL -o /tmp/dawn-lang.js https://dawnstudio.app/lib/dawn-lang/v1/dawn-lang.js
  node tools/lang-sim.js /tmp/dawn-lang.js
  ```

  Bug 16 is fixed when every event's language matches `shown`.
