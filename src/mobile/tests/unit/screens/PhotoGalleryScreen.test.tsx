import React from "react";
import { act, create, ReactTestRenderer } from "react-test-renderer";
import PhotoGalleryScreen from "../../../src/screens/PhotoGalleryScreen";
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

describe("PhotoGalleryScreen", () => {
  beforeEach(() => { mockApiFetch.mockClear(); });

  it("exports a screen component", () => {
    expect(PhotoGalleryScreen).toBeDefined();
    expect(typeof PhotoGalleryScreen).toBe("function");
  });

  it("renders without crashing", async () => {
    let tree: ReactTestRenderer;
    await act(async () => {
      tree = create(<PhotoGalleryScreen route={makeRoute({ eventId: "1" })} />);
      await Promise.resolve();
    });
    expect(tree!.toJSON()).toBeTruthy();
    act(() => tree!.unmount());
  });

  it("fetches event registration data on mount", async () => {
    let tree: ReactTestRenderer;
    await act(async () => {
      tree = create(<PhotoGalleryScreen route={makeRoute({ eventId: "1" })} />);
      await Promise.resolve();
    });
    expect(mockApiFetch).toHaveBeenCalledWith("/api/users/me/registrations/1");
    act(() => tree!.unmount());
  });

  it("displays photo gallery title with event name", async () => {
    let tree: ReactTestRenderer;
    await act(async () => {
      tree = create(<PhotoGalleryScreen route={makeRoute({ eventId: "1" })} />);
      await Promise.resolve();
    });
    const texts = findAllText(tree!.toJSON());
    expect(texts.some((t) => t.includes("Photo Gallery"))).toBe(true);
    act(() => tree!.unmount());
  });

  it("displays event location", async () => {
    let tree: ReactTestRenderer;
    await act(async () => {
      tree = create(<PhotoGalleryScreen route={makeRoute({ eventId: "1" })} />);
      await Promise.resolve();
    });
    const texts = findAllText(tree!.toJSON());
    expect(texts.some((t) => t.includes("Hall A"))).toBe(true);
    act(() => tree!.unmount());
  });

  it("shows error text when event not found", async () => {
    const orig = mockApiFetch.getMockImplementation();
    mockApiFetch.mockImplementation(async () => { throw new Error("fail"); });
    let tree: ReactTestRenderer;
    await act(async () => {
      tree = create(<PhotoGalleryScreen route={makeRoute({ eventId: "999" })} />);
      await Promise.resolve();
    });
    const texts = findAllText(tree!.toJSON());
    expect(texts.some((t) => /not found/i.test(t))).toBe(true);
    act(() => { try { tree!.unmount(); } catch {} });
    if (orig) mockApiFetch.mockImplementation(orig);
  });
});

