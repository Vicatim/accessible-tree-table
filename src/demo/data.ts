import type { TreeNode } from "../TreeTable";

/** Sample data (made up): a small web project with file sizes and test counts. */
export interface FileInfo {
  name: string;
  kind: "folder" | "file";
  sizeKb: number;
  tests: number;
}

const file = (id: string, name: string, sizeKb: number, tests = 0): TreeNode<FileInfo> => ({
  id,
  data: { name, kind: "file", sizeKb, tests },
});

const folder = (id: string, name: string, children: TreeNode<FileInfo>[]): TreeNode<FileInfo> => ({
  id,
  data: {
    name,
    kind: "folder",
    sizeKb: children.reduce((sum, c) => sum + c.data.sizeKb, 0),
    tests: children.reduce((sum, c) => sum + c.data.tests, 0),
  },
  children,
});

export const sampleTree: TreeNode<FileInfo>[] = [
  folder("src", "src", [
    folder("src/components", "components", [
      file("src/components/Button.tsx", "Button.tsx", 3.2, 6),
      file("src/components/DataTable.tsx", "DataTable.tsx", 11.8, 14),
      file("src/components/Dialog.tsx", "Dialog.tsx", 5.4, 9),
    ]),
    folder("src/hooks", "hooks", [
      file("src/hooks/useDebounce.ts", "useDebounce.ts", 0.9, 4),
      file("src/hooks/usePagination.ts", "usePagination.ts", 2.1, 7),
    ]),
    file("src/main.tsx", "main.tsx", 0.6),
  ]),
  folder("docs", "docs", [file("docs/architecture.md", "architecture.md", 7.5), file("docs/decisions.md", "decisions.md", 4.0)]),
  file("package.json", "package.json", 1.3),
  file("README.md", "README.md", 3.6),
];
