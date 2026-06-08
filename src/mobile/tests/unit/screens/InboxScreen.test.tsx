import React from "react";
import { act, create, ReactTestRenderer } from "react-test-renderer";
import InboxScreen from "../../../src/screens/InboxScreen";
const mockApiFetch = (globalThis as any).mockApiFetch as jest.Mock;

function findAllText(node: any): string[] {
  const texts: string[] = [];
  if (!node) return texts;
  if (typeof node === "string") return [node];
  if (Array.isArray(node)) { node.forEach((n) => texts.push(...findAllText(n))); return texts; }
  if (node.children) node.children.forEach((c: any) => texts.push(...findAllText(c)));
  return texts;
}

describe("InboxScreen", () => {
  beforeEach(() => { mockApiFetch.mockClear(); });

  it("exports a screen component", () => {
    expect(InboxScreen).toBeDefined();
    expect(typeof InboxScreen).toBe("function");
  });

  it("renders without crashing", async () => {
    let tree: ReactTestRenderer;
    await act(async () => {
      tree = create(<InboxScreen />);
      await Promise.resolve();
    });
    expect(tree!.toJSON()).toBeTruthy();
    act(() => tree!.unmount());
  });

  it("fetches inbox notifications on mount", async () => {
    let tree: ReactTestRenderer;
    await act(async () => {
      tree = create(<InboxScreen />);
      await Promise.resolve();
    });
    expect(mockApiFetch).toHaveBeenCalledWith("/api/inbox");
    act(() => tree!.unmount());
  });

  it("displays inbox title", async () => {
    let tree: ReactTestRenderer;
    await act(async () => {
      tree = create(<InboxScreen />);
      await Promise.resolve();
    });
    const texts = findAllText(tree!.toJSON());
    expect(texts.some((t) => /inbox|notification/i.test(t))).toBe(true);
    act(() => tree!.unmount());
  });

  it("displays notification event name", async () => {
    let tree: ReactTestRenderer;
    await act(async () => {
      tree = create(<InboxScreen />);
      await Promise.resolve();
    });
    const texts = findAllText(tree!.toJSON());
    expect(texts.some((t) => t.includes("Welcome Night"))).toBe(true);
    act(() => tree!.unmount());
  });

  it("handles API error without crashing", async () => {
    const orig = mockApiFetch.getMockImplementation();
    mockApiFetch.mockImplementation(async () => { throw new Error("fail"); });
    let tree: ReactTestRenderer;
    await act(async () => {
      tree = create(<InboxScreen />);
      await Promise.resolve();
    });
    expect(tree!).toBeDefined();
    act(() => { try { tree!.unmount(); } catch {} });
    if (orig) mockApiFetch.mockImplementation(orig);
  });
});

