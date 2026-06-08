/// <reference types="jest" />
import {
  NAME_REGEX,
  EMAIL_REGEX,
  STUDENT_NUMBER_REGEX,
  PHONE_ALLOWED_REGEX,
  RELATIONSHIP_REGEX,
  PROGRAM_OPTIONS,
  YEAR_OPTIONS,
  PRONOUN_OPTIONS,
  DIETARY_OPTIONS,
  VALID_YEARS,
  VALID_PRONOUNS,
  VALID_PROGRAMS,
  VALID_DIETARY,
} from "../../../src/screens/adminTypes";

import type {
  AdminPage,
  EventLite,
  AdminProfile,
  AdminAccessUser,
  AdminAccessPayload,
  AnalyticsOverview,
  AdminProfileForm,
  FieldErrors,
  SaveToast,
  SelectOption,
} from "../../../src/screens/adminTypes";

describe("adminTypes", () => {
  // ─── Regex patterns ─────────────────────────────────────────────────────
  describe("NAME_REGEX", () => {
    it("matches valid names", () => {
      expect(NAME_REGEX.test("Alice")).toBe(true);
      expect(NAME_REGEX.test("Mary-Jane")).toBe(true);
      expect(NAME_REGEX.test("O'Brien")).toBe(true);
      expect(NAME_REGEX.test("Van Der Berg")).toBe(true);
    });

    it("rejects invalid names", () => {
      expect(NAME_REGEX.test("")).toBe(false);
      expect(NAME_REGEX.test("123")).toBe(false);
      expect(NAME_REGEX.test("A@B")).toBe(false);
    });
  });

  describe("EMAIL_REGEX", () => {
    it("matches valid emails", () => {
      expect(EMAIL_REGEX.test("user@mcmaster.ca")).toBe(true);
      expect(EMAIL_REGEX.test("a.b@example.com")).toBe(true);
    });

    it("rejects invalid emails", () => {
      expect(EMAIL_REGEX.test("")).toBe(false);
      expect(EMAIL_REGEX.test("no-at-sign")).toBe(false);
      expect(EMAIL_REGEX.test("@no-local.com")).toBe(false);
    });
  });

  describe("STUDENT_NUMBER_REGEX", () => {
    it("matches digits only", () => {
      expect(STUDENT_NUMBER_REGEX.test("400123456")).toBe(true);
    });

    it("rejects non-digits", () => {
      expect(STUDENT_NUMBER_REGEX.test("abc")).toBe(false);
      expect(STUDENT_NUMBER_REGEX.test("400-123")).toBe(false);
    });
  });

  describe("PHONE_ALLOWED_REGEX", () => {
    it("matches valid phone numbers", () => {
      expect(PHONE_ALLOWED_REGEX.test("9055551234")).toBe(true);
      expect(PHONE_ALLOWED_REGEX.test("+1 (905) 555-1234")).toBe(true);
    });

    it("rejects invalid phone numbers", () => {
      expect(PHONE_ALLOWED_REGEX.test("123")).toBe(false);
      expect(PHONE_ALLOWED_REGEX.test("abc-defg")).toBe(false);
    });
  });

  describe("RELATIONSHIP_REGEX", () => {
    it("matches valid relationships", () => {
      expect(RELATIONSHIP_REGEX.test("Parent")).toBe(true);
      expect(RELATIONSHIP_REGEX.test("Brother/Sister")).toBe(true);
      expect(RELATIONSHIP_REGEX.test("Aunt&Uncle")).toBe(true);
    });

    it("rejects invalid relationships", () => {
      expect(RELATIONSHIP_REGEX.test("")).toBe(false);
      expect(RELATIONSHIP_REGEX.test("123")).toBe(false);
    });
  });

  // ─── Select options ─────────────────────────────────────────────────────
  describe("select option arrays", () => {
    it("PROGRAM_OPTIONS has entries", () => {
      expect(PROGRAM_OPTIONS.length).toBeGreaterThan(1);
      expect(PROGRAM_OPTIONS[0]).toHaveProperty("label");
      expect(PROGRAM_OPTIONS[0]).toHaveProperty("value");
    });

    it("YEAR_OPTIONS has entries", () => {
      expect(YEAR_OPTIONS.length).toBeGreaterThan(1);
    });

    it("PRONOUN_OPTIONS has entries", () => {
      expect(PRONOUN_OPTIONS.length).toBeGreaterThan(1);
    });

    it("DIETARY_OPTIONS has entries", () => {
      expect(DIETARY_OPTIONS.length).toBeGreaterThan(1);
    });
  });

  // ─── Validation sets ────────────────────────────────────────────────────
  describe("validation sets", () => {
    it("VALID_YEARS contains expected values", () => {
      expect(VALID_YEARS.has("1")).toBe(true);
      expect(VALID_YEARS.has("4")).toBe(true);
      expect(VALID_YEARS.has("PhD")).toBe(true);
      expect(VALID_YEARS.has("99")).toBe(false);
    });

    it("VALID_PRONOUNS contains expected values", () => {
      expect(VALID_PRONOUNS.has("She/Her")).toBe(true);
      expect(VALID_PRONOUNS.has("He/Him")).toBe(true);
      expect(VALID_PRONOUNS.has("Invalid")).toBe(false);
    });

    it("VALID_PROGRAMS contains expected values", () => {
      expect(VALID_PROGRAMS.has("Software Engineering")).toBe(true);
      expect(VALID_PROGRAMS.has("Computer Science")).toBe(true);
      expect(VALID_PROGRAMS.has("Fake Program")).toBe(false);
    });

    it("VALID_DIETARY contains expected values", () => {
      expect(VALID_DIETARY.has("None")).toBe(true);
      expect(VALID_DIETARY.has("Vegan")).toBe(true);
      expect(VALID_DIETARY.has("NotADiet")).toBe(false);
    });
  });

  // ─── Type exports exist ─────────────────────────────────────────────────
  describe("type exports", () => {
    it("types are importable (compile-time check)", () => {
      const page: AdminPage = "main";
      const option: SelectOption = { label: "A", value: "a" };
      const toast: SaveToast = { type: "success", message: "ok" };
      expect(page).toBe("main");
      expect(option.label).toBe("A");
      expect(toast!.type).toBe("success");
    });
  });
});
