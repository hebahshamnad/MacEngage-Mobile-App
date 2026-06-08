# Mobile App Testing Guide

Automated test suite for MacEngage mobile app using Jest with Expo preset.

## Test Coverage

- **Screen/UI Tests** – Component and navigation testing
- **API Route Tests** – Shared backend endpoint validation (`src/api`)
- **Authentication & RBAC Tests** – User authorization and role-based access control

## Run Tests

```bash
# from repo root
npm --prefix src/mobile test

# watch mode
npm --prefix src/mobile run test:watch

# mobile screen tests only
npm --prefix src/mobile run test:screen

# API route tests (includes auth + rbac tests)
npm --prefix src/mobile run test:api
```

## Specific Screen Tests

```bash
npm --prefix src/mobile run test -- tests/unit/screens/LoginScreen.test.tsx
npm --prefix src/mobile run test -- tests/unit/screens/HomeScreen.test.tsx
npm --prefix src/mobile run test -- tests/unit/screens/EventsScreen.test.tsx
npm --prefix src/mobile run test -- tests/unit/screens/MyEventsScreen.test.tsx
npm --prefix src/mobile run test -- tests/unit/screens/EventDetailsScreen.test.tsx
npm --prefix src/mobile run test -- tests/unit/screens/EventRegistrationScreen.test.tsx
npm --prefix src/mobile run test -- tests/unit/screens/WaiverScreen.test.tsx
npm --prefix src/mobile run test -- tests/unit/screens/PhotoGalleryScreen.test.tsx
npm --prefix src/mobile run test -- tests/unit/screens/FeedbackScreen.test.tsx
npm --prefix src/mobile run test -- tests/unit/screens/RequestSongsScreen.test.tsx
npm --prefix src/mobile run test -- tests/unit/screens/ProfileScreen.test.tsx
npm --prefix src/mobile run test -- tests/unit/screens/InboxScreen.test.tsx
npm --prefix src/mobile run test -- tests/unit/screens/AdminPortalScreen.test.tsx
npm --prefix src/mobile run test -- tests/unit/screens/AdminDashboardScreen.test.tsx
npm --prefix src/mobile run test -- tests/unit/screens/AdminEventManagerScreen.test.tsx
npm --prefix src/mobile run test -- tests/unit/screens/AdminProfileScreen.test.tsx
npm --prefix src/mobile run test -- tests/unit/screens/AdminAccessTab.test.tsx
npm --prefix src/mobile run test -- tests/unit/screens/AdminCheckInTab.test.tsx
```

## Specific API/Auth Tests

```bash
npm --prefix src/mobile run test -- tests/unit/api/routes/analytics.test.ts
npm --prefix src/mobile run test -- tests/unit/api/routes/events.test.ts
npm --prefix src/mobile run test -- tests/unit/api/routes/profile.test.ts
npm --prefix src/mobile run test -- tests/unit/api/routes/user-auth-rbac.test.ts
```

## Prerequisites

Install mobile dependencies before running tests:

```bash
cd src/mobile
npm install
```

Install workspace dependencies for the shared API package:

```bash
pnpm install
```
