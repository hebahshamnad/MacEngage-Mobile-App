import React from "react";
import { act, create, ReactTestRenderer } from "react-test-renderer";
import AdminCheckInTab from "../../../src/screens/AdminCheckInTab";

function findAllText(node: any): string[] {
  const texts: string[] = [];
  if (!node) return texts;
  if (typeof node === "string") return [node];
  if (Array.isArray(node)) { node.forEach((n) => texts.push(...findAllText(n))); return texts; }
  if (node.children) node.children.forEach((c: any) => texts.push(...findAllText(c)));
  return texts;
}

describe("AdminCheckInTab", () => {
  it("exports a screen component", () => {
    expect(AdminCheckInTab).toBeDefined();
    expect(typeof AdminCheckInTab).toBe("function");
  });

  it("renders without crashing", async () => {
    let tree: ReactTestRenderer;
    await act(async () => {
      tree = create(<AdminCheckInTab onNavigate={jest.fn()} />);
      await Promise.resolve();
    });
    expect(tree!.toJSON()).toBeTruthy();
    act(() => tree!.unmount());
  });

  it("displays check-in related content", async () => {
    let tree: ReactTestRenderer;
    await act(async () => {
      tree = create(<AdminCheckInTab onNavigate={jest.fn()} />);
      await Promise.resolve();
    });
    const texts = findAllText(tree!.toJSON());
    expect(texts.some((t) => /check.?in|scan|qr/i.test(t))).toBe(true);
    act(() => tree!.unmount());
  });

  it("has a scan/open scanner button", async () => {
    let tree: ReactTestRenderer;
    await act(async () => {
      tree = create(<AdminCheckInTab onNavigate={jest.fn()} />);
      await Promise.resolve();
    });
    const json = JSON.stringify(tree!.toJSON());
    expect(json).toMatch(/scan|camera|open/i);
    act(() => tree!.unmount());
  });

  it("renders with undefined onNavigate", async () => {
    let tree: ReactTestRenderer;
    await act(async () => {
      tree = create(<AdminCheckInTab />);
      await Promise.resolve();
    });
    expect(tree!.toJSON()).toBeTruthy();
    act(() => tree!.unmount());
  });
});
