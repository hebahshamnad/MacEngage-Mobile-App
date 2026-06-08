import React from "react";
import { act, create, ReactTestRenderer } from "react-test-renderer";
import EventsScreen from "../../../src/screens/EventsScreen";
const mockApiFetch = (globalThis as any).mockApiFetch as jest.Mock;

function findAllText(node: any): string[] {
  const texts: string[] = [];
  if (!node) return texts;
  if (typeof node === "string") return [node];
  if (Array.isArray(node)) { node.forEach((n) => texts.push(...findAllText(n))); return texts; }
  if (node.children) node.children.forEach((c: any) => texts.push(...findAllText(c)));
  return texts;
}

describe("EventsScreen", () => {
  beforeEach(() => { mockApiFetch.mockClear(); });

  it("exports a screen component", () => {
    expect(EventsScreen).toBeDefined();
    expect(typeof EventsScreen).toBe("function");
  });

  it("renders without crashing", async () => {
    let tree: ReactTestRenderer;
    await act(async () => { tree = create(<EventsScreen />); await Promise.resolve(); });
    expect(tree!.toJSON()).toBeTruthy();
    act(() => tree!.unmount());
  });

  it("fetches events on mount", async () => {
    let tree: ReactTestRenderer;
    await act(async () => { tree = create(<EventsScreen />); await Promise.resolve(); });
    expect(mockApiFetch).toHaveBeenCalledWith("/api/events/new");
    act(() => tree!.unmount());
  });

  it("renders event name from API", async () => {
    let tree: ReactTestRenderer;
    await act(async () => { tree = create(<EventsScreen />); await Promise.resolve(); });
    const texts = findAllText(tree!.toJSON());
    expect(texts.some((t) => t.includes("Welcome Night"))).toBe(true);
    act(() => tree!.unmount());
  });

  it("renders event location", async () => {
    let tree: ReactTestRenderer;
    await act(async () => { tree = create(<EventsScreen />); await Promise.resolve(); });
    const texts = findAllText(tree!.toJSON());
    expect(texts.some((t) => t.includes("Hall A"))).toBe(true);
    act(() => tree!.unmount());
  });

  it("shows virtual label for virtual events", async () => {
    const orig = mockApiFetch.getMockImplementation();
    mockApiFetch.mockImplementation(async (path: string) => {
      if (path === "/api/events/new") return {
        ok: true, status: 200,
        async json() {
          return [{ id: 1, name: "Online Event", date: "2099-01-01T18:00:00.000Z", location: "Virtual", attendeeCount: 5, maxAttendees: 100 }];
        },
      };
      return { ok: true, status: 200, async json() { return {}; } };
    });
    let tree: ReactTestRenderer;
    await act(async () => { tree = create(<EventsScreen />); await Promise.resolve(); });
    const texts = findAllText(tree!.toJSON());
    expect(texts.some((t) => t.includes("Virtual"))).toBe(true);
    act(() => tree!.unmount());
    if (orig) mockApiFetch.mockImplementation(orig);
  });

  it("handles API error gracefully", async () => {
    mockApiFetch.mockImplementationOnce(async () => ({ ok: false, status: 500, async json() { return {}; } }));
    let tree: ReactTestRenderer;
    await act(async () => { tree = create(<EventsScreen />); await Promise.resolve(); });
    expect(tree!.toJSON()).toBeTruthy();
    act(() => tree!.unmount());
  });
});

