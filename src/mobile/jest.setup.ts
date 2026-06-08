import React from "react";

function makeResponse(jsonData: unknown, init?: { ok?: boolean; status?: number }) {
  const ok = init?.ok ?? true;
  const status = init?.status ?? (ok ? 200 : 500);

  return {
    ok,
    status,
    async json() {
      return jsonData;
    },
  };
}

function buildRegistration(eventIdRaw: string) {
  const eventId = Number(eventIdRaw) || 1;

  return {
    event: {
      id: eventId,
      name: "Welcome Night",
      date: "2099-09-20T18:00:00.000Z",
      location: "Hall A",
      details: "<p>Event details</p>",
      maxAttendees: 200,
      attendeeCount: 25,
    },
    registration: {
      qrCode: `QR-${eventId}`,
      checkedIn: false,
      qrCheckedInAt: null,
      waiverSigned: false,
      photos: [],
    },
    user: {
      id: 1,
      firstName: "Test",
      lastName: "User",
      studentNumber: "400000000",
      address: "1 Main St",
      phoneNumber: "9055550100",
    },
  };
}

const mockApiFetch = jest.fn(async (path: string, options?: RequestInit) => {
  const method = String(options?.method || "GET").toUpperCase();

  if (path === "/api/profile") {
    return makeResponse({
      id: 1,
      firstName: "Test",
      lastName: "User",
      preferredName: "Tester",
      email: "test.user@mcmaster.ca",
      phoneNumber: "9055550100",
      dob: "2000-01-01",
      dietaryRestrictions: "None",
      emergencyContact: "Name: Parent | Relationship: Parent | Phone: 9055550123",
      mediaConsent: true,
      program: "Software Engineering",
      year: "4",
      studentNumber: "400000000",
      pronouns: "They/Them",
      updatedAt: "2026-04-01T00:00:00.000Z",
    });
  }

  if (path === "/api/users/me/registrations") {
    return makeResponse({
      events: [
        {
          eventId: 1,
          eventName: "Welcome Night",
          eventDate: "2099-09-20T18:00:00.000Z",
          eventLocation: "Hall A",
          qr: "QR-1",
        },
      ],
    });
  }

  const waiverMatch = path.match(/^\/api\/users\/me\/registrations\/([^/]+)\/waiver$/);
  if (waiverMatch) {
    if (method === "POST") {
      return makeResponse({ success: true });
    }
    return makeResponse({ waiver: null });
  }

  const registrationMatch = path.match(/^\/api\/users\/me\/registrations\/([^/]+)$/);
  if (registrationMatch) {
    return makeResponse(buildRegistration(registrationMatch[1]));
  }

  if (path === "/api/events/new") {
    return makeResponse([
      {
        id: 1,
        name: "Welcome Night",
        date: "2099-09-20T18:00:00.000Z",
        location: "Hall A",
        details: "<p>Details</p>",
        attendeeCount: 25,
        maxAttendees: 200,
      },
    ]);
  }

  if (/^\/api\/events\/\d+$/.test(path)) {
    return makeResponse({
      id: 1,
      name: "Welcome Night",
      date: "2099-09-20T18:00:00.000Z",
      location: "Hall A",
      details: "<p>Details</p>",
      attendeeCount: 25,
      maxAttendees: 200,
    });
  }

  if (/^\/api\/events\/\d+\/register$/.test(path)) {
    return makeResponse({ qr: "QR-REGISTERED" });
  }

  if (/^\/api\/events\/\d+\/feedback$/.test(path)) {
    return makeResponse({ success: true });
  }

  if (/^\/api\/events\/\d+\/song-requests\/\d+$/.test(path) && method === "DELETE") {
    return makeResponse({ success: true });
  }

  if (/^\/api\/events\/\d+\/song-requests$/.test(path)) {
    if (method === "POST") {
      return makeResponse({
        id: 5,
        trackName: "Blinding Lights",
        artistName: "The Weeknd",
        albumName: "After Hours",
        requestedBy: "test.user@mcmaster.ca",
        status: "pending",
        createdAt: "2026-04-01T00:00:00.000Z",
      });
    }

    return makeResponse([]);
  }

  if (path === "/api/itunes/trending") {
    return makeResponse({
      tracks: [{ id: "1", name: "Trending Song", artist: "Artist", album: "Album" }],
    });
  }

  if (path.startsWith("/api/itunes/search")) {
    return makeResponse({
      tracks: [{ id: "2", name: "Search Song", artist: "Search Artist", album: "Search Album" }],
    });
  }

  if (path === "/api/inbox") {
    return makeResponse([
      {
        id: 1,
        eventId: 1,
        eventName: "Welcome Night",
        message: "<p>Hello from MES</p>",
        createdAt: "2026-04-01T00:00:00.000Z",
        read: false,
      },
    ]);
  }

  if (/^\/api\/inbox\/\d+\/(read|unread)$/.test(path)) {
    return makeResponse({ success: true });
  }

  if (path === "/api/inbox/read-all") {
    return makeResponse({ success: true });
  }

  if (path === "/api/events/check-in") {
    return makeResponse({ name: "Test User", eventName: "Welcome Night" });
  }

  if (path === "/api/auth/logout") {
    return makeResponse({ success: true });
  }

  return makeResponse({}, { ok: false, status: 404 });
});

