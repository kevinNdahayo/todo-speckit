/**
 * Feature 1 — User Authentication & Session Management
 * Spec: features/feature-1-user-auth.md
 */
import { describe, it, expect, vi, beforeEach } from "vitest";
import { flushPromises } from "@vue/test-utils";
import Register from "../src/views/Register.vue";
import authServices from "../src/services/authServices.js";
import { mountWithPlugins, createTestRouter } from "./testUtils.js";

vi.mock("../src/services/authServices.js", () => ({
  default: { registerUser: vi.fn(), loginUser: vi.fn(), logoutUser: vi.fn() },
}));

const valid = {
  fName: "Jane",
  lName: "Doe",
  email: "jane@example.com",
  username: "jdoe",
  password: "password123",
  confirmPassword: "password123",
};

async function mountRegister() {
  const router = await createTestRouter("/register");
  return mountWithPlugins(Register, { router });
}

async function fillAndSubmit(wrapper, overrides = {}) {
  const values = { ...valid, ...overrides };
  for (const [field, value] of Object.entries(values)) {
    await wrapper.find(`[data-test="${field}"] input`).setValue(value);
  }
  await wrapper.find("form").trigger("submit");
  await flushPromises();
}

beforeEach(() => {
  vi.clearAllMocks();
  localStorage.clear();
});

describe("Feature 1 — Register view", () => {
  describe("US-1.1 — Register an account", () => {
    it("User registers with valid information", async () => {
      const payload = { userId: 1, username: "jdoe", email: "jane@example.com", fName: "Jane", lName: "Doe", role: "worker", token: "t" };
      authServices.registerUser.mockResolvedValue({ data: payload });
      const { wrapper, router } = await mountRegister();

      await fillAndSubmit(wrapper, { username: "  jdoe  " });

      expect(authServices.registerUser).toHaveBeenCalledWith({
        fName: "Jane",
        lName: "Doe",
        email: "jane@example.com",
        username: "jdoe",
        password: "password123",
      });
      expect(JSON.parse(localStorage.getItem("user"))).toEqual(payload);
      expect(router.currentRoute.value.name).toBe("home");
    });

    it("User submits registration with missing email", async () => {
      const { wrapper } = await mountRegister();
      await fillAndSubmit(wrapper, { email: "" });

      expect(wrapper.text()).toContain("Email is required.");
      expect(authServices.registerUser).not.toHaveBeenCalled();
    });

    it("User submits registration with invalid email format", async () => {
      const { wrapper } = await mountRegister();
      await fillAndSubmit(wrapper, { email: "notanemail" });

      expect(wrapper.text()).toContain("Enter a valid email address.");
      expect(authServices.registerUser).not.toHaveBeenCalled();
    });

    it("User submits registration with missing username", async () => {
      const { wrapper } = await mountRegister();
      await fillAndSubmit(wrapper, { username: "   " });

      expect(wrapper.text()).toContain("Username is required.");
      expect(authServices.registerUser).not.toHaveBeenCalled();
    });

    it("User submits registration with password too short", async () => {
      const { wrapper } = await mountRegister();
      await fillAndSubmit(wrapper, { password: "short12", confirmPassword: "short12" });

      expect(wrapper.text()).toContain("Password must be at least 8 characters.");
      expect(authServices.registerUser).not.toHaveBeenCalled();
    });

    it("User submits registration with mismatched passwords", async () => {
      const { wrapper } = await mountRegister();
      await fillAndSubmit(wrapper, { confirmPassword: "password124" });

      expect(wrapper.text()).toContain("Passwords do not match.");
      expect(authServices.registerUser).not.toHaveBeenCalled();
    });

    it("User registers with a duplicate username", async () => {
      authServices.registerUser.mockRejectedValue({ response: { status: 400, data: { message: "Username is already taken." } } });
      const { wrapper, router } = await mountRegister();

      await fillAndSubmit(wrapper);

      const alert = wrapper.find('[data-test="register-error"]');
      expect(alert.exists()).toBe(true);
      expect(alert.classes()).toContain("v-alert");
      expect(alert.text()).toContain("Username is already taken.");
      expect(localStorage.getItem("user")).toBeNull();
      expect(router.currentRoute.value.name).toBe("register");
    });

    it("User registers with a duplicate email", async () => {
      authServices.registerUser.mockRejectedValue({ response: { status: 400, data: { message: "Email is already registered." } } });
      const { wrapper } = await mountRegister();

      await fillAndSubmit(wrapper);

      expect(wrapper.find('[data-test="register-error"]').text()).toContain("Email is already registered.");
    });
  });
});
