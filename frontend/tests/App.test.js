import { describe, it, expect } from "vitest";
import App from "../src/App.vue";
import { mountWithPlugins, createTestRouter } from "./testUtils.js";

describe("App.vue", () => {
  it("mounts the Vuetify application shell", async () => {
    const { wrapper } = await mountWithPlugins(App, {
      router: await createTestRouter("/"),
      global: {
        stubs: {
          "router-view": true,
        },
      },
    });

    expect(wrapper.find(".v-application").exists()).toBe(true);
  });
});

describe("App.vue — MenuBar visibility (Feature 2)", () => {
  it.each([
    ["/", true],
    ["/login", false],
    ["/register", false],
  ])("on %s the MenuBar shown = %s", async (path, shown) => {
    localStorage.setItem("user", JSON.stringify({ userId: 1, fName: "Jane", lName: "Doe", token: "t" }));
    const { wrapper } = await mountWithPlugins(App, {
      router: await createTestRouter(path),
      global: { stubs: { "router-view": true } },
    });

    expect(wrapper.find('[data-test="menu-user-name"]').exists()).toBe(shown);
  });
});
