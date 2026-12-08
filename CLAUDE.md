# Rules for the coding agent

Project: an accessible tree table (React, TypeScript). Follow the WAI-ARIA APG treegrid pattern.

- Keyboard behaviour lives in `src/TreeTable/tree.ts` as pure functions. Change it there first and add a unit test in `tree.test.ts` for every rule; the component only wires state, focus and rendering.
- Keep exactly one tab stop in the grid (roving tabindex). Never remove a visible focus style.
- Every change must pass `npm run typecheck`, `npm test` (includes axe-core) and `npm run build`.
- No new runtime dependencies. Dev dependencies only with a reason in the commit message.
- Colour changes: keep text contrast at 4.5:1 or more in light and dark mode and state the ratio in the commit message.
- Sample data is made up; no real names, companies or personal data.
