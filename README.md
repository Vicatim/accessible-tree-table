# Accessible tree table

A tree table for nested data in React and TypeScript that works with the keyboard and with screen readers. It follows the [WAI-ARIA Authoring Practices treegrid pattern](https://www.w3.org/WAI/ARIA/apg/patterns/treegrid/): one tab stop, arrow keys to move, expand and collapse; levels, positions and expanded state exposed to assistive technology.

![Demo: a project file tree with size and test columns](docs/screenshot-light.png)

<details><summary>Dark mode</summary>

![Demo in dark mode](docs/screenshot-dark.png)

</details>

## Why
Nested data (files, budgets, org charts, configuration) often ends up in a `<div>` tree that only works with a mouse. A real table keeps columns aligned and lets screen readers announce headers; the treegrid roles add the hierarchy on top.

## Run it
Needs Node 20.19 or newer.
```
npm ci
npm run dev        # demo on http://localhost:5173
npm test           # 26 tests (Vitest, Testing Library, axe-core)
npm run build      # type check and production build of the demo
```

## Use it
```tsx
import { TreeTable, type Column, type TreeNode } from "./src/TreeTable";

const columns: Column<FileInfo>[] = [
  { key: "name", header: "Name", render: (d) => d.name },
  { key: "size", header: "Size (KB)", align: "end", render: (d) => d.sizeKb.toFixed(1) },
];

<TreeTable label="Project files" nodes={tree} columns={columns} defaultExpanded={["src"]} />
```
| Prop | |
|---|---|
| `label` | accessible name of the table (required) |
| `nodes` | `TreeNode<T>[]`: `{ id, data, children? }` |
| `columns` | the first column is the row header and carries the toggle |
| `defaultExpanded` | uncontrolled: ids open on first render |
| `expanded` + `onExpandedChange` | controlled mode (for "expand all" buttons, URL state, …) |
| `onActivate` | called on Enter; without it, Enter toggles the row |
| `caption` | visible caption above the table |

## Keyboard
| Key | Row has focus | Cell has focus |
|---|---|---|
| ↓ / ↑ | next / previous row | same cell in the next / previous row |
| → | expand; on an open row or a leaf, move into the first cell | next cell |
| ← | collapse; on a closed row, go to the parent | previous cell; from the first cell, back to the row |
| Home / End | first / last row | first / last cell (with Ctrl or ⌘: first / last row) |
| Enter | activate (or toggle) | – |

Collapsing a row while focus is inside it moves focus to the nearest visible ancestor, so focus is never lost.

## How it is built
- **Pure keyboard model:** `src/TreeTable/tree.ts` turns "current rows + expanded ids + focus + key" into the next state, without React. Every rule in the table above has a unit test (`tree.test.ts`, 17 tests).
- **Component tests** (`TreeTable.test.tsx`, 9 tests) drive the real component with `user-event`: Tab into the grid, arrow keys, Enter, mouse clicks, controlled mode, and an **axe-core** run (WCAG 2.0–2.2 A/AA rules) in collapsed and expanded state.
- **Roving tabindex:** exactly one element in the grid has `tabindex="0"`; the test suite checks that after every interaction.
- **Styling:** CSS custom properties, light and dark via `prefers-color-scheme`, a visible 3 px focus outline (contrast 7.2:1 light, 8.5:1 dark), `prefers-reduced-motion` and `forced-colors` (Windows high contrast) handled. Text contrast at least 6.9:1.
- **No runtime dependencies** besides React.

## Limits (honest list)
- Contrast is checked by calculation, not by axe: jsdom has no layout, so the axe colour rule is switched off in the tests.
- Not yet tested by hand with NVDA, JAWS or VoiceOver. The ARIA structure follows the APG pattern, but real screen readers differ; reports are welcome.
- No type-ahead, no `*` (expand all siblings), no row selection, no virtualisation; fine for hundreds of rows, not for 100,000.

## Built with an AI agent
Written with Claude Code as the coding agent, under my direction: I set the scope and the rules in [`CLAUDE.md`](CLAUDE.md) (tests first for the keyboard model, no new dependencies without reason, accessibility checks in every test run), reviewed the result and accepted it. The same workflow is described in the case studies on my portfolio.

## License
MIT, see [LICENSE](LICENSE).
