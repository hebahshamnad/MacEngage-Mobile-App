import React from "react";
import { act, create, ReactTestRenderer } from "react-test-renderer";
import AdminProfileScreen from "../../../src/screens/AdminProfileScreen";
import { makeAdminProfile } from "./screen-test-helpers";

function findAllText(node: any): string[] {
  const texts: string[] = [];
  if (!node) return texts;
  if (typeof node === "string") return [node];
  if (Array.isArray(node)) { node.forEach((n) => texts.push(...findAllText(n))); return texts; }
  if (node.children) node.children.forEach((c: any) => texts.push(...findAllText(c)));
  return texts;
}

describe("AdminProfileScreen", () => {
  const defaultProps = {
    profile: makeAdminProfile(),
    onProfileUpdated: jest.fn(),
  };

  beforeEach(() => { defaultProps.onProfileUpdated.mockClear(); });

  it("exports a screen component", () => {
    expect(AdminProfileScreen).toBeDefined();
    expect(typeof AdminProfileScreen).toBe("function");
  });

  it("renders without crashing", async () => {
    let tree: ReactTestRenderer;
    await act(async () => {
      tree = create(<AdminProfileScreen {...defaultProps} />);
      await Promise.resolve();
    });
    expect(tree!.toJSON()).toBeTruthy();
    act(() => tree!.unmount());
  });

  it("displays admin name from profile", async () => {
    let tree: ReactTestRenderer;
    await act(async () => {
      tree = create(<AdminProfileScreen {...defaultProps} />);
      await Promise.resolve();
    });
    const texts = findAllText(tree!.toJSON());
    expect(texts.some((t) => t.includes("Admin"))).toBe(true);
    act(() => tree!.unmount());
  });

  it("displays admin email from profile", async () => {
    let tree: ReactTestRenderer;
    await act(async () => {
      tree = create(<AdminProfileScreen {...defaultProps} />);
      await Promise.resolve();
    });
    const texts = findAllText(tree!.toJSON());
    expect(texts.some((t) => t.includes("admin@mcmaster.ca"))).toBe(true);
    act(() => tree!.unmount());
  });

  it("displays profile fields (program, year, etc.)", async () => {
    let tree: ReactTestRenderer;
    await act(async () => {
      tree = create(<AdminProfileScreen {...defaultProps} />);
      await Promise.resolve();
    });
    const texts = findAllText(tree!.toJSON());
    expect(texts.some((t) => t.includes("Software Engineering"))).toBe(true);
    act(() => tree!.unmount());
  });

  it("renders with null profile", async () => {
    let tree: ReactTestRenderer;
    await act(async () => {
      tree = create(
        <AdminProfileScreen profile={null} onProfileUpdated={jest.fn()} />,
      );
      await Promise.resolve();
    });
    expect(tree!.toJSON()).toBeTruthy();
    act(() => tree!.unmount());
  });

  it("has edit / save action", async () => {
    let tree: ReactTestRenderer;
    await act(async () => {
      tree = create(<AdminProfileScreen {...defaultProps} />);
      await Promise.resolve();
    });
    const json = JSON.stringify(tree!.toJSON());
    expect(json).toMatch(/edit|Edit|save|Save/i);
    act(() => tree!.unmount());
  });
});

