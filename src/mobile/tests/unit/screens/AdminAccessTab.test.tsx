import React from "react";
import { act, create, ReactTestRenderer } from "react-test-renderer";
import AdminAccessTab from "../../../src/screens/AdminAccessTab";
import { makeAdminUser } from "./screen-test-helpers";

function findAllText(node: any): string[] {
  const texts: string[] = [];
  if (!node) return texts;
  if (typeof node === "string") return [node];
  if (Array.isArray(node)) { node.forEach((n) => texts.push(...findAllText(n))); return texts; }
  if (node.children) node.children.forEach((c: any) => texts.push(...findAllText(c)));
  return texts;
}

describe("AdminAccessTab", () => {
  const defaultProps = {
    admins: [makeAdminUser({ id: 1, email: "admin@mcmaster.ca", firstName: "Admin", lastName: "User" })],
    adminRequests: [makeAdminUser({ id: 2, email: "requester@mcmaster.ca", firstName: "Request", lastName: "User" })],
    currentUserEmail: "admin@mcmaster.ca",
    onReload: jest.fn(async () => {}),
  };

  beforeEach(() => { defaultProps.onReload.mockClear(); });

  it("exports a screen component", () => {
    expect(AdminAccessTab).toBeDefined();
    expect(typeof AdminAccessTab).toBe("function");
  });

  it("renders without crashing", async () => {
    let tree: ReactTestRenderer;
    await act(async () => {
      tree = create(<AdminAccessTab {...defaultProps} />);
      await Promise.resolve();
    });
    expect(tree!.toJSON()).toBeTruthy();
    act(() => tree!.unmount());
  });

  it("displays Admin Access header", async () => {
    let tree: ReactTestRenderer;
    await act(async () => {
      tree = create(<AdminAccessTab {...defaultProps} />);
      await Promise.resolve();
    });
    const texts = findAllText(tree!.toJSON());
    expect(texts.some((t) => t.includes("Admin Access"))).toBe(true);
    act(() => tree!.unmount());
  });

  it("displays current admins section", async () => {
    let tree: ReactTestRenderer;
    await act(async () => {
      tree = create(<AdminAccessTab {...defaultProps} />);
      await Promise.resolve();
    });
    const texts = findAllText(tree!.toJSON());
    expect(texts.some((t) => t.includes("Current Admins"))).toBe(true);
    act(() => tree!.unmount());
  });

  it("displays admin email", async () => {
    let tree: ReactTestRenderer;
    await act(async () => {
      tree = create(<AdminAccessTab {...defaultProps} />);
      await Promise.resolve();
    });
    const texts = findAllText(tree!.toJSON());
    expect(texts.some((t) => t.includes("admin@mcmaster.ca"))).toBe(true);
    act(() => tree!.unmount());
  });

  it("displays pending request user", async () => {
    let tree: ReactTestRenderer;
    await act(async () => {
      tree = create(<AdminAccessTab {...defaultProps} />);
      await Promise.resolve();
    });
    const texts = findAllText(tree!.toJSON());
    expect(texts.some((t) => t.includes("requester@mcmaster.ca"))).toBe(true);
    act(() => tree!.unmount());
  });

  it("renders with empty lists", async () => {
    let tree: ReactTestRenderer;
    await act(async () => {
      tree = create(
        <AdminAccessTab admins={[]} adminRequests={[]} currentUserEmail="a@b.com" onReload={jest.fn(async () => {})} />,
      );
      await Promise.resolve();
    });
    const texts = findAllText(tree!.toJSON());
    expect(texts.some((t) => /no active admins/i.test(t))).toBe(true);
    act(() => tree!.unmount());
  });
});

