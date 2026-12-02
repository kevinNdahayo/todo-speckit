/**
 * Feature 4 — User Profile Management
 * Spec: features/feature-4-user-profile-management.md
 */
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { h } from "vue";
import { VApp } from "vuetify/components";
import MenuBar from "../src/components/MenuBar.vue";
import authServices from "../src/services/authServices.js";
import userServices from "../src/services/userServices.js";
import { mountWithPlugins } from "./testUtils.js";
import { q, settle, click, type, clearBody } from "./dashboardUtils.js";

vi.mock("../src/services/authServices.js", () => ({
  default: { registerUser: vi.fn(), loginUser: vi.fn(), logoutUser: vi.fn() },
}));
vi.mock("../src/services/userServices.js", () => ({
  default: { getUser: vi.fn(), updateUser: vi.fn() },
}));

const session = {
  userId: 1,
  username: "jdoe",
  email: "jane@example.com",
  fName: "Jane",
  lName: "Doe",
  role: "worker",
  token: "abc",
};
const profile = { id: 1, fName: "Jane", lName: "Doe", email: "jane@example.com", username: "jdoe", role: "worker" };

const Shell = { render: () => h(VApp, () => h(MenuBar)) };
let wrapper;
let router;

async function mountMenuBar() {
  ({ wrapper, router } = await mountWithPlugins(Shell, { attachTo: document.body }));
  await settle();
}

async function openDropdown() {
  await click('[data-test="profile-menu"]');
}

async function openEditDialog() {
  await openDropdown();
  await click('[data-test="edit-profile"]');
}

const field = (name) => q(`[data-test="profile-${name}"] input`);
const storedUser = () => JSON.parse(localStorage.getItem("user"));

beforeEach(() => {
  vi.clearAllMocks();
  localStorage.clear();
  localStorage.setItem("user", JSON.stringify(session));
  userServices.getUser.mockResolvedValue({ data: profile });
});

afterEach(() => {
  wrapper?.unmount();
  wrapper = undefined;
  clearBody();
});

