import React from "react";
import { act, create, ReactTestRenderer } from "react-test-renderer";
import WaiverScreen from "../../../src/screens/WaiverScreen";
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

describe("WaiverScreen", () => {
  beforeEach(() => { mockApiFetch.mockClear(); });

  it("exports a screen component", () => {
    expect(WaiverScreen).toBeDefined();
    expect(typeof WaiverScreen).toBe("function");
  });

  it("renders without crashing", async () => {
    let tree: ReactTestRenderer;
    await act(async () => {
      tree = create(
        <WaiverScreen navigation={makeNavigation()} route={makeRoute({ eventId: "1" })} />,
      );
      await Promise.resolve();
    });
    expect(tree!.toJSON()).toBeTruthy();
    act(() => tree!.unmount());
  });

  it("displays waiver form title", async () => {
    let tree: ReactTestRenderer;
    await act(async () => {
      tree = create(
        <WaiverScreen navigation={makeNavigation()} route={makeRoute({ eventId: "1" })} />,
      );
      await Promise.resolve();
    });
    const texts = findAllText(tree!.toJSON());
    expect(
      texts.some((t) => /waiver|liability|consent|release/i.test(t)),
    ).toBe(true);
    act(() => tree!.unmount());
  });

  it("shows form fields for participant information", async () => {
    let tree: ReactTestRenderer;
    await act(async () => {
      tree = create(
        <WaiverScreen navigation={makeNavigation()} route={makeRoute({ eventId: "1" })} />,
      );
      await Promise.resolve();
    });
    const texts = findAllText(tree!.toJSON());
    // Should have at least a name or signature field label
    expect(
      texts.some((t) => /name|signature|phone|address|student/i.test(t)),
    ).toBe(true);
    act(() => tree!.unmount());
  });

  it("handles API error gracefully", async () => {
    const orig = mockApiFetch.getMockImplementation();
    mockApiFetch.mockImplementation(async () => { throw new Error("Network"); });
    let tree: ReactTestRenderer;
    await act(async () => {
      tree = create(
        <WaiverScreen navigation={makeNavigation()} route={makeRoute({ eventId: "1" })} />,
      );
      await Promise.resolve();
    });
    expect(tree!).toBeDefined();
    act(() => { try { tree!.unmount(); } catch {} });
    if (orig) mockApiFetch.mockImplementation(orig);
  });
});

