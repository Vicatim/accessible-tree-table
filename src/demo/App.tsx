import { useState } from "react";
import { TreeTable, type Column } from "../TreeTable";
import { allParentIds } from "../TreeTable/tree";
import { sampleTree, type FileInfo } from "./data";

const columns: Column<FileInfo>[] = [
  { key: "name", header: "Name", render: (d) => d.name },
  { key: "kind", header: "Type", render: (d) => (d.kind === "folder" ? "Folder" : "File") },
  { key: "size", header: "Size (KB)", align: "end", render: (d) => d.sizeKb.toFixed(1) },
  { key: "tests", header: "Tests", align: "end", render: (d) => d.tests },
];

export function App() {
  const [expanded, setExpanded] = useState<ReadonlySet<string>>(() => new Set(["src", "src/components"]));
  const [activated, setActivated] = useState<string>("nothing yet");

  return (
    <main className="demo">
      <h1>Accessible tree table</h1>
      <p>
        A tree table for nested data that works with the keyboard and screen readers. Click into the table or press
        Tab, then use the arrow keys. Sample data is made up.
      </p>
      <div className="demo-actions">
        <button type="button" onClick={() => setExpanded(new Set(allParentIds(sampleTree)))}>
          Expand all
        </button>
        <button type="button" onClick={() => setExpanded(new Set())}>
          Collapse all
        </button>
      </div>
      <TreeTable
        label="Project files"
        caption="Project files with size and number of tests"
        nodes={sampleTree}
        columns={columns}
        expanded={expanded}
        onExpandedChange={setExpanded}
        onActivate={(node) => setActivated(node.data.name)}
      />
      <p role="status" className="demo-status">
        Last activated with Enter: <strong>{activated}</strong>
      </p>
      <h2>Keyboard</h2>
      <dl className="demo-keys">
        <dt>↓ / ↑</dt>
        <dd>next / previous row (or same cell in the next row)</dd>
        <dt>→</dt>
        <dd>expand a row; on an open row, move into its cells; in a cell, next cell</dd>
        <dt>←</dt>
        <dd>collapse a row; on a closed row, go to its parent; from the first cell, back to the row</dd>
        <dt>Home / End</dt>
        <dd>first / last row (in a cell: first / last cell; with Ctrl: first / last row)</dd>
        <dt>Enter</dt>
        <dd>activate the row</dd>
      </dl>
    </main>
  );
}
