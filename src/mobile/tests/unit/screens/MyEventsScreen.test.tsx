import React from "react";
import { act, create, ReactTestRenderer } from "react-test-renderer";
import MyEventsScreen from "../../../src/screens/MyEventsScreen";
import { makeNavigation } from "./screen-test-helpers";
const mockApiFetch = (globalThis as any).mockApiFetch as jest.Mock;
const mockForceLogout = jest.fn();

jest.mock("../../../src/contexts/AuthContext", () => ({
  useAuth: () => ({ forceLogout: mockForceLogout }),
}));

function findAllText(node: any): string[] {
  const texts: string[] = [];
  if (!node) return texts;
  if (typeof node === "string") return [node];
  if (Array.isArray(node)) { node.forEach((n) => texts.push(...findAllText(n))); return texts; }
  if (node.children) node.children.forEach((c: any) => texts.push(...findAllText(c)));
  return texts;
}

describe("MyEventsScreen", () => {
  beforeEach(() => { mockApiFetch.mockClear(); mockForceLogout.mockClear(); });

  it("exports a screen component", () => {
    expect(MyEventsScreen).toBeDefined();
    expect(typeof MyEventsScreen).toBe("function");
  });

  it("renders without crashing", async () => {
    let tree: ReactTestRenderer;
    await act(async () => { tree = create(<MyEventsScreen navigation={makeNavigation()} />); await Promise.resolve(); });
    expect(tree!.toJSON()).toBeTruthy();
    act(() => tree!.unmount());
  });

  it("fetches user registrations on mount", async () => {
    let tree: ReactTestRenderer;
    await act(async () => { tree = create(<MyEventsScreen navigation={makeNavigation()} />); await Promise.resolve(); });
    expect(mockApiFetch).toHaveBeenCalledWith("/api/users/me/registrations");
    act(() => tree!.unmount());
  });

  it("renders My Events title", async () => {
    let tree: ReactTestRenderer;
    await act(async () => { tree = create(<MyEventsScreen navigation={makeNavigation()} />); await Promise.resolve(); });
    const texts = findAllText(tree!.toJSON());
    expect(texts).toContain("My Events");
    act(() => tree!.unmount());
  });

  it("displays event name from API", async () => {
    let tree: ReactTestRenderer;
    await act(async () => { tree = create(<MyEventsScreen navigation={makeNavigation()} />); await Promise.resolve(); });
    const texts = findAllText(tree!.toJSON());
    expect(texts.some((t) => t.includes("Welcome Night"))).toBe(true);
    act(() => tree!.unmount());
  });

  it("shows error state with Retry on API failure", async () => {
    mockApiFetch.mockImplementationOnce(async () => { throw new Error("Network error"); });
    let tree: ReactTestRenderer;
    await act(async () => { tree = create(<MyEventsScreen navigation={makeNavigation()} />); await Promise.resolve(); });
    const texts = findAllText(tree!.toJSON());
    expect(texts.some((t) => t.includes("Retry"))).toBe(true);
    act(() => tree!.unmount());
  });

  it("calls forceLogout on 401", async () => {
    mockApiFetch.mockImplementationOnce(async () => ({ ok: false, status: 401, async json() { return {}; } }));
    let tree: ReactTestRenderer;
    await act(async () => { tree = create(<MyEventsScreen navigation={makeNavigation()} />); await Promise.resolve(); });
    expect(mockForceLogout).toHaveBeenCalled();
    act(() => tree!.unmount());
  });

  it("renders search input when events exist", async () => {
    let tree: ReactTestRenderer;
    await act(async () => { tree = create(<MyEventsScreen navigation={makeNavigation()} />); await Promise.resolve(); });
    const root = tree!.root;
    const inputs = root.findAllByType("TextInput" as any);
    expect(inputs.length).toBeGreaterThanOrEqual(1);
    act(() => tree!.unmount());
  });
});

