import React from "react";
import { act, create, ReactTestRenderer } from "react-test-renderer";
import ProfileScreen from "../../../src/screens/ProfileScreen";
const mockApiFetch = (globalThis as any).mockApiFetch as jest.Mock;

function findAllText(node: any): string[] {
  const texts: string[] = [];
  if (!node) return texts;
  if (typeof node === "string") return [node];
  if (Array.isArray(node)) { node.forEach((n) => texts.push(...findAllText(n))); return texts; }
  if (node.children) node.children.forEach((c: any) => texts.push(...findAllText(c)));
  return texts;
}

describe("ProfileScreen", () => {
  beforeEach(() => { mockApiFetch.mockClear(); });

  it("exports a screen component", () => {
    expect(ProfileScreen).toBeDefined();
    expect(typeof ProfileScreen).toBe("function");
  });

  it("renders without crashing", async () => {
    let tree: ReactTestRenderer;
    await act(async () => {
      tree = create(<ProfileScreen />);
      await Promise.resolve();
    });
    expect(tree!.toJSON()).toBeTruthy();
    act(() => tree!.unmount());
  });

  it("fetches user profile on mount", async () => {
    let tree: ReactTestRenderer;
    await act(async () => {
      tree = create(<ProfileScreen />);
      await Promise.resolve();
    });
    expect(mockApiFetch).toHaveBeenCalledWith("/api/profile");
    act(() => tree!.unmount());
  });

  it("displays user name from profile", async () => {
    let tree: ReactTestRenderer;
    await act(async () => {
      tree = create(<ProfileScreen />);
      await Promise.resolve();
    });
    const texts = findAllText(tree!.toJSON());
    expect(texts.some((t) => t.includes("Tester"))).toBe(true);
    act(() => tree!.unmount());
  });

  it("displays user email", async () => {
    let tree: ReactTestRenderer;
    await act(async () => {
      tree = create(<ProfileScreen />);
      await Promise.resolve();
    });
    const texts = findAllText(tree!.toJSON());
    expect(texts.some((t) => t.includes("test.user@mcmaster.ca"))).toBe(true);
    act(() => tree!.unmount());
  });

  it("has an edit mode toggle", async () => {
    let tree: ReactTestRenderer;
    await act(async () => {
      tree = create(<ProfileScreen />);
      await Promise.resolve();
    });
    const json = JSON.stringify(tree!.toJSON());
    expect(json).toMatch(/edit|Edit/i);
    act(() => tree!.unmount());
  });

  it("handles API error gracefully", async () => {
    const orig = mockApiFetch.getMockImplementation();
    mockApiFetch.mockImplementation(async () => { throw new Error("Network"); });
    let tree: ReactTestRenderer;
    await act(async () => {
      tree = create(<ProfileScreen />);
      await Promise.resolve();
    });
    expect(tree!).toBeDefined();
    act(() => { try { tree!.unmount(); } catch {} });
    if (orig) mockApiFetch.mockImplementation(orig);
  });
});

