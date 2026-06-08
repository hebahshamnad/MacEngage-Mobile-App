import React from "react";
import { act, create, ReactTestRenderer } from "react-test-renderer";
import AdminEventManagerScreen from "../../../src/screens/AdminEventManagerScreen";
import { makeAdminEvent } from "./screen-test-helpers";
const mockApiFetchAdmin = (globalThis as any).mockApiFetchAdmin as jest.Mock;

function findAllText(node: any): string[] {
  const texts: string[] = [];
  if (!node) return texts;
  if (typeof node === "string") return [node];
  if (Array.isArray(node)) { node.forEach((n) => texts.push(...findAllText(n))); return texts; }
  if (node.children) node.children.forEach((c: any) => texts.push(...findAllText(c)));
  return texts;
}

describe("AdminEventManagerScreen", () => {
  // Build a date that falls within the current week - use Monday of current week
  const now = new Date();
  const day = now.getDay(); // 0 = Sunday
  
  // Calculate Monday of current/next week
  let monday = new Date(now);
  if (day === 0) {
    // Today is Sunday, so next Monday is tomorrow
    monday.setDate(now.getDate() + 1);
  } else if (day === 1) {
    // Today is Monday, use today
  } else {
    // Other weekday - go back to Monday of this week
    monday.setDate(now.getDate() - (day - 1));
  }

  const mondayISO = monday.toISOString().split('T')[0];
  const mondayDateTime = `${mondayISO}T10:00:00Z`;

  const defaultProps = {
    events: [makeAdminEvent({ date: mondayDateTime })],
    onSessionExpired: jest.fn(),
    onRefresh: jest.fn(async () => {}),
  };

  beforeEach(() => {
    mockApiFetchAdmin.mockClear();
    defaultProps.onSessionExpired.mockClear();
    defaultProps.onRefresh.mockClear();
  });

  it("exports a screen component", () => {
    expect(AdminEventManagerScreen).toBeDefined();
    expect(typeof AdminEventManagerScreen).toBe("function");
  });

  it("renders without crashing", async () => {
    let tree: ReactTestRenderer;
    await act(async () => {
      tree = create(<AdminEventManagerScreen {...defaultProps} />);
      await Promise.resolve();
    });
    expect(tree!.toJSON()).toBeTruthy();
    act(() => tree!.unmount());
  });

  it("displays event name from props", async () => {
    let tree: ReactTestRenderer;
    await act(async () => {
      tree = create(<AdminEventManagerScreen {...defaultProps} />);
      await Promise.resolve();
    });
    const texts = findAllText(tree!.toJSON());
    expect(texts.some((t) => t.includes("Welcome Night"))).toBe(true);
    act(() => tree!.unmount());
  });

  it("renders with empty events list", async () => {
    let tree: ReactTestRenderer;
    await act(async () => {
      tree = create(
        <AdminEventManagerScreen events={[]} onSessionExpired={jest.fn()} onRefresh={jest.fn(async () => {})} />,
      );
      await Promise.resolve();
    });
    const texts = findAllText(tree!.toJSON());
    expect(texts.some((t) => /no event|no upcoming/i.test(t))).toBe(true);
    act(() => tree!.unmount());
  });

  it("displays event date", async () => {
    let tree: ReactTestRenderer;
    await act(async () => {
      tree = create(<AdminEventManagerScreen {...defaultProps} />);
      await Promise.resolve();
    });
    const texts = findAllText(tree!.toJSON());
    // Date should contain the current year or month abbreviation
    const year = String(now.getFullYear());
    const month = now.toLocaleString("en-US", { month: "short" }).toLowerCase();
    expect(texts.some((t) => {
      const lower = t.toLowerCase();
      return lower.includes(year) || lower.includes(month);
    })).toBe(true);
    act(() => tree!.unmount());
  });
});
