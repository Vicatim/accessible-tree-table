import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties, type KeyboardEvent, type ReactNode } from "react";
import { flattenVisible, handleKey, keepFocusVisible, type Focus, type TreeNode } from "./tree";
import "./TreeTable.css";

export interface Column<T> {
  /** stable key for React */
  key: string;
  header: string;
  render: (data: T) => ReactNode;
  /** numbers read better right-aligned */
  align?: "start" | "end";
}

export interface TreeTableProps<T> {
  /** accessible name of the table, read by screen readers */
  label: string;
  nodes: readonly TreeNode<T>[];
  /** the first column is the row header and carries the tree toggle */
  columns: readonly Column<T>[];
  /** uncontrolled: ids expanded on first render */
  defaultExpanded?: Iterable<string>;
  /** controlled: pass together with onExpandedChange */
  expanded?: ReadonlySet<string>;
  onExpandedChange?: (expanded: ReadonlySet<string>) => void;
  /** Enter on a row; without it, Enter toggles the row */
  onActivate?: (node: TreeNode<T>) => void;
  /** optional caption shown above the table (also names it for assistive tech if no label) */
  caption?: ReactNode;
}

const keyOf = (f: Focus) => `${f.rowId}:${f.cell ?? "row"}`;

export function TreeTable<T>({
  label,
  nodes,
  columns,
  defaultExpanded,
  expanded: expandedProp,
  onExpandedChange,
  onActivate,
  caption,
}: TreeTableProps<T>) {
  const [expandedState, setExpandedState] = useState<ReadonlySet<string>>(() => new Set(defaultExpanded ?? []));
  const expanded = expandedProp ?? expandedState;
  const setExpanded = useCallback(
    (next: ReadonlySet<string>) => {
      if (expandedProp === undefined) setExpandedState(next);
      onExpandedChange?.(next);
    },
    [expandedProp, onExpandedChange],
  );

  const rows = useMemo(() => flattenVisible(nodes, expanded), [nodes, expanded]);
  const [focusState, setFocus] = useState<Focus | null>(null);
  // The roving tab stop: the focused element, or the first row before the user interacted.
  const focus: Focus | null = useMemo(() => {
    if (rows.length === 0) return null;
    if (!focusState) return { rowId: rows[0].node.id, cell: null };
    return keepFocusVisible(nodes, rows, focusState);
  }, [focusState, nodes, rows]);

  const elements = useRef(new Map<string, HTMLElement>());
  const moveDomFocus = useRef(false);
  const register = (f: Focus) => (el: HTMLElement | null) => {
    if (el) elements.current.set(keyOf(f), el);
    else elements.current.delete(keyOf(f));
  };

  useEffect(() => {
    if (moveDomFocus.current && focus) {
      moveDomFocus.current = false;
      elements.current.get(keyOf(focus))?.focus();
    }
  });

  const focusTo = (next: Focus) => {
    moveDomFocus.current = true;
    setFocus(next);
  };

  const toggle = (id: string) => {
    const next = new Set(expanded);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    setExpanded(next);
  };

  const onKeyDown = (event: KeyboardEvent<HTMLTableSectionElement>) => {
    if (!focus) return;
    const result = handleKey(rows, expanded, focus, event, columns.length);
    if (!result.handled) return;
    event.preventDefault();
    if (result.activate !== undefined) {
      const row = rows.find((r) => r.node.id === result.activate);
      if (row) {
        if (onActivate) onActivate(row.node);
        else if (row.hasChildren) toggle(row.node.id);
      }
    }
    if (result.expanded !== expanded) setExpanded(result.expanded);
    focusTo(result.focus);
  };

  const isFocus = (rowId: string, cell: number | null) =>
    focus !== null && focus.rowId === rowId && focus.cell === cell;

  return (
    <table className="tt" role="treegrid" aria-label={label}>
      {caption ? <caption>{caption}</caption> : null}
      <thead>
        <tr>
          {columns.map((col) => (
            <th key={col.key} scope="col" className={col.align === "end" ? "tt-end" : undefined}>
              {col.header}
            </th>
          ))}
        </tr>
      </thead>
      <tbody onKeyDown={onKeyDown}>
        {rows.map((row) => {
          const id = row.node.id;
          const open = row.hasChildren ? expanded.has(id) : undefined;
          return (
            <tr
              key={id}
              ref={register({ rowId: id, cell: null })}
              tabIndex={isFocus(id, null) ? 0 : -1}
              aria-level={row.level}
              aria-posinset={row.posInSet}
              aria-setsize={row.setSize}
              aria-expanded={open}
              onFocus={(e) => {
                if (e.target === e.currentTarget) setFocus({ rowId: id, cell: null });
              }}
              onClick={() => focusTo({ rowId: id, cell: null })}
            >
              {columns.map((col, cellIndex) => {
                const Cell = cellIndex === 0 ? "th" : "td";
                return (
                  <Cell
                    key={col.key}
                    scope={cellIndex === 0 ? "row" : undefined}
                    role={cellIndex === 0 ? undefined : "gridcell"}
                    ref={register({ rowId: id, cell: cellIndex })}
                    tabIndex={isFocus(id, cellIndex) ? 0 : -1}
                    className={col.align === "end" ? "tt-end" : undefined}
                    style={cellIndex === 0 ? ({ "--tt-level": row.level - 1 } as CSSProperties) : undefined}
                    onFocus={(e) => {
                      if (e.target === e.currentTarget) setFocus({ rowId: id, cell: cellIndex });
                    }}
                    onClick={(e) => {
                      e.stopPropagation();
                      focusTo({ rowId: id, cell: cellIndex });
                    }}
                  >
                    {cellIndex === 0 ? (
                      <span className="tt-head">
                        {row.hasChildren ? (
                          <span
                            className="tt-toggle"
                            aria-hidden="true"
                            data-open={open ? "true" : "false"}
                            onClick={(e) => {
                              e.stopPropagation();
                              toggle(id);
                              focusTo({ rowId: id, cell: null });
                            }}
                          />
                        ) : (
                          <span className="tt-toggle tt-leaf" aria-hidden="true" />
                        )}
                        <span>{col.render(row.node.data)}</span>
                      </span>
                    ) : (
                      col.render(row.node.data)
                    )}
                  </Cell>
                );
              })}
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}
