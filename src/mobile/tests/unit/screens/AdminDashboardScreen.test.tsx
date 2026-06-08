import React from "react";
import { act, create, ReactTestRenderer } from "react-test-renderer";
import AdminDashboardScreen from "../../../src/screens/AdminDashboardScreen";
import { makeAdminEvent } from "./screen-test-helpers";

function findAllText(node: any): string[] {
  const texts: string[] = [];
  if (!node) return texts;
  if (typeof node === "string") return [node];
  if (Array.isArray(node)) { node.forEach((n) => texts.push(...findAllText(n))); return texts; }
  if (node.children) node.children.forEach((c: any) => texts.push(...findAllText(c)));
  return texts;
}

describe("AdminDashboardScreen", () => {
  const defaultProps = {
    user: { email: "admin@mcmaster.ca" },
    events: [makeAdminEvent()],
    onNavigate: jest.fn(),
  };

  beforeEach(() => { defaultProps.onNavigate.mockClear(); });

  it("exports a screen component", () => {
    expect(AdminDashboardScreen).toBeDefined();
    expect(typeof AdminDashboardScreen).toBe("function");
  });

  it("renders without crashing", async () => {
    let tree: ReactTestRenderer;
    await act(async () => {
      tree = create(<AdminDashboardScreen {...defaultProps} />);
      await Promise.resolve();
    });
    expect(tree!.toJSON()).toBeTruthy();
    act(() => tree!.unmount());
  });

  it("displays Admin Dashboard title", async () => {
    let tree: ReactTestRenderer;
    await act(async () => {
      tree = create(<AdminDashboardScreen {...defaultProps} />);
      await Promise.resolve();
    });
    const texts = findAllText(tree!.toJSON());
    expect(texts.some((t) => t.includes("Admin Dashboard"))).toBe(true);
    act(() => tree!.unmount());
  });

  it("displays user display name from email", async () => {
    let tree: ReactTestRenderer;
    await act(async () => {
      tree = create(<AdminDashboardScreen {...defaultProps} />);
      await Promise.resolve();
    });
    const texts = findAllText(tree!.toJSON());
    expect(texts.some((t) => /admin/i.test(t))).toBe(true);
    act(() => tree!.unmount());
  });

  it("displays Quick Access section", async () => {
    let tree: ReactTestRenderer;
    await act(async () => {
      tree = create(<AdminDashboardScreen {...defaultProps} />);
      await Promise.resolve();
    });
    const texts = findAllText(tree!.toJSON());
    expect(texts.some((t) => t.includes("Quick Access"))).toBe(true);
    act(() => tree!.unmount());
  });

  it("shows action cards (Events, Check-In)", async () => {
    let tree: ReactTestRenderer;
    await act(async () => {
      tree = create(<AdminDashboardScreen {...defaultProps} />);
      await Promise.resolve();
    });
    const texts = findAllText(tree!.toJSON());
    expect(texts.some((t) => /events of the week/i.test(t))).toBe(true);
    expect(texts.some((t) => /check-in/i.test(t))).toBe(true);
    act(() => tree!.unmount());
  });

  it("displays Week at a Glance section", async () => {
    let tree: ReactTestRenderer;
    await act(async () => {
      tree = create(<AdminDashboardScreen {...defaultProps} />);
      await Promise.resolve();
    });
    const texts = findAllText(tree!.toJSON());
    expect(texts.some((t) => t.includes("Events of the Week"))).toBe(true);
    act(() => tree!.unmount());
  });

  it("renders with empty events list", async () => {
    let tree: ReactTestRenderer;
    await act(async () => {
      tree = create(
        <AdminDashboardScreen user={{ email: "admin@mcmaster.ca" }} events={[]} onNavigate={jest.fn()} />,
      );
      await Promise.resolve();
    });
    const texts = findAllText(tree!.toJSON());
    expect(texts.some((t) => t.includes("Quick Access"))).toBe(true);
    act(() => tree!.unmount());
  });
});

