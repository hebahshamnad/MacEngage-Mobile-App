import React from "react";
import { act, create, ReactTestRenderer } from "react-test-renderer";
import EventDetailsScreen from "../../../src/screens/EventDetailsScreen";
import { makeNavigation, makeRoute } from "./screen-test-helpers";
const mockApiFetch = (globalThis as any).mockApiFetch as jest.Mock;

function findAllText(node: any): string[] {
  const texts: string[] = [];
  if (!node) return texts;
  if (typeof node === "string") return [node];
  if (Array.isArray(node)) { node.forEach((n) => texts.push(...findAllText(n))); return texts; }
  if (node.children) node.children.forEach((c: any) => texts.push(...findAllText(c)));
  return texts;
}

describe("EventDetailsScreen", () => {
  beforeEach(() => { mockApiFetch.mockClear(); });

  it("exports a screen component", () => {
    expect(EventDetailsScreen).toBeDefined();
    expect(typeof EventDetailsScreen).toBe("function");
  });

  it("renders without crashing", async () => {
    let tree: ReactTestRenderer;
    await act(async () => {
      tree = create(<EventDetailsScreen navigation={makeNavigation()} route={makeRoute({ eventId: "1" })} />);
      await Promise.resolve();
    });
    expect(tree!.toJSON()).toBeTruthy();
    act(() => tree!.unmount());
  });

  it("fetches event registration details on mount", async () => {
    let tree: ReactTestRenderer;
    await act(async () => {
      tree = create(<EventDetailsScreen navigation={makeNavigation()} route={makeRoute({ eventId: "1" })} />);
      await Promise.resolve();
    });
    expect(mockApiFetch).toHaveBeenCalledWith("/api/users/me/registrations/1");
    act(() => tree!.unmount());
  });

  it("displays event name", async () => {
    let tree: ReactTestRenderer;
    await act(async () => {
      tree = create(<EventDetailsScreen navigation={makeNavigation()} route={makeRoute({ eventId: "1" })} />);
      await Promise.resolve();
    });
    const texts = findAllText(tree!.toJSON());
    expect(texts.some((t) => t.includes("Welcome Night"))).toBe(true);
    act(() => tree!.unmount());
  });

  it("displays event location", async () => {
    let tree: ReactTestRenderer;
    await act(async () => {
      tree = create(<EventDetailsScreen navigation={makeNavigation()} route={makeRoute({ eventId: "1" })} />);
      await Promise.resolve();
    });
    const texts = findAllText(tree!.toJSON());
    expect(texts.some((t) => t.includes("Hall A"))).toBe(true);
    act(() => tree!.unmount());
  });

  it("renders action buttons (Waiver, Feedback, etc.)", async () => {
    let tree: ReactTestRenderer;
    await act(async () => {
      tree = create(<EventDetailsScreen navigation={makeNavigation()} route={makeRoute({ eventId: "1" })} />);
      await Promise.resolve();
    });
    const texts = findAllText(tree!.toJSON());
    // Should contain action items
    expect(texts.some((t) => t.includes("Waiver") || t.includes("Feedback") || t.includes("Photo"))).toBe(true);
    act(() => tree!.unmount());
  });

  it("handles API error gracefully", async () => {
    const orig = mockApiFetch.getMockImplementation();
    mockApiFetch.mockImplementation(async () => { throw new Error("Network"); });
    let tree: ReactTestRenderer;
    await act(async () => {
      tree = create(<EventDetailsScreen navigation={makeNavigation()} route={makeRoute({ eventId: "99" })} />);
      await Promise.resolve();
    });
    expect(tree!).toBeDefined();
    act(() => { try { tree!.unmount(); } catch {} });
    if (orig) mockApiFetch.mockImplementation(orig);
  });
});