const mockApiFetchAdmin = jest.fn(async (path: string) => {
  if (path === "/api/analytics/overview") {
    return makeResponse({
      events: [
        {
          id: 1,
          name: "Welcome Night",
          date: "2099-09-20T18:00:00.000Z",
          location: "Hall A",
          attendeeCount: 25,
          waiverCount: 20,
          checkInCount: 10,
          waiverRate: 80,
          checkInRate: 40,
        },
      ],
    });
  }

  if (path.startsWith("/api/auth/profile?")) {
    return makeResponse({
      id: 1,
      firstName: "Admin",
      lastName: "User",
      preferredName: "Admin",
      email: "admin@mcmaster.ca",
      phoneNumber: "9055550100",
      dob: "1999-01-01",
      dietaryRestrictions: "None",
      emergencyContact: "Name: Parent | Relationship: Parent | Phone: 9055550123",
      mediaConsent: true,
      program: "Software Engineering",
      year: "4",
      studentNumber: "400000001",
      pronouns: "They/Them",
      updatedAt: "2026-04-01T00:00:00.000Z",
    });
  }

  if (path === "/api/auth/admin-access") {
    return makeResponse({
      admins: [
        {
          id: 1,
          email: "admin@mcmaster.ca",
          first_name: "Admin",
          last_name: "User",
          preferred_name: "Admin",
          admin: true,
        },
      ],
      requests: [
        {
          id: 2,
          email: "requester@mcmaster.ca",
          first_name: "Request",
          last_name: "User",
          preferred_name: null,
          requestedAdminAccess: true,
        },
      ],
    });
  }

  if (/^\/api\/auth\/admin-access\/\d+\/(approve|deny|revoke)$/.test(path)) {
    return makeResponse({ success: true });
  }

  if (/^\/api\/events\/\d+\/attendees$/.test(path)) {
    return makeResponse([
      {
        id: 1,
        name: "Test User",
        email: "test.user@mcmaster.ca",
        waiverSigned: true,
        checkedIn: false,
        checkedInAt: null,
      },
    ]);
  }

  if (/^\/api\/auth\/users\/\d+$/.test(path)) {
    return makeResponse({
      id: 1,
      firstName: "Admin",
      lastName: "User",
      preferredName: "Admin",
      email: "admin@mcmaster.ca",
      phoneNumber: "9055550100",
      dob: "1999-01-01",
      dietaryRestrictions: "None",
      emergencyContact: "Name: Parent | Relationship: Parent | Phone: 9055550123",
      mediaConsent: true,
      program: "Software Engineering",
      year: "4",
      studentNumber: "400000001",
      pronouns: "They/Them",
      updatedAt: "2026-04-01T00:00:00.000Z",
    });
  }

  return makeResponse({}, { ok: false, status: 404 });
});

