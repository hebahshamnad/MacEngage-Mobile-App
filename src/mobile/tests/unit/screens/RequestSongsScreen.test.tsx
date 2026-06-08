import React from "react";
import { act, create, ReactTestRenderer } from "react-test-renderer";
import RequestSongsScreen from "../../../src/screens/RequestSongsScreen";
import { makeRoute } from "./screen-test-helpers";
const mockApiFetch = (globalThis as any).mockApiFetch as jest.Mock;

function findAllText(node: any): string[] {
  const texts: string[] = [];
  if (!node) return texts;
  if (typeof node === "string") return [node];
  if (Array.isArray(node)) { node.forEach((n) => texts.push(...findAllText(n))); return texts; }
  if (node.children) node.children.forEach((c: any) => texts.push(...findAllText(c)));
  return texts;
}

describe("RequestSongsScreen", () => {
  beforeEach(() => { mockApiFetch.mockClear(); });

  it("exports a screen component", () => {
    expect(RequestSongsScreen).toBeDefined();
    expect(typeof RequestSongsScreen).toBe("function");
  });

  it("renders without crashing", async () => {
    let tree: ReactTestRenderer;
    await act(async () => {
      tree = create(<RequestSongsScreen route={makeRoute({ eventId: "1" })} />);
      await Promise.resolve();
    });
    expect(tree!.toJSON()).toBeTruthy();
    act(() => tree!.unmount());
  });

  it("fetches event data, trending, and song requests on mount", async () => {
    let tree: ReactTestRenderer;
    await act(async () => {
      tree = create(<RequestSongsScreen route={makeRoute({ eventId: "1" })} />);
      await Promise.resolve();
    });
    const calls = mockApiFetch.mock.calls.map((c: any) => c[0]);
    expect(calls.some((url: string) => url.includes("/api/events/"))).toBe(true);
    expect(calls.some((url: string) => url.includes("/api/itunes/trending"))).toBe(true);
    expect(calls.some((url: string) => url.includes("/song-requests"))).toBe(true);
    act(() => tree!.unmount());
  });

  it("displays event name", async () => {
    let tree: ReactTestRenderer;
    await act(async () => {
      tree = create(<RequestSongsScreen route={makeRoute({ eventId: "1" })} />);
      await Promise.resolve();
    });
    const texts = findAllText(tree!.toJSON());
    expect(texts.some((t) => t.includes("Welcome Night"))).toBe(true);
    act(() => tree!.unmount());
  });

  it("displays trending tracks", async () => {
    let tree: ReactTestRenderer;
    await act(async () => {
      tree = create(<RequestSongsScreen route={makeRoute({ eventId: "1" })} />);
      await Promise.resolve();
    });
    const texts = findAllText(tree!.toJSON());
    expect(texts.some((t) => t.includes("Trending Song"))).toBe(true);
    act(() => tree!.unmount());
  });

  it("has a search input", async () => {
    let tree: ReactTestRenderer;
    await act(async () => {
      tree = create(<RequestSongsScreen route={makeRoute({ eventId: "1" })} />);
      await Promise.resolve();
    });
    const json = JSON.stringify(tree!.toJSON());
    expect(json).toMatch(/search|Search/i);
    act(() => tree!.unmount());
  });

  it("handles API error gracefully", async () => {
    const orig = mockApiFetch.getMockImplementation();
    mockApiFetch.mockImplementation(async () => { throw new Error("Network"); });
    let tree: ReactTestRenderer;
    await act(async () => {
      tree = create(<RequestSongsScreen route={makeRoute({ eventId: "1" })} />);
      await Promise.resolve();
    });
    expect(tree!).toBeDefined();
    act(() => { try { tree!.unmount(); } catch {} });
    if (orig) mockApiFetch.mockImplementation(orig);
  });
});

