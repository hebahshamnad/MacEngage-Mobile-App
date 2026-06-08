import React from "react";
import { act, create, ReactTestRenderer } from "react-test-renderer";
import AdminPortalScreen from "../../../src/screens/AdminPortalScreen";
const mockApiFetchAdmin = (globalThis as any).mockApiFetchAdmin as jest.Mock;

function findAllText(node: any): string[] {
  const texts: string[] = [];
  if (!node) return texts;
  if (typeof node === "string") return [node];
  if (Array.isArray(node)) { node.forEach((n) => texts.push(...findAllText(n))); return texts; }
  if (node.children) node.children.forEach((c: any) => texts.push(...findAllText(c)));
  return texts;
}

describe("AdminPortalScreen", () => {
  beforeEach(() => { mockApiFetchAdmin.mockClear(); });

  it("exports a screen component", () => {
    expect(AdminPortalScreen).toBeDefined();
    expect(typeof AdminPortalScreen).toBe("function");
  });

  it("renders without crashing", async () => {
    let tree: ReactTestRenderer;
    await act(async () => {
      tree = create(<AdminPortalScreen />);
      await Promise.resolve();
    });
    expect(tree!.toJSON()).toBeTruthy();
    act(() => tree!.unmount());
  });

  it("fetches admin data on mount", async () => {
    let tree: ReactTestRenderer;
    await act(async () => {
      tree = create(<AdminPortalScreen />);
      await Promise.resolve();
    });
    const calls = mockApiFetchAdmin.mock.calls.map((c: any) => c[0]);
    expect(calls.some((url: string) => url.includes("/api/analytics/overview"))).toBe(true);
    act(() => tree!.unmount());
  });

  it("displays admin header with MES text", async () => {
    let tree: ReactTestRenderer;
    await act(async () => {
      tree = create(<AdminPortalScreen />);
      await Promise.resolve();
    });
    const texts = findAllText(tree!.toJSON());
    expect(texts.some((t) => t.includes("MES") || t.includes("Admin"))).toBe(true);
    act(() => tree!.unmount());
  });

  it("displays dashboard content after loading", async () => {
    let tree: ReactTestRenderer;
    await act(async () => {
      tree = create(<AdminPortalScreen />);
      await Promise.resolve();
    });
    const texts = findAllText(tree!.toJSON());
    expect(texts.some((t) => /dashboard|admin|quick access/i.test(t))).toBe(true);
    act(() => tree!.unmount());
  });

  it("displays logout button", async () => {
    let tree: ReactTestRenderer;
    await act(async () => {
      tree = create(<AdminPortalScreen />);
      await Promise.resolve();
    });
    const texts = findAllText(tree!.toJSON());
    expect(texts.some((t) => /logout/i.test(t))).toBe(true);
    act(() => tree!.unmount());
  });

  it("handles API error gracefully", async () => {
    const orig = mockApiFetchAdmin.getMockImplementation();
    mockApiFetchAdmin.mockImplementation(async () => { throw new Error("500"); });
    let tree: ReactTestRenderer;
    await act(async () => {
      tree = create(<AdminPortalScreen />);
      await Promise.resolve();
    });
    expect(tree!).toBeDefined();
    act(() => { try { tree!.unmount(); } catch {} });
    if (orig) mockApiFetchAdmin.mockImplementation(orig);
  });
});