describe("Feature 4 — MenuBar profile", () => {
  describe("US-4.1 — View profile from the menu bar", () => {
    it("User opens the profile dropdown from the menu bar", async () => {
      await mountMenuBar();
      expect(q('[data-test="profile-dropdown"]')).toBeNull();

      await openDropdown();

      const dropdown = q('[data-test="profile-dropdown"]');
      expect(dropdown).not.toBeNull();
      expect(q('[data-test="profile-summary"]').textContent).toContain("Jane Doe");
      expect(dropdown.textContent).toContain("jdoe");
      expect(dropdown.textContent).toContain("jane@example.com");
      expect(q('[data-test="edit-profile"]').textContent).toContain("Edit Profile");
      expect(q('[data-test="edit-profile"]').classList).toContain("oc-cta");
      expect(q('[data-test="log-out"]').textContent).toContain("Log out");
    });
  });

  describe("US-4.2 — Edit profile", () => {
    it("User opens the edit profile dialog", async () => {
      await mountMenuBar();
      await openEditDialog();

      expect(q('[data-test="edit-profile-dialog"]')).not.toBeNull();
      expect(userServices.getUser).toHaveBeenCalledWith(1);
      expect(field("fName").value).toBe("Jane");
      expect(field("lName").value).toBe("Doe");
      expect(field("email").value).toBe("jane@example.com");
      expect(field("username").value).toBe("jdoe");
      expect(field("password").value).toBe("");
    });

    it("User cancels the edit profile dialog", async () => {
      await mountMenuBar();
      await openEditDialog();

      await type('[data-test="profile-fName"]', "Changed");
      await click('[data-test="profile-cancel"]');

      expect(userServices.updateUser).not.toHaveBeenCalled();
      expect(storedUser()).toEqual(session);
      expect(wrapper.findComponent({ name: "EditProfileDialog" }).props("modelValue")).toBe(false);
    });

    it("User saves profile changes", async () => {
      const updated = { ...profile, fName: "Janet", lName: "Smith", email: "janet@example.com", username: "jsmith" };
      userServices.updateUser.mockResolvedValue({ data: updated });
      await mountMenuBar();
      await openEditDialog();

      await type('[data-test="profile-fName"]', " Janet ");
      await type('[data-test="profile-lName"]', "Smith");
      await type('[data-test="profile-email"]', "janet@example.com");
      await type('[data-test="profile-username"]', "jsmith");
      await click('[data-test="profile-save"]');

      expect(userServices.updateUser).toHaveBeenCalledWith(1, {
        fName: "Janet",
        lName: "Smith",
        email: "janet@example.com",
        username: "jsmith",
      });
      expect(storedUser()).toMatchObject({ userId: 1, token: "abc", fName: "Janet", lName: "Smith", username: "jsmith" });
      expect(wrapper.findComponent({ name: "EditProfileDialog" }).props("modelValue")).toBe(false);

      await openDropdown();
      const dropdown = q('[data-test="profile-dropdown"]').textContent;
      expect(dropdown).toContain("Janet Smith");
      expect(dropdown).toContain("jsmith");
      expect(dropdown).toContain("janet@example.com");
    });

    it("User saves profile with invalid email format", async () => {
      await mountMenuBar();
      await openEditDialog();

      await type('[data-test="profile-email"]', "notanemail");
      await click('[data-test="profile-save"]');

      expect(document.body.textContent).toContain("Enter a valid email address.");
      expect(userServices.updateUser).not.toHaveBeenCalled();
    });

    it("User saves profile with mismatched passwords", async () => {
      await mountMenuBar();
      await openEditDialog();

      await type('[data-test="profile-password"]', "newpassword123");
      await type('[data-test="profile-confirmPassword"]', "different123");
      await click('[data-test="profile-save"]');

      expect(document.body.textContent).toContain("Passwords do not match.");
      expect(userServices.updateUser).not.toHaveBeenCalled();
    });

    it("User saves profile with a password that is too short", async () => {
      await mountMenuBar();
      await openEditDialog();

      await type('[data-test="profile-password"]', "short");
      await type('[data-test="profile-confirmPassword"]', "short");
      await click('[data-test="profile-save"]');

      expect(document.body.textContent).toContain("Password must be at least 8 characters.");
      expect(userServices.updateUser).not.toHaveBeenCalled();
    });

    it("sends a valid new password with the update", async () => {
      userServices.updateUser.mockResolvedValue({ data: profile });
      await mountMenuBar();
      await openEditDialog();

      await type('[data-test="profile-password"]', "newpassword123");
      await type('[data-test="profile-confirmPassword"]', "newpassword123");
      await click('[data-test="profile-save"]');

      expect(userServices.updateUser).toHaveBeenCalledWith(1, expect.objectContaining({ password: "newpassword123" }));
    });

    it("Profile update API returns an error", async () => {
      userServices.updateUser.mockRejectedValue({ response: { status: 400, data: { message: "Username is already taken." } } });
      await mountMenuBar();
      await openEditDialog();

      await click('[data-test="profile-save"]');

      const alert = q('[data-test="profile-error"]');
      expect(alert.classList).toContain("v-alert");
      expect(alert.textContent).toContain("Username is already taken.");
      expect(wrapper.findComponent({ name: "EditProfileDialog" }).props("modelValue")).toBe(true);
      expect(storedUser()).toEqual(session);
    });
  });

  describe("US-4.3 — Log out from profile", () => {
    it("User logs out from the profile dropdown", async () => {
      authServices.logoutUser.mockResolvedValue({ data: {} });
      await mountMenuBar();
      await openDropdown();

      await click('[data-test="log-out"]');

      expect(authServices.logoutUser).toHaveBeenCalledTimes(1);
      expect(localStorage.getItem("user")).toBeNull();
      expect(router.currentRoute.value.name).toBe("login");
    });
  });

  describe("US-4.4 — Single logout entry point", () => {
    it("Menu bar does not show Sign out", async () => {
      await mountMenuBar();

      const bar = q(".v-app-bar");
      expect(bar).not.toBeNull();
      expect(bar.textContent).not.toMatch(/Sign out/i);
      expect(bar.textContent).not.toMatch(/Log out/i);
      expect(q('[data-test="profile-menu"]')).not.toBeNull();
    });
  });
});
