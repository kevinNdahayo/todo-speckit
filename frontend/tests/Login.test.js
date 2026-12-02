/**
 * Feature 1 — User Authentication & Session Management
 * Spec: features/feature-1-user-auth.md
 */
import { describe, it, expect, vi, beforeEach } from "vitest";
import { flushPromises } from "@vue/test-utils";
import Login from "../src/views/Login.vue";
import authServices from "../src/services/authServices.js";
import { mountWithPlugins, createTestRouter } from "./testUtils.js";

vi.mock("../src/services/authServices.js", () => ({
  default: { registerUser: vi.fn(), loginUser: vi.fn(), logoutUser: vi.fn() },
}));

async function mountLogin() {
  const router = await createTestRouter("/login");
  return mountWithPlugins(Login, { router });
}

async function submit(wrapper, username, password) {
  await wrapper.find('[data-test="username"] input').setValue(username);
  await wrapper.find('[data-test="password"] input').setValue(password);
  await wrapper.find("form").trigger("submit");
  await flushPromises();
}

beforeEach(() => {
  vi.clearAllMocks();
  localStorage.clear();
});

describe("Feature 1 — Login view", () => {
  describe("US-1.2 — Sign in", () => {
    it("User signs in with valid credentials", async () => {
      const payload = { userId: 1, username: "jdoe", role: "worker", token: "abc" };
      authServices.loginUser.mockResolvedValue({ data: payload });
      const { wrapper, router } = await mountLogin();

      await submit(wrapper, " jdoe ", "password123");

      expect(authServices.loginUser).toHaveBeenCalledWith({ username: "jdoe", password: "password123" });
      expect(JSON.parse(localStorage.getItem("user"))).toEqual(payload);
      expect(router.currentRoute.value.name).toBe("home");
    });

    it("User signs in with invalid password", async () => {
      authServices.loginUser.mockRejectedValue({ response: { status: 401, data: { message: "Invalid username or password." } } });
      const { wrapper, router } = await mountLogin();

      await submit(wrapper, "jdoe", "wrong-password");

      const alert = wrapper.find('[data-test="login-error"]');
      expect(alert.classes()).toContain("v-alert");
      expect(alert.text()).toContain("Invalid username or password.");
      expect(router.currentRoute.value.name).toBe("login");
      expect(localStorage.getItem("user")).toBeNull();
    });

    it("User signs in with missing username", async () => {
      const { wrapper } = await mountLogin();
      await submit(wrapper, "  ", "password123");

      expect(wrapper.text()).toContain("Username is required.");
      expect(authServices.loginUser).not.toHaveBeenCalled();
    });

    it("User signs in with missing password", async () => {
      const { wrapper } = await mountLogin();
      await submit(wrapper, "jdoe", "");

      expect(wrapper.text()).toContain("Password is required.");
      expect(authServices.loginUser).not.toHaveBeenCalled();
    });
  });
});
