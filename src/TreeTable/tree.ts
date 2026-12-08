/**
 * Pure tree logic for the TreeTable: flattening the visible rows and the keyboard model.
 * No React here, so every rule of the keyboard interaction can be unit-tested directly.
 * Keyboard model follows the WAI-ARIA Authoring Practices "Treegrid" pattern
 * (https://www.w3.org/WAI/ARIA/apg/patterns/treegrid/).
 */

export interface TreeNode<T> {
  id: string;
  data: T;
  children?: TreeNode<T>[];
}

export interface VisibleRow<T> {
  node: TreeNode<T>;
  /** 1-based nesting level, used for aria-level */
  level: number;
  /** 1-based position among siblings, used for aria-posinset */
  posInSet: number;
  /** number of siblings including this row, used for aria-setsize */
  setSize: number;
  parentId: string | null;
  hasChildren: boolean;
}

/** Focus is either on a whole row (cell === null) or on one cell of a row. */
export interface Focus {
  rowId: string;
  cell: number | null;
}

/** Returns the rows a user can currently see, depth first, skipping children of collapsed rows. */
export function flattenVisible<T>(
  nodes: readonly TreeNode<T>[],
  expanded: ReadonlySet<string>,
): VisibleRow<T>[] {
  const rows: VisibleRow<T>[] = [];
  const walk = (list: readonly TreeNode<T>[], level: number, parentId: string | null) => {
    list.forEach((node, index) => {
      const hasChildren = (node.children?.length ?? 0) > 0;
      rows.push({ node, level, posInSet: index + 1, setSize: list.length, parentId, hasChildren });
      if (hasChildren && expanded.has(node.id)) walk(node.children!, level + 1, node.id);
    });
  };
  walk(nodes, 1, null);
  return rows;
}

/** Collects the ids of all nodes that have children (for "expand all"). */
export function allParentIds<T>(nodes: readonly TreeNode<T>[]): string[] {
  const ids: string[] = [];
  const walk = (list: readonly TreeNode<T>[]) => {
    for (const node of list) {
      if (node.children?.length) {
        ids.push(node.id);
        walk(node.children);
      }
    }
  };
  walk(nodes);
  return ids;
}

export interface KeyInput {
  key: string;
  ctrlKey?: boolean;
  metaKey?: boolean;
}

export interface KeyResult {
  focus: Focus;
  expanded: ReadonlySet<string>;
  /** true if the key was handled (the caller then prevents the default browser action) */
  handled: boolean;
  /** set when Enter was pressed on a row: the caller may run its activate callback */
  activate?: string;
}

const withToggled = (set: ReadonlySet<string>, id: string, open: boolean): ReadonlySet<string> => {
  const next = new Set(set);
  if (open) next.add(id);
  else next.delete(id);
  return next;
};

/**
 * Applies one key press to the current state and returns the next state.
 * `columnCount` is the number of cells per row (the first cell is the row header).
 */
export function handleKey<T>(
  rows: readonly VisibleRow<T>[],
  expanded: ReadonlySet<string>,
  focus: Focus,
  input: KeyInput,
  columnCount: number,
): KeyResult {
  const unhandled: KeyResult = { focus, expanded, handled: false };
  const index = rows.findIndex((r) => r.node.id === focus.rowId);
  if (index === -1 || rows.length === 0) return unhandled;
  const row = rows[index];
  const ctrl = Boolean(input.ctrlKey || input.metaKey);
  const isOpen = row.hasChildren && expanded.has(row.node.id);
  const to = (rowIndex: number, cell: number | null = focus.cell): KeyResult => ({
    focus: { rowId: rows[Math.max(0, Math.min(rows.length - 1, rowIndex))].node.id, cell },
    expanded,
    handled: true,
  });

  // Row mode: the whole row has focus.
  if (focus.cell === null) {
    switch (input.key) {
      case "ArrowDown":
        return to(index + 1);
      case "ArrowUp":
        return to(index - 1);
      case "Home":
        return to(0);
      case "End":
        return to(rows.length - 1);
      case "ArrowRight":
        if (row.hasChildren && !isOpen) {
          return { focus, expanded: withToggled(expanded, row.node.id, true), handled: true };
        }
        return { focus: { rowId: row.node.id, cell: 0 }, expanded, handled: true };
      case "ArrowLeft":
        if (isOpen) return { focus, expanded: withToggled(expanded, row.node.id, false), handled: true };
        if (row.parentId !== null) return { focus: { rowId: row.parentId, cell: null }, expanded, handled: true };
        return { focus, expanded, handled: true };
      case "Enter":
        return { focus, expanded, handled: true, activate: row.node.id };
      default:
        return unhandled;
    }
  }

  // Cell mode: one cell has focus.
  const cell = focus.cell;
  switch (input.key) {
    case "ArrowRight":
      return to(index, Math.min(columnCount - 1, cell + 1));
    case "ArrowLeft":
      return cell === 0 ? to(index, null) : to(index, cell - 1);
    case "ArrowDown":
      return to(index + 1, cell);
    case "ArrowUp":
      return to(index - 1, cell);
    case "Home":
      return ctrl ? to(0, cell) : to(index, 0);
    case "End":
      return ctrl ? to(rows.length - 1, cell) : to(index, columnCount - 1);
    default:
      return unhandled;
  }
}

/**
 * After rows were collapsed, the focused row may no longer be visible.
 * Moves focus to the nearest visible ancestor (or the first row).
 */
export function keepFocusVisible<T>(
  nodes: readonly TreeNode<T>[],
  rows: readonly VisibleRow<T>[],
  focus: Focus,
): Focus {
  if (rows.some((r) => r.node.id === focus.rowId)) return focus;
  const visible = new Set(rows.map((r) => r.node.id));
  const path = findPath(nodes, focus.rowId) ?? [];
  for (let i = path.length - 1; i >= 0; i--) {
    if (visible.has(path[i])) return { rowId: path[i], cell: null };
  }
  return { rowId: rows[0]?.node.id ?? focus.rowId, cell: null };
}

/** Ids from the root down to (and including) the node with `id`, or null if not found. */
export function findPath<T>(nodes: readonly TreeNode<T>[], id: string): string[] | null {
  for (const node of nodes) {
    if (node.id === id) return [node.id];
    if (node.children) {
      const sub = findPath(node.children, id);
      if (sub) return [node.id, ...sub];
    }
  }
  return null;
}