try {
  require.resolve("react-native/Libraries/Animated/NativeAnimatedHelper");
  jest.mock("react-native/Libraries/Animated/NativeAnimatedHelper");
} catch {
  // Module not available in this react-native version
}

jest.mock("@expo/vector-icons", () => {
  const React = require("react");
  const { Text } = require("react-native");
  return {
    Ionicons: ({ name }: { name: string }) => React.createElement(Text, null, `icon-${name}`),
  };
});

jest.mock("react-native-safe-area-context", () => {
  const React = require("react");
  return {
    SafeAreaProvider: ({ children }: { children: React.ReactNode }) => children,
    useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
  };
});

jest.mock("expo-camera", () => {
  const React = require("react");
  const { View } = require("react-native");
  return {
    CameraView: ({ children }: { children?: React.ReactNode }) => React.createElement(View, null, children),
    Camera: {
      requestCameraPermissionsAsync: jest.fn(async () => ({ status: "granted" })),
    },
  };
});

jest.mock("react-native-render-html", () => {
  const React = require("react");
  const { Text } = require("react-native");
  const RenderHtml = ({ source }: { source?: { html?: string } }) =>
    React.createElement(Text, null, source?.html ? "html" : "empty-html");

  return {
    __esModule: true,
    default: RenderHtml,
    defaultSystemFonts: [],
  };
});

jest.mock("./src/components/QRModal", () => {
  const React = require("react");
  const { View } = require("react-native");
  return {
    __esModule: true,
    default: () => React.createElement(View, null),
  };
});

jest.mock("./src/contexts/AuthContext", () => ({
  useAuth: () => ({
    user: { id: 1, email: "admin@mcmaster.ca", role: "admin" },
    requestOtp: jest.fn(async () => ({ success: true, devOtp: "ABC123" })),
    verifyOtp: jest.fn(async () => ({ success: true })),
    requestAdminAccess: jest.fn(async () => ({ success: true })),
    logout: jest.fn(async () => {}),
    forceLogout: jest.fn(async () => {}),
    isLoading: false,
  }),
}));

// Expose mocks globally so test files can access them
(globalThis as any).mockApiFetch = mockApiFetch;
(globalThis as any).mockApiFetchAdmin = mockApiFetchAdmin;

jest.mock("./src/constants/api", () => ({
  API_BASE_URL: "http://localhost:3125",
  ADMIN_API_BASE_URL: "http://localhost:3125",
  setToken: jest.fn(),
  setAdminToken: jest.fn(),
  getToken: jest.fn(() => "token"),
  getAdminToken: jest.fn(() => "admin-token"),
  apiFetch: (...args: [string, RequestInit?]) => mockApiFetch(...args),
  apiFetchAdmin: (...args: [string, RequestInit?]) => mockApiFetchAdmin(...args),
}));

jest.mock("@react-navigation/native", () => {
  const actual = jest.requireActual("@react-navigation/native");
  const navigation = {
    navigate: jest.fn(),
    goBack: jest.fn(),
    addListener: jest.fn(() => jest.fn()),
    getParent: jest.fn(() => ({ navigate: jest.fn() })),
  };

  return {
    ...actual,
    useNavigation: () => navigation,
    useRoute: () => ({
      key: "mock-route",
      name: "EventRegistration",
      params: { eventId: 1, eventName: "Welcome Night" },
    }),
    useFocusEffect: (cb: () => any) => {
      const React = require("react");
      React.useEffect(() => { const cleanup = cb(); return typeof cleanup === "function" ? cleanup : undefined; }, []);
    },
  };
});

beforeEach(() => {
  mockApiFetch.mockClear();
  mockApiFetchAdmin.mockClear();
});
