import { createRouter, createWebHistory } from "vue-router";
import Utils from "./config/utils.js";
import Dashboard from "./views/Dashboard.vue";
import Login from "./views/Login.vue";
import Register from "./views/Register.vue";

export const routes = [
  { path: "/", name: "home", component: Dashboard },
  { path: "/login", name: "login", component: Login },
  { path: "/register", name: "register", component: Register },
  { path: "/:pathMatch(.*)*", redirect: { name: "home" } },
];

const PUBLIC_ROUTES = ["login", "register"];

/** US-1.3 / US-1.5 — session-based route guard. */
export function authGuard(to) {
  const user = Utils.getStore("user");

  if (!user && !PUBLIC_ROUTES.includes(to.name)) {
    return { name: "login" };
  }

  if (user && to.name === "login") {
    return { name: "home" };
  }

  return true;
}

const router = createRouter({
  history: createWebHistory(import.meta.env.BASE_URL),
  routes,
});

router.beforeEach(authGuard);

export default router;
