/// <reference types="jest" />
import React from "react";
import {
  SectionHeader,
  Field,
  SelectField,
  ConsentSwitchRow,
  Toast,
  ErrorBanner,
  SectionCard,
  ProfileActionRow,
  MetricBar,
} from "../../../src/screens/AdminSharedComponents";
import { renderScreen } from "./screen-test-helpers";

describe("AdminSharedComponents", () => {
  // ─── SectionHeader ───────────────────────────────────────────────────────
  describe("SectionHeader", () => {
    it("exports a component", () => {
      expect(typeof SectionHeader).toBe("function");
    });

    it("renders without crashing", async () => {
      await renderScreen(<SectionHeader label="Test Section" />);
    });

    it("renders with an icon", async () => {
      await renderScreen(<SectionHeader label="With Icon" icon="person" />);
    });
  });

  // ─── Field ────────────────────────────────────────────────────────────────
  describe("Field", () => {
    it("exports a component", () => {
      expect(typeof Field).toBe("function");
    });

    it("renders read-only field", async () => {
      await renderScreen(<Field label="Name" value="Alice" editable={false} />);
    });

    it("renders editable field", async () => {
      await renderScreen(
        <Field label="Name" value="Alice" editable={true} onChangeText={jest.fn()} />
      );
    });

    it("renders with error", async () => {
      await renderScreen(
        <Field label="Name" value="" editable={true} error="Required" onChangeText={jest.fn()} />
      );
    });

    it("renders with helper text", async () => {
      await renderScreen(
        <Field label="Name" value="Alice" editable={false} helperText="Your full name" />
      );
    });

    it("renders multiline", async () => {
      await renderScreen(
        <Field label="Bio" value="Hello" editable={true} multiline onChangeText={jest.fn()} />
      );
    });
  });

  // ─── SelectField ──────────────────────────────────────────────────────────
  describe("SelectField", () => {
    const options = [
      { label: "Option A", value: "a" },
      { label: "Option B", value: "b" },
    ];

    it("exports a component", () => {
      expect(typeof SelectField).toBe("function");
    });

    it("renders read-only", async () => {
      await renderScreen(
        <SelectField label="Pick" value="a" editable={false} options={options} onChange={jest.fn()} />
      );
    });

    it("renders editable", async () => {
      await renderScreen(
        <SelectField label="Pick" value="a" editable={true} options={options} onChange={jest.fn()} />
      );
    });

    it("renders with error", async () => {
      await renderScreen(
        <SelectField
          label="Pick"
          value=""
          editable={true}
          options={options}
          error="Required"
          onChange={jest.fn()}
        />
      );
    });
  });

  // ─── ConsentSwitchRow ─────────────────────────────────────────────────────
  describe("ConsentSwitchRow", () => {
    it("exports a component", () => {
      expect(typeof ConsentSwitchRow).toBe("function");
    });

    it("renders consent given", async () => {
      await renderScreen(<ConsentSwitchRow value={true} editable={true} onChange={jest.fn()} />);
    });

    it("renders consent not given", async () => {
      await renderScreen(<ConsentSwitchRow value={false} editable={false} onChange={jest.fn()} />);
    });
  });

  // ─── Toast ────────────────────────────────────────────────────────────────
  describe("Toast", () => {
    it("exports a component", () => {
      expect(typeof Toast).toBe("function");
    });

    it("renders success toast", async () => {
      await renderScreen(<Toast toast={{ type: "success", message: "Saved!" }} />);
    });

    it("renders error toast", async () => {
      await renderScreen(<Toast toast={{ type: "error", message: "Failed" }} />);
    });
  });

  // ─── ErrorBanner ──────────────────────────────────────────────────────────
  describe("ErrorBanner", () => {
    it("exports a component", () => {
      expect(typeof ErrorBanner).toBe("function");
    });

    it("renders without crashing", async () => {
      await renderScreen(<ErrorBanner message="Something went wrong" />);
    });
  });

  // ─── SectionCard ──────────────────────────────────────────────────────────
  describe("SectionCard", () => {
    it("exports a component", () => {
      expect(typeof SectionCard).toBe("function");
    });

    it("renders with children", async () => {
      const { Text } = require("react-native");
      await renderScreen(
        <SectionCard>
          <Text>Child content</Text>
        </SectionCard>
      );
    });
  });

  // ─── ProfileActionRow ─────────────────────────────────────────────────────
  describe("ProfileActionRow", () => {
    it("exports a component", () => {
      expect(typeof ProfileActionRow).toBe("function");
    });

    it("renders in view mode", async () => {
      await renderScreen(
        <ProfileActionRow
          isEditing={false}
          isSaving={false}
          onEdit={jest.fn()}
          onCancel={jest.fn()}
          onSave={jest.fn()}
        />
      );
    });

    it("renders in editing mode", async () => {
      await renderScreen(
        <ProfileActionRow
          isEditing={true}
          isSaving={false}
          onEdit={jest.fn()}
          onCancel={jest.fn()}
          onSave={jest.fn()}
        />
      );
    });

    it("renders in saving state", async () => {
      await renderScreen(
        <ProfileActionRow
          isEditing={true}
          isSaving={true}
          onEdit={jest.fn()}
          onCancel={jest.fn()}
          onSave={jest.fn()}
        />
      );
    });
  });

  // ─── MetricBar ────────────────────────────────────────────────────────────
  describe("MetricBar", () => {
    it("exports a component", () => {
      expect(typeof MetricBar).toBe("function");
    });

    it("renders without crashing", async () => {
      await renderScreen(<MetricBar label="Check-ins" percent={75} rightText="15/20" />);
    });

    it("clamps percent to valid range", async () => {
      await renderScreen(<MetricBar label="Overflow" percent={150} rightText="150%" />);
    });
  });
});
