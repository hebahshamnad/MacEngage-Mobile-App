import React from "react";
import { act, create, ReactTestRenderer } from "react-test-renderer";
import EventRegistrationScreen from "../../../src/screens/EventRegistrationScreen";
const mockApiFetch = (globalThis as any).mockApiFetch as jest.Mock;

function findAllText(node: any): string[] {
  const texts: string[] = [];
  if (!node) return texts;
  if (typeof node === "string") return [node];
  if (Array.isArray(node)) { node.forEach((n) => texts.push(...findAllText(n))); return texts; }
  if (node.children) node.children.forEach((c: any) => texts.push(...findAllText(c)));
  return texts;
}

describe("EventRegistrationScreen", () => {
  beforeEach(() => {
    mockApiFetch.mockClear();
    jest.useFakeTimers();
  });

  afterEach(() => {
    act(() => {
      jest.runOnlyPendingTimers();
    });
    jest.useRealTimers();
  });

  it("exports a screen component", () => {
    expect(EventRegistrationScreen).toBeDefined();
    expect(typeof EventRegistrationScreen).toBe("function");
  });

  it("renders without crashing", async () => {
    let tree: ReactTestRenderer;
    await act(async () => {
      tree = create(<EventRegistrationScreen />);
      await Promise.resolve();
    });
    expect(tree!.toJSON()).toBeTruthy();
    act(() => tree!.unmount());
  });

  it("fetches event data and registrations on mount", async () => {
    let tree: ReactTestRenderer;
    await act(async () => {
      tree = create(<EventRegistrationScreen />);
      await Promise.resolve();
    });
    const calls = mockApiFetch.mock.calls.map((c: any) => c[0]);
    expect(calls.some((url: string) => url.includes("/api/events/"))).toBe(true);
    act(() => tree!.unmount());
  });

  it("displays event name after loading", async () => {
    let tree: ReactTestRenderer;
    await act(async () => {
      tree = create(<EventRegistrationScreen />);
      await Promise.resolve();
    });
    const texts = findAllText(tree!.toJSON());
    expect(texts.some((t) => t.includes("Welcome Night"))).toBe(true);
    act(() => tree!.unmount());
  });

  it("handles API error without crashing", async () => {
    const orig = mockApiFetch.getMockImplementation();
    mockApiFetch.mockImplementation(async () => { throw new Error("Network"); });
    let tree: ReactTestRenderer;
    await act(async () => {
      tree = create(<EventRegistrationScreen />);
      await Promise.resolve();
    });
    // Screen calls navigation.goBack() on error, tree may be empty
    expect(tree!).toBeDefined();
    act(() => { try { tree!.unmount(); } catch {} });
    if (orig) mockApiFetch.mockImplementation(orig);
  });
});
