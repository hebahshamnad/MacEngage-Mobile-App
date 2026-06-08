import React from "react";
import { act, create, ReactTestRenderer } from "react-test-renderer";
import FeedbackScreen from "../../../src/screens/FeedbackScreen";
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

describe("FeedbackScreen", () => {
  beforeEach(() => { mockApiFetch.mockClear(); });

  it("exports a screen component", () => {
    expect(FeedbackScreen).toBeDefined();
    expect(typeof FeedbackScreen).toBe("function");
  });

  it("renders without crashing", async () => {
    let tree: ReactTestRenderer;
    await act(async () => {
      tree = create(
        <FeedbackScreen navigation={makeNavigation()} route={makeRoute({ eventId: "1" })} />,
      );
      await Promise.resolve();
    });
    expect(tree!.toJSON()).toBeTruthy();
    act(() => tree!.unmount());
  });

  it("fetches event registration details on mount", async () => {
    let tree: ReactTestRenderer;
    await act(async () => {
      tree = create(
        <FeedbackScreen navigation={makeNavigation()} route={makeRoute({ eventId: "1" })} />,
      );
      await Promise.resolve();
    });
    expect(mockApiFetch).toHaveBeenCalledWith("/api/users/me/registrations/1");
    act(() => tree!.unmount());
  });

  it("displays feedback title", async () => {
    let tree: ReactTestRenderer;
    await act(async () => {
      tree = create(
        <FeedbackScreen navigation={makeNavigation()} route={makeRoute({ eventId: "1" })} />,
      );
      await Promise.resolve();
    });
    const texts = findAllText(tree!.toJSON());
    expect(texts.some((t) => t.includes("Event Feedback"))).toBe(true);
    act(() => tree!.unmount());
  });

  it("renders five star rating icons", async () => {
    let tree: ReactTestRenderer;
    await act(async () => {
      tree = create(
        <FeedbackScreen navigation={makeNavigation()} route={makeRoute({ eventId: "1" })} />,
      );
      await Promise.resolve();
    });
    const json = tree!.toJSON();
    const stringified = JSON.stringify(json);
    // Stars use Ionicons with star/star-outline names
    const starCount = (stringified.match(/star-outline|"star"/g) || []).length;
    expect(starCount).toBeGreaterThanOrEqual(5);
    act(() => tree!.unmount());
  });

  it("displays event name in rating question", async () => {
    let tree: ReactTestRenderer;
    await act(async () => {
      tree = create(
        <FeedbackScreen navigation={makeNavigation()} route={makeRoute({ eventId: "1" })} />,
      );
      await Promise.resolve();
    });
    const texts = findAllText(tree!.toJSON());
    expect(texts.some((t) => t.includes("Welcome Night"))).toBe(true);
    act(() => tree!.unmount());
  });

  it("handles API error gracefully", async () => {
    const orig = mockApiFetch.getMockImplementation();
    mockApiFetch.mockImplementation(async () => { throw new Error("Network"); });
    let tree: ReactTestRenderer;
    await act(async () => {
      tree = create(
        <FeedbackScreen navigation={makeNavigation()} route={makeRoute({ eventId: "1" })} />,
      );
      await Promise.resolve();
    });
    const texts = findAllText(tree!.toJSON());
    expect(texts.some((t) => /unable|error|failed/i.test(t))).toBe(true);
    act(() => { try { tree!.unmount(); } catch {} });
    if (orig) mockApiFetch.mockImplementation(orig);
  });
});

