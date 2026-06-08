import React from "react";
import { act, create, ReactTestRenderer } from "react-test-renderer";

export function makeNavigation(overrides: Record<string, unknown> = {}) {
  return {
    navigate: jest.fn(),
    goBack: jest.fn(),
    addListener: jest.fn(() => jest.fn()),
    getParent: jest.fn(() => ({ navigate: jest.fn() })),
    ...overrides,
  } as any;
}

export function makeRoute(params: Record<string, unknown> = { eventId: "1" }) {
  return {
    key: "mock-route",
    name: "mock",
    params,
  } as any;
}

export function makeAdminEvent(overrides: Record<string, unknown> = {}) {
  return {
    id: 1,
    name: "Welcome Night",
    date: "2099-09-20T18:00:00.000Z",
    location: "Hall A",
    attendeeCount: 25,
    waiverCount: 20,
    checkInCount: 10,
    waiverRate: 80,
    checkInRate: 40,
    ...overrides,
  };
}

export function makeAdminProfile(overrides: Record<string, unknown> = {}) {
  return {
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
    ...overrides,
  };
}

export function makeAdminUser(overrides: Record<string, unknown> = {}) {
  return {
    id: 2,
    firstName: "Request",
    lastName: "User",
    preferredName: null,
    email: "requester@mcmaster.ca",
    phoneNumber: null,
    dob: null,
    dietaryRestrictions: null,
    emergencyContact: null,
    mediaConsent: null,
    program: null,
    year: null,
    studentNumber: null,
    pronouns: null,
    ...overrides,
  };
}

export async function renderScreen(element: React.ReactElement) {
  let tree: ReactTestRenderer;

  await act(async () => {
    tree = create(element);
    await Promise.resolve();
  });

  expect(tree!.toJSON()).toBeTruthy();

  act(() => {
    tree!.unmount();
  });
}
