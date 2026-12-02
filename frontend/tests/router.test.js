/**
 * Feature 1 — User Authentication & Session Management
 * Spec: features/feature-1-user-auth.md
 * Also covers Feature 2 (features/feature-2-todo-list-management.md) dashboard guard.
 */
import { describe, it, expect, beforeEach } from "vitest";
import { createRouter, createMemoryHistory } from "vue-router";
import { authGuard } from "../src/router.js";

const stub = { template: "<div />" };

function makeRouter() {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: "/", name: "home", component: stub },
      { path: "/login", name: "login", component: stub },
      { path: "/register", name: "register", component: stub },
    ],
  });
  router.beforeEach(authGuard);
  return router;
}

beforeEach(() => {
  localStorage.clear();
});

describe("Feature 1 — Router guard", () => {
  describe("US-1.3 — Stay signed in across page loads", () => {
    it("Signed-in user visits login page", async () => {
      localStorage.setItem("user", JSON.stringify({ userId: 1, token: "abc" }));
      const router = makeRouter();

      await router.push("/login");

      expect(router.currentRoute.value.name).toBe("home");
    });

    it("keeps a signed-in user on the home page after a reload", async () => {
      localStorage.setItem("user", JSON.stringify({ userId: 1, token: "abc" }));
      const router = makeRouter();

      await router.push("/");

      expect(router.currentRoute.value.name).toBe("home");
    });
  });

  describe("US-1.5 — Block unauthenticated access", () => {
    it("Unauthenticated user accesses a protected route", async () => {
      const router = makeRouter();

      await router.push("/");
      expect(router.currentRoute.value.name).toBe("login");

      await router.push("/register");
      expect(router.currentRoute.value.name).toBe("register");
    });
  });
});

describe("Feature 2 — Router guard", () => {
  describe("US-2.5 — Private lists only", () => {
    it("Unauthenticated user accesses the dashboard", async () => {
      const router = makeRouter();

      await router.push({ name: "home" });

      expect(router.currentRoute.value.name).toBe("login");
    });
  });
});
