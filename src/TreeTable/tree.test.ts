import { describe, expect, it } from "vitest";
import { allParentIds, findPath, flattenVisible, handleKey, keepFocusVisible, type Focus, type TreeNode } from "./tree";

const tree: TreeNode<string>[] = [
  {
    id: "a",
    data: "A",
    children: [
      { id: "a1", data: "A1", children: [{ id: "a1x", data: "A1x" }] },
      { id: "a2", data: "A2" },
    ],
  },
  { id: "b", data: "B" },
];

const ids = (expanded: string[]) => flattenVisible(tree, new Set(expanded)).map((r) => r.node.id);
const COLS = 3;

const press = (expanded: string[], focus: Focus, key: string, mods: { ctrlKey?: boolean } = {}) => {
  const set = new Set(expanded);
  const result = handleKey(flattenVisible(tree, set), set, focus, { key, ...mods }, COLS);
  return { ...result, expandedIds: [...result.expanded].sort() };
};

describe("flattenVisible", () => {
  it("shows only top-level rows when nothing is expanded", () => {
    expect(ids([])).toEqual(["a", "b"]);
  });

  it("shows children of expanded rows only", () => {
    expect(ids(["a"])).toEqual(["a", "a1", "a2", "b"]);
    expect(ids(["a", "a1"])).toEqual(["a", "a1", "a1x", "a2", "b"]);
    // a1 expanded but its parent collapsed: still hidden
    expect(ids(["a1"])).toEqual(["a", "b"]);
  });

  it("computes level, position and set size for ARIA", () => {
    const rows = flattenVisible(tree, new Set(["a", "a1"]));
    const a2 = rows.find((r) => r.node.id === "a2")!;
    expect(a2).toMatchObject({ level: 2, posInSet: 2, setSize: 2, parentId: "a", hasChildren: false });
    const a1x = rows.find((r) => r.node.id === "a1x")!;
    expect(a1x).toMatchObject({ level: 3, posInSet: 1, setSize: 1, parentId: "a1" });
    expect(rows[0]).toMatchObject({ level: 1, posInSet: 1, setSize: 2, hasChildren: true });
  });
});

describe("handleKey in row mode", () => {
  it("ArrowRight expands a closed row and keeps focus", () => {
    const r = press([], { rowId: "a", cell: null }, "ArrowRight");
    expect(r.expandedIds).toEqual(["a"]);
    expect(r.focus).toEqual({ rowId: "a", cell: null });
  });

  it("ArrowRight on an open row (or a leaf) moves into the first cell", () => {
    expect(press(["a"], { rowId: "a", cell: null }, "ArrowRight").focus).toEqual({ rowId: "a", cell: 0 });
    expect(press([], { rowId: "b", cell: null }, "ArrowRight").focus).toEqual({ rowId: "b", cell: 0 });
  });

  it("ArrowLeft collapses an open row, otherwise moves to the parent", () => {
    expect(press(["a"], { rowId: "a", cell: null }, "ArrowLeft").expandedIds).toEqual([]);
    const toParent = press(["a"], { rowId: "a2", cell: null }, "ArrowLeft");
    expect(toParent.focus).toEqual({ rowId: "a", cell: null });
    expect(toParent.expandedIds).toEqual(["a"]);
  });

  it("ArrowLeft on a top-level closed row does nothing but is handled", () => {
    const r = press([], { rowId: "b", cell: null }, "ArrowLeft");
    expect(r.handled).toBe(true);
    expect(r.focus).toEqual({ rowId: "b", cell: null });
  });

  it("ArrowDown/ArrowUp move through visible rows and stop at the ends", () => {
    expect(press(["a"], { rowId: "a", cell: null }, "ArrowDown").focus.rowId).toBe("a1");
    expect(press(["a"], { rowId: "b", cell: null }, "ArrowDown").focus.rowId).toBe("b");
    expect(press(["a"], { rowId: "a", cell: null }, "ArrowUp").focus.rowId).toBe("a");
    expect(press(["a"], { rowId: "b", cell: null }, "ArrowUp").focus.rowId).toBe("a2");
  });

  it("Home/End jump to the first/last visible row", () => {
    expect(press(["a"], { rowId: "a2", cell: null }, "Home").focus.rowId).toBe("a");
    expect(press(["a"], { rowId: "a", cell: null }, "End").focus.rowId).toBe("b");
  });

  it("Enter reports the row to activate", () => {
    expect(press([], { rowId: "b", cell: null }, "Enter").activate).toBe("b");
  });

  it("ignores other keys so the browser keeps its default behaviour", () => {
    expect(press([], { rowId: "a", cell: null }, "Tab").handled).toBe(false);
    expect(press([], { rowId: "a", cell: null }, "x").handled).toBe(false);
  });
});

describe("handleKey in cell mode", () => {
  it("ArrowRight/ArrowLeft move between cells, Left from the first cell returns to the row", () => {
    expect(press([], { rowId: "a", cell: 0 }, "ArrowRight").focus).toEqual({ rowId: "a", cell: 1 });
    expect(press([], { rowId: "a", cell: COLS - 1 }, "ArrowRight").focus).toEqual({ rowId: "a", cell: COLS - 1 });
    expect(press([], { rowId: "a", cell: 2 }, "ArrowLeft").focus).toEqual({ rowId: "a", cell: 1 });
    expect(press([], { rowId: "a", cell: 0 }, "ArrowLeft").focus).toEqual({ rowId: "a", cell: null });
  });

  it("ArrowDown/ArrowUp keep the column", () => {
    expect(press(["a"], { rowId: "a", cell: 2 }, "ArrowDown").focus).toEqual({ rowId: "a1", cell: 2 });
    expect(press(["a"], { rowId: "b", cell: 1 }, "ArrowUp").focus).toEqual({ rowId: "a2", cell: 1 });
  });

  it("Home/End go to the first/last cell, with Ctrl to the first/last row", () => {
    expect(press([], { rowId: "a", cell: 1 }, "Home").focus).toEqual({ rowId: "a", cell: 0 });
    expect(press([], { rowId: "a", cell: 1 }, "End").focus).toEqual({ rowId: "a", cell: COLS - 1 });
    expect(press(["a"], { rowId: "a", cell: 1 }, "End", { ctrlKey: true }).focus).toEqual({ rowId: "b", cell: 1 });
    expect(press(["a"], { rowId: "b", cell: 2 }, "Home", { ctrlKey: true }).focus).toEqual({ rowId: "a", cell: 2 });
  });

  it("does not expand or collapse in cell mode", () => {
    expect(press([], { rowId: "a", cell: 0 }, "ArrowRight").expandedIds).toEqual([]);
  });
});

describe("helpers", () => {
  it("keepFocusVisible moves focus to the nearest visible ancestor after collapsing", () => {
    const rows = flattenVisible(tree, new Set(["a"]));
    expect(keepFocusVisible(tree, rows, { rowId: "a1x", cell: 2 })).toEqual({ rowId: "a1", cell: null });
    const collapsed = flattenVisible(tree, new Set());
    expect(keepFocusVisible(tree, collapsed, { rowId: "a1x", cell: null })).toEqual({ rowId: "a", cell: null });
    expect(keepFocusVisible(tree, collapsed, { rowId: "b", cell: 1 })).toEqual({ rowId: "b", cell: 1 });
  });

  it("findPath and allParentIds walk the whole tree", () => {
    expect(findPath(tree, "a1x")).toEqual(["a", "a1", "a1x"]);
    expect(findPath(tree, "nope")).toBeNull();
    expect(allParentIds(tree)).toEqual(["a", "a1"]);
  });
});
