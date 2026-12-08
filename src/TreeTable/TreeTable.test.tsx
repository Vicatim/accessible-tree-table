import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import axe from "axe-core";
import { describe, expect, it, vi } from "vitest";
import { TreeTable, type Column, type TreeNode } from "./index";

interface Item {
  name: string;
  size: number;
}

const nodes: TreeNode<Item>[] = [
  {
    id: "docs",
    data: { name: "docs", size: 12 },
    children: [
      { id: "guide", data: { name: "guide.md", size: 8 } },
      { id: "faq", data: { name: "faq.md", size: 4 } },
    ],
  },
  { id: "readme", data: { name: "README.md", size: 3 } },
];

const columns: Column<Item>[] = [
  { key: "name", header: "Name", render: (d) => d.name },
  { key: "size", header: "Size", align: "end", render: (d) => d.size },
];

const setup = (props: Partial<Parameters<typeof TreeTable<Item>>[0]> = {}) => {
  const user = userEvent.setup();
  const utils = render(<TreeTable label="Files" nodes={nodes} columns={columns} {...props} />);
  const grid = screen.getByRole("treegrid", { name: "Files" });
  const row = (name: string) => within(grid).getByRole("row", { name: new RegExp(`^${name.replace(".", "\\.")}`) });
  return { user, grid, row, ...utils };
};

describe("TreeTable", () => {
  it("renders a named treegrid with column headers and row headers", () => {
    const { grid } = setup();
    expect(within(grid).getAllByRole("columnheader").map((h) => h.textContent)).toEqual(["Name", "Size"]);
    expect(within(grid).getAllByRole("rowheader").map((h) => h.textContent)).toEqual(["docs", "README.md"]);
  });

  it("exposes level, position, set size and expanded state", () => {
    const { row } = setup({ defaultExpanded: ["docs"] });
    expect(row("docs")).toHaveAttribute("aria-level", "1");
    expect(row("docs")).toHaveAttribute("aria-expanded", "true");
    expect(row("faq.md")).toHaveAttribute("aria-level", "2");
    expect(row("faq.md")).toHaveAttribute("aria-posinset", "2");
    expect(row("faq.md")).toHaveAttribute("aria-setsize", "2");
    expect(row("faq.md")).not.toHaveAttribute("aria-expanded");
  });

  it("has exactly one tab stop and Tab lands on the first row", async () => {
    const { user, grid, row } = setup();
    const tabbable = grid.querySelectorAll('[tabindex="0"]');
    expect(tabbable).toHaveLength(1);
    await user.tab();
    expect(row("docs")).toHaveFocus();
  });

  it("expands with ArrowRight, walks down with ArrowDown and goes back with ArrowLeft", async () => {
    const { user, row, grid } = setup();
    await user.tab();
    await user.keyboard("{ArrowRight}");
    expect(row("docs")).toHaveAttribute("aria-expanded", "true");
    expect(row("guide.md")).toBeInTheDocument();

    await user.keyboard("{ArrowDown}");
    expect(row("guide.md")).toHaveFocus();
    await user.keyboard("{ArrowLeft}");
    expect(row("docs")).toHaveFocus();
    await user.keyboard("{ArrowLeft}");
    expect(row("docs")).toHaveAttribute("aria-expanded", "false");
    expect(within(grid).queryByRole("row", { name: /^guide/ })).not.toBeInTheDocument();
    expect(grid.querySelectorAll('[tabindex="0"]')).toHaveLength(1);
  });

  it("moves into cells and keeps the column when moving between rows", async () => {
    const { user } = setup();
    await user.tab();
    await user.keyboard("{ArrowDown}{ArrowRight}{ArrowRight}");
    expect(screen.getByRole("gridcell", { name: "3" })).toHaveFocus();
    await user.keyboard("{ArrowUp}");
    expect(screen.getByRole("gridcell", { name: "12" })).toHaveFocus();
    await user.keyboard("{Home}");
    expect(screen.getByRole("rowheader", { name: "docs" })).toHaveFocus();
  });

  it("calls onActivate on Enter, and toggles on Enter without it", async () => {
    const onActivate = vi.fn();
    const first = setup({ onActivate });
    await first.user.tab();
    await first.user.keyboard("{End}{Enter}");
    expect(onActivate).toHaveBeenCalledWith(expect.objectContaining({ id: "readme" }));
    first.unmount();

    const second = setup();
    await second.user.tab();
    await second.user.keyboard("{Enter}");
    expect(second.row("docs")).toHaveAttribute("aria-expanded", "true");
  });

  it("toggles with a mouse click on the arrow and moves focus to the row", async () => {
    const { user, row, container } = setup();
    const toggle = container.querySelector(".tt-toggle:not(.tt-leaf)")!;
    await user.click(toggle);
    expect(row("docs")).toHaveAttribute("aria-expanded", "true");
    expect(row("docs")).toHaveFocus();
  });

  it("works controlled: reports changes and renders the given state", async () => {
    const onExpandedChange = vi.fn();
    const { user, row } = setup({ expanded: new Set(["docs"]), onExpandedChange });
    expect(row("guide.md")).toBeInTheDocument();
    await user.tab();
    await user.keyboard("{ArrowLeft}");
    expect(onExpandedChange).toHaveBeenCalledWith(new Set());
    // still expanded, because the parent did not pass a new value
    expect(row("docs")).toHaveAttribute("aria-expanded", "true");
  });

  it("has no axe violations, collapsed and expanded", async () => {
    const { container, user } = setup();
    const check = async () => {
      // colour contrast needs real layout; it is checked in the browser, not in jsdom
      const result = await axe.run(container, {
        runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"] },
        rules: { "color-contrast": { enabled: false } },
      });
      expect(result.violations.map((v) => `${v.id}: ${v.help}`)).toEqual([]);
    };
    await check();
    await user.tab();
    await user.keyboard("{ArrowRight}{ArrowDown}{ArrowRight}");
    await check();
  });
});
