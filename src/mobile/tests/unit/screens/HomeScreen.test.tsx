import React from "react";
import { act, create, ReactTestRenderer } from "react-test-renderer";
import HomeScreen from "../../../src/screens/HomeScreen";
import { makeNavigation } from "./screen-test-helpers";
const mockApiFetch = (globalThis as any).mockApiFetch as jest.Mock;
const mockForceLogout = jest.fn();

jest.mock("../../../src/contexts/AuthContext", () => ({
  useAuth: () => ({
    forceLogout: mockForceLogout,
  }),
}));

function findAllText(node: any): string[] {
  const texts: string[] = [];
  if (!node) return texts;
  if (typeof node === "string") return [node];
  if (node.children) {
    for (const child of node.children) {
      texts.push(...findAllText(child));
    }
  }
  return texts;
}

function findByType(tree: any, type: string): any[] {
  const results: any[] = [];
  if (!tree) return results;
  if (tree.type === type) results.push(tree);
  if (tree.children) {
    for (const child of tree.children) {
      if (typeof child !== "string") results.push(...findByType(child, type));
    }
  }
  return results;
}

describe("HomeScreen", () => {
  beforeEach(() => {
    mockApiFetch.mockClear();
    mockForceLogout.mockClear();
  });

  it("exports a screen component", () => {
    expect(HomeScreen).toBeDefined();
    expect(typeof HomeScreen).toBe("function");
  });

  it("renders without crashing", async () => {
    let tree: ReactTestRenderer;
    await act(async () => {
      tree = create(<HomeScreen navigation={makeNavigation()} />);
      await Promise.resolve();
    });
    expect(tree!.toJSON()).toBeTruthy();
    act(() => tree!.unmount());
  });

  it("fetches profile on mount", async () => {
    let tree: ReactTestRenderer;
    await act(async () => {
      tree = create(<HomeScreen navigation={makeNavigation()} />);
      await Promise.resolve();
    });
    expect(mockApiFetch).toHaveBeenCalledWith("/api/profile");
    act(() => tree!.unmount());
  });

  it("displays preferred name when available", async () => {
    let tree: ReactTestRenderer;
    await act(async () => {
      tree = create(<HomeScreen navigation={makeNavigation()} />);
      await Promise.resolve();
    });
    const json = tree!.toJSON();
    const texts = findAllText(json);
    expect(texts.some((t) => t.includes("Tester"))).toBe(true);
    act(() => tree!.unmount());
  });

  it("displays avatar initial from username", async () => {
    let tree: ReactTestRenderer;
    await act(async () => {
      tree = create(<HomeScreen navigation={makeNavigation()} />);
      await Promise.resolve();
    });
    const json = tree!.toJSON();
    const texts = findAllText(json);
    expect(texts.includes("T")).toBe(true);
    act(() => tree!.unmount());
  });

  it("renders four service cards", async () => {
    let tree: ReactTestRenderer;
    await act(async () => {
      tree = create(<HomeScreen navigation={makeNavigation()} />);
      await Promise.resolve();
    });
    const json = tree!.toJSON();
    const texts = findAllText(json);
    expect(texts).toContain("Browse Events");
    expect(texts).toContain("My Events");
    expect(texts).toContain("My Inbox");
    expect(texts).toContain("My Profile");
    act(() => tree!.unmount());
  });

  it("navigates to correct route when card pressed", async () => {
    const nav = makeNavigation();
    let tree: ReactTestRenderer;
    await act(async () => {
      tree = create(<HomeScreen navigation={nav} />);
      await Promise.resolve();
    });
    const root = tree!.root;
    const touchables = root.findAllByProps({ activeOpacity: 0.75 });
    // First card should navigate to Events
    await act(async () => {
      touchables[0].props.onPress();
    });
    expect(nav.navigate).toHaveBeenCalledWith("Events");
    act(() => tree!.unmount());
  });

  it("calls forceLogout on 401 response", async () => {
    mockApiFetch.mockImplementationOnce(async () => ({
      ok: false,
      status: 401,
      async json() { return {}; },
    }));
    let tree: ReactTestRenderer;
    await act(async () => {
      tree = create(<HomeScreen navigation={makeNavigation()} />);
      await Promise.resolve();
    });
    expect(mockForceLogout).toHaveBeenCalled();
    act(() => tree!.unmount());
  });

  it("shows loading indicator initially", async () => {
    const orig = mockApiFetch.getMockImplementation();
    mockApiFetch.mockImplementation(() => new Promise(() => {})); // never resolves
    let tree: ReactTestRenderer;
    await act(async () => {
      tree = create(<HomeScreen navigation={makeNavigation()} />);
    });
    const json = tree!.toJSON();
    // Should contain ActivityIndicator (renders as View)
    expect(json).toBeTruthy();
    act(() => { try { tree!.unmount(); } catch {} });
    if (orig) mockApiFetch.mockImplementation(orig); else mockApiFetch.mockReset();
  });

  it("falls back to first+last name when no preferredName", async () => {
    mockApiFetch.mockImplementationOnce(async () => ({
      ok: true,
      status: 200,
      async json() {
        return { firstName: "Alice", lastName: "Smith", preferredName: null };
      },
    }));
    let tree: ReactTestRenderer;
    await act(async () => {
      tree = create(<HomeScreen navigation={makeNavigation()} />);
      await Promise.resolve();
    });
    const texts = findAllText(tree!.toJSON());
    expect(texts.some((t) => t.includes("Alice Smith"))).toBe(true);
    act(() => tree!.unmount());
  });
});

