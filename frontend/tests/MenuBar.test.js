/**
 * Feature 2 — Todo List Management (MenuBar with basic sign-out)
 * Spec: features/feature-2-todo-list-management.md
 */
import { describe, it, expect, vi, beforeEach } from "vitest";
import { flushPromises } from "@vue/test-utils";
import { h } from "vue";
import { VApp } from "vuetify/components";
import MenuBar from "../src/components/MenuBar.vue";
import authServices from "../src/services/authServices.js";
import { mountWithPlugins } from "./testUtils.js";

vi.mock("../src/services/authServices.js", () => ({
  default: { registerUser: vi.fn(), loginUser: vi.fn(), logoutUser: vi.fn() },
}));

const Shell = { render: () => h(VApp, () => h(MenuBar)) };

beforeEach(() => {
  vi.clearAllMocks();
  localStorage.clear();
  localStorage.setItem("user", JSON.stringify({ userId: 1, fName: "Jane", lName: "Doe", token: "abc" }));
});

describe("Feature 2 — MenuBar", () => {
  it("shows the signed-in user's name", async () => {
    const { wrapper } = await mountWithPlugins(Shell);
    expect(wrapper.find('[data-test="menu-user-name"]').text()).toBe("Jane Doe");
  });

  it("signs out: revokes the session, clears localStorage and routes to login", async () => {
    authServices.logoutUser.mockResolvedValue({ data: {} });
    const { wrapper, router } = await mountWithPlugins(Shell);

    await wrapper.find('[data-test="menu-sign-out"]').trigger("click");
    await flushPromises();

    expect(authServices.logoutUser).toHaveBeenCalledTimes(1);
    expect(localStorage.getItem("user")).toBeNull();
    expect(router.currentRoute.value.name).toBe("login");
  });
});
