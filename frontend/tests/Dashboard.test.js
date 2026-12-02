/**
 * Feature 2 — Todo List Management
 * Spec: features/feature-2-todo-list-management.md
 *
 * Feature 3 — Todo List Item Management
 * Spec: features/feature-3-todo-list-item-management.md
 *
 * Feature 5 — Todo Due Date
 * Spec: features/feature-5-todo-due-date.md
 */
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { nextTick } from "vue";
import Dashboard from "../src/views/Dashboard.vue";
import listServices from "../src/services/listServices.js";
import todoServices from "../src/services/todoServices.js";
import { mountWithPlugins } from "./testUtils.js";
import { q, qa, settle, click, type, clearBody } from "./dashboardUtils.js";

vi.mock("../src/services/listServices.js", () => ({
  default: { getLists: vi.fn(), createList: vi.fn(), updateList: vi.fn(), deleteList: vi.fn() },
}));

vi.mock("../src/services/todoServices.js", () => ({
  default: { getTodos: vi.fn(), createTodo: vi.fn(), updateTodo: vi.fn(), deleteTodo: vi.fn() },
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

const todo = (id, title, extra = {}) => ({
  id,
  title,
  completed: false,
  listId: 1,
  userId: 1,
  createdAt: `2026-07-02T12:0${id}:00.000Z`,
  ...extra,
});

const todoTitles = () => qa('[data-test="todo-title"]').map((el) => el.textContent.trim());

async function openItemsFor(listId, todos) {
  todoServices.getTodos.mockResolvedValueOnce({ data: todos });
  await click(`[data-test="list-row-${listId}"] [data-test="list-items"]`);
}

describe("Feature 3 — List items dialog", () => {
  describe("US-3.1 — Add tasks to a list", () => {
    it("User adds a todo to a list via dialog", async () => {
      await mountDashboard([{ id: 1, name: "Groceries", userId: 1 }]);
      await openItemsFor(1, []);
      expect(q('[data-test="items-title"]').textContent).toContain("Groceries — Items");
      todoServices.createTodo.mockResolvedValue({ data: todo(10, "Buy milk") });

      await click('[data-test="add-item"]');
      await type('[data-test="add-item-title"]', " Buy milk ");
      await click('[data-test="add-item-confirm"]');

      expect(todoServices.createTodo).toHaveBeenCalledWith(1, { title: "Buy milk", dueDate: null });
      expect(todoTitles()).toEqual(["Buy milk"]);
      expect(q('[data-test="items-empty"]')).toBeNull();
    });

    it("User adds a todo with an empty title", async () => {
      await mountDashboard([{ id: 1, name: "Groceries", userId: 1 }]);
      await openItemsFor(1, []);

      await click('[data-test="add-item"]');
      await type('[data-test="add-item-title"]', "   ");
      await click('[data-test="add-item-confirm"]');

      expect(document.body.textContent).toContain("Todo title is required.");
      expect(todoServices.createTodo).not.toHaveBeenCalled();
    });

    it("Add item is only available inside the items dialog", async () => {
      await mountDashboard([{ id: 1, name: "Groceries", userId: 1 }]);

      expect(q('[data-test="add-item"]')).toBeNull();
      expect(q('[data-test="add-item-title"]')).toBeNull();
      expect(document.body.textContent).not.toContain("+ Add Item");
      expect(todoServices.getTodos).not.toHaveBeenCalled();
    });
  });

  describe("US-3.2 — View tasks in a list", () => {
    it("List items dialog shows empty state", async () => {
      await mountDashboard([{ id: 2, name: "Personal", userId: 1 }]);
      await openItemsFor(2, []);

      expect(todoServices.getTodos).toHaveBeenCalledWith(2);
      expect(q('[data-test="items-empty"]').textContent).toContain("No todos in this list yet.");
    });

    it("User opens items for different lists", async () => {
      await mountDashboard([
        { id: 1, name: "Personal", userId: 1 },
        { id: 2, name: "Work", userId: 1 },
      ]);

      await openItemsFor(1, [todo(3, "Call mom")]);
      expect(todoServices.getTodos).toHaveBeenLastCalledWith(1);
      expect(todoTitles()).toEqual(["Call mom"]);

      await click('[data-test="items-close"]');
      expect(wrapper.vm.itemsDialog).toBe(false);

      await openItemsFor(2, [todo(1, "Email client"), todo(2, "Write report")]);
      expect(todoServices.getTodos).toHaveBeenLastCalledWith(2);
      expect(todoTitles()).toEqual(["Email client", "Write report"]);
    });

    it("shows an error alert when todos fail to load", async () => {
      await mountDashboard([{ id: 1, name: "Work", userId: 1 }]);
      todoServices.getTodos.mockRejectedValueOnce({ response: { status: 404, data: { message: "List with id=1 not found." } } });
      await click('[data-test="list-row-1"] [data-test="list-items"]');

      expect(q('[data-test="items-error"]').textContent).toContain("List with id=1 not found.");
    });
  });

  describe("US-3.3 — Complete tasks", () => {
    it("User marks a todo as complete", async () => {
      await mountDashboard([{ id: 1, name: "Groceries", userId: 1 }]);
      await openItemsFor(1, [todo(10, "Buy milk")]);
      todoServices.updateTodo.mockResolvedValue({ data: todo(10, "Buy milk", { completed: true }) });

      await click('[data-test="todo-row-10"] [data-test="todo-completed"] input');

      expect(todoServices.updateTodo).toHaveBeenCalledWith(10, { completed: true });
      expect(q('[data-test="todo-row-10"] [data-test="todo-title"]').classList).toContain("text-decoration-line-through");
    });

    it("User marks a completed todo as incomplete", async () => {
      await mountDashboard([{ id: 1, name: "Groceries", userId: 1 }]);
      await openItemsFor(1, [todo(10, "Buy milk", { completed: true })]);
      expect(q('[data-test="todo-row-10"] [data-test="todo-title"]').classList).toContain("text-decoration-line-through");
      todoServices.updateTodo.mockResolvedValue({ data: todo(10, "Buy milk", { completed: false }) });

      await click('[data-test="todo-row-10"] [data-test="todo-completed"] input');

      expect(todoServices.updateTodo).toHaveBeenCalledWith(10, { completed: false });
      expect(q('[data-test="todo-row-10"] [data-test="todo-title"]').classList).not.toContain("text-decoration-line-through");
    });
  });

  describe("US-3.4 — Edit and remove tasks", () => {
    it("User edits a todo title", async () => {
      await mountDashboard([{ id: 1, name: "Groceries", userId: 1 }]);
      await openItemsFor(1, [todo(10, "Buy milk")]);
      todoServices.updateTodo.mockResolvedValue({ data: todo(10, "Buy oat milk") });

      await click('[data-test="todo-row-10"] [data-test="edit-item"]');
      expect(q('[data-test="edit-item-title"] input').value).toBe("Buy milk");
      await type('[data-test="edit-item-title"]', "Buy oat milk");
      await click('[data-test="edit-item-confirm"]');

      expect(todoServices.updateTodo).toHaveBeenCalledWith(10, { title: "Buy oat milk", dueDate: null });
      expect(todoTitles()).toEqual(["Buy oat milk"]);
    });

    it("User deletes a todo", async () => {
      await mountDashboard([{ id: 1, name: "Groceries", userId: 1 }]);
      await openItemsFor(1, [todo(10, "Buy milk"), todo(11, "Buy eggs")]);
      todoServices.deleteTodo.mockResolvedValue({ data: { message: "Todo deleted." } });

      await click('[data-test="todo-row-10"] [data-test="delete-item"]');
      expect(q('[data-test="delete-item-dialog"]').textContent).toContain("Buy milk");
      await click('[data-test="delete-item-confirm"]');

      expect(todoServices.deleteTodo).toHaveBeenCalledWith(10);
      expect(todoTitles()).toEqual(["Buy eggs"]);
    });
  });
});

const localDate = (offsetDays) => {
  const d = new Date();
  d.setDate(d.getDate() + offsetDays);
  const pad = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
};

describe("Feature 5 — Due dates in the list items dialog", () => {
  describe("US-5.1 — Set a due date when creating a todo", () => {
    it("User adds a todo with a due date", async () => {
      await mountDashboard([{ id: 1, name: "Groceries", userId: 1 }]);
      await openItemsFor(1, []);
      todoServices.createTodo.mockResolvedValue({ data: todo(10, "Buy milk", { dueDate: "2026-07-15" }) });

      await click('[data-test="add-item"]');
      await type('[data-test="add-item-title"]', "Buy milk");
      await type('[data-test="add-item-due"]', "2026-07-15");
      await click('[data-test="add-item-confirm"]');

      expect(todoServices.createTodo).toHaveBeenCalledWith(1, { title: "Buy milk", dueDate: "2026-07-15" });
      const due = q('[data-test="todo-row-10"] [data-test="todo-due"]');
      expect(due).not.toBeNull();
      expect(due.textContent).toMatch(/2026/);
      expect(due.textContent).toMatch(/15/);
    });

    it("User adds a todo without a due date", async () => {
      await mountDashboard([{ id: 1, name: "Groceries", userId: 1 }]);
      await openItemsFor(1, []);
      todoServices.createTodo.mockResolvedValue({ data: todo(10, "Buy milk", { dueDate: null }) });

      await click('[data-test="add-item"]');
      await type('[data-test="add-item-title"]', "Buy milk");
      await click('[data-test="add-item-confirm"]');

      expect(todoServices.createTodo).toHaveBeenCalledWith(1, { title: "Buy milk", dueDate: null });
      expect(q('[data-test="todo-row-10"] [data-test="todo-due"]')).toBeNull();
    });
  });

  describe("US-5.3 — Edit or clear a due date", () => {
    it("User sets a due date when editing a todo", async () => {
      await mountDashboard([{ id: 1, name: "Groceries", userId: 1 }]);
      await openItemsFor(1, [todo(10, "Buy milk", { dueDate: null })]);
      todoServices.updateTodo.mockResolvedValue({ data: todo(10, "Buy milk", { dueDate: "2026-07-20" }) });

      await click('[data-test="todo-row-10"] [data-test="edit-item"]');
      expect(q('[data-test="edit-item-due"] input').value).toBe("");
      await type('[data-test="edit-item-due"]', "2026-07-20");
      await click('[data-test="edit-item-confirm"]');

      expect(todoServices.updateTodo).toHaveBeenCalledWith(10, { title: "Buy milk", dueDate: "2026-07-20" });
      expect(q('[data-test="todo-row-10"] [data-test="todo-due"]').textContent).toMatch(/20/);
    });

    it("User clears a due date when editing a todo", async () => {
      await mountDashboard([{ id: 1, name: "Groceries", userId: 1 }]);
      await openItemsFor(1, [todo(10, "Buy milk", { dueDate: "2026-07-20" })]);
      expect(q('[data-test="todo-row-10"] [data-test="todo-due"]')).not.toBeNull();
      todoServices.updateTodo.mockResolvedValue({ data: todo(10, "Buy milk", { dueDate: null }) });

      await click('[data-test="todo-row-10"] [data-test="edit-item"]');
      expect(q('[data-test="edit-item-due"] input').value).toBe("2026-07-20");
      await type('[data-test="edit-item-due"]', "");
      await click('[data-test="edit-item-confirm"]');

      expect(todoServices.updateTodo).toHaveBeenCalledWith(10, { title: "Buy milk", dueDate: null });
      expect(q('[data-test="todo-row-10"] [data-test="todo-due"]')).toBeNull();
    });
  });

  describe("US-5.4 — Spot overdue todos", () => {
    it("Incomplete todo past due date is styled as overdue", async () => {
      await mountDashboard([{ id: 1, name: "Work", userId: 1 }]);
      await openItemsFor(1, [
        todo(10, "Late", { dueDate: localDate(-1) }),
        todo(11, "Today", { dueDate: localDate(0) }),
      ]);

      const late = q('[data-test="todo-row-10"] [data-test="todo-due"]');
      expect(late.classList).toContain("todo-overdue");
      expect(late.classList).toContain("text-error");
      expect(q('[data-test="todo-row-11"] [data-test="todo-due"]').classList).not.toContain("todo-overdue");
    });

    it("Completed todo past due date is not styled as overdue", async () => {
      await mountDashboard([{ id: 1, name: "Work", userId: 1 }]);
      await openItemsFor(1, [todo(10, "Done late", { dueDate: localDate(-1), completed: true })]);

      const due = q('[data-test="todo-row-10"] [data-test="todo-due"]');
      expect(due).not.toBeNull();
      expect(due.classList).not.toContain("todo-overdue");
      expect(due.classList).not.toContain("text-error");
    });
  });
});
