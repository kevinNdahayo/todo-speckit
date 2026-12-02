/**
 * Feature 2 — Todo List Management
 * Spec: features/feature-2-todo-list-management.md
 */
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { nextTick } from "vue";
import Dashboard from "../src/views/Dashboard.vue";
import listServices from "../src/services/listServices.js";
import { mountWithPlugins } from "./testUtils.js";
import { q, qa, settle, click, type, clearBody } from "./dashboardUtils.js";

vi.mock("../src/services/listServices.js", () => ({
  default: { getLists: vi.fn(), createList: vi.fn(), updateList: vi.fn(), deleteList: vi.fn() },
}));

let wrapper;

async function mountDashboard(lists = []) {
  listServices.getLists.mockResolvedValue({ data: lists });
  ({ wrapper } = await mountWithPlugins(Dashboard, { attachTo: document.body }));
  await settle();
}

const rowNames = () => qa('[data-test="list-name"]').map((el) => el.textContent.trim());

beforeEach(() => {
  vi.clearAllMocks();
});

afterEach(() => {
  wrapper?.unmount();
  wrapper = undefined;
  clearBody();
});

describe("Feature 2 — Dashboard lists view", () => {
  describe("US-2.1 — Create todo lists", () => {
    it("User creates a new list", async () => {
      await mountDashboard([]);
      listServices.createList.mockResolvedValue({ data: { id: 7, name: "Groceries", userId: 1 } });

      await click('[data-test="new-list"]');
      expect(q('[data-test="create-dialog"]')).not.toBeNull();
      await type('[data-test="create-name"]', "  Groceries ");
      await click('[data-test="create-confirm"]');

      expect(listServices.createList).toHaveBeenCalledWith({ name: "Groceries" });
      expect(rowNames()).toEqual(["Groceries"]);
      expect(wrapper.vm.createDialog).toBe(false);
    });

    it("User creates a list with an empty name", async () => {
      await mountDashboard([]);

      await click('[data-test="new-list"]');
      await type('[data-test="create-name"]', "   ");
      await click('[data-test="create-confirm"]');

      expect(document.body.textContent).toContain("List name is required.");
      expect(listServices.createList).not.toHaveBeenCalled();
    });

    it("User creates a list with a name that is too long", async () => {
      await mountDashboard([]);
      listServices.createList.mockRejectedValue({
        response: { status: 400, data: { message: "List name must be 100 characters or fewer." } },
      });

      await click('[data-test="new-list"]');
      await type('[data-test="create-name"]', "x".repeat(101));
      await click('[data-test="create-confirm"]');

      const alert = q('[data-test="create-error"]');
      expect(alert.classList).toContain("v-alert");
      expect(alert.textContent).toContain("List name must be 100 characters or fewer.");
    });
  });

  describe("US-2.2 — View my lists", () => {
    it("Dashboard loads with existing lists", async () => {
      await mountDashboard([
        { id: 2, name: "Personal", userId: 1 },
        { id: 1, name: "Work", userId: 1 },
      ]);

      expect(listServices.getLists).toHaveBeenCalledTimes(1);
      expect(wrapper.text()).toContain("My Lists");
      expect(rowNames()).toEqual(["Personal", "Work"]);
      expect(qa('[aria-label="Edit list"]')).toHaveLength(2);
      expect(qa('[aria-label="Delete list"]')).toHaveLength(2);
    });

    it("User has no lists", async () => {
      await mountDashboard([]);

      expect(q('[data-test="lists-empty"]').textContent).toContain("No lists yet. Create your first list.");
    });

    it("shows loading while fetching and an error alert when loading fails", async () => {
      let reject;
      listServices.getLists.mockReturnValue(new Promise((_resolve, rej) => (reject = rej)));
      ({ wrapper } = await mountWithPlugins(Dashboard, { attachTo: document.body }));
      await nextTick();
      expect(q('[data-test="lists-loading"]')).not.toBeNull();

      reject({ response: { status: 500, data: { message: "Error retrieving lists." } } });
      await settle();

      expect(q('[data-test="lists-loading"]')).toBeNull();
      expect(q('[data-test="lists-error"]').textContent).toContain("Error retrieving lists.");
    });
  });

  describe("US-2.3 — Manage list rows", () => {
    it("List rows show edit and delete actions", async () => {
      await mountDashboard([{ id: 3, name: "Groceries", userId: 1 }]);

      const row = q('[data-test="list-row-3"]');
      expect(row.textContent).toContain("Groceries");
      expect(row.querySelector('[aria-label="Edit list"]')).not.toBeNull();
      expect(row.querySelector('[aria-label="Delete list"]')).not.toBeNull();
    });
  });

  describe("US-2.4 — Rename and delete lists", () => {
    it("User renames a list", async () => {
      await mountDashboard([{ id: 3, name: "Groceries", userId: 1 }]);
      listServices.updateList.mockResolvedValue({ data: { id: 3, name: "Shopping", userId: 1 } });

      await click('[data-test="list-row-3"] [aria-label="Edit list"]');
      expect(q('[data-test="rename-name"] input').value).toBe("Groceries");
      await type('[data-test="rename-name"]', "Shopping");
      await click('[data-test="rename-confirm"]');

      expect(listServices.updateList).toHaveBeenCalledWith(3, { name: "Shopping" });
      expect(rowNames()).toEqual(["Shopping"]);
    });

    it("User deletes a list", async () => {
      await mountDashboard([
        { id: 3, name: "Groceries", userId: 1 },
        { id: 4, name: "Work", userId: 1 },
      ]);
      listServices.deleteList.mockResolvedValue({ data: { message: "List deleted." } });

      await click('[data-test="list-row-3"] [aria-label="Delete list"]');
      expect(q('[data-test="delete-dialog"]').textContent).toContain("Groceries");
      await click('[data-test="delete-confirm"]');

      expect(listServices.deleteList).toHaveBeenCalledWith(3);
      expect(rowNames()).toEqual(["Work"]);
    });
  });
});
