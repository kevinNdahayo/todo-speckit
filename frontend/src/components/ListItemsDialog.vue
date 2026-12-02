<script setup>
import { ref, watch } from "vue";
import todoServices from "../services/todoServices.js";
import { optionalDueDateRules, formatDueDate, isTodoOverdue, toDateInputValue } from "../config/validation.js";

const props = defineProps({
  modelValue: { type: Boolean, default: false },
  list: { type: Object, default: null },
});
const emit = defineEmits(["update:modelValue"]);

const todos = ref([]);
const loading = ref(false);
const error = ref("");

const titleRules = [(v) => !!v?.trim() || "Todo title is required."];
const apiMessage = (err, fallback) => err.response?.data?.message || fallback;

// FR-009 — incomplete first, then createdAt ascending
const sortTodos = (rows) =>
  [...rows].sort(
    (a, b) =>
      Number(a.completed) - Number(b.completed) ||
      new Date(a.createdAt) - new Date(b.createdAt) ||
      a.id - b.id
  );

async function loadTodos() {
  todos.value = [];
  error.value = "";
  loading.value = true;
  try {
    const res = await todoServices.getTodos(props.list.id);
    todos.value = sortTodos(res.data);
  } catch (err) {
    error.value = apiMessage(err, "Unable to load todos.");
  } finally {
    loading.value = false;
  }
}

// Each time the dialog opens it fetches only that list's todos.
watch(
  () => [props.modelValue, props.list?.id],
  ([open]) => {
    if (open && props.list) {
      loadTodos();
    }
  },
  { immediate: true }
);

function close() {
  emit("update:modelValue", false);
}

function replaceTodo(updated) {
  todos.value = sortTodos(todos.value.map((t) => (t.id === updated.id ? updated : t)));
}

// --- Toggle completed ---
async function toggleCompleted(todo, completed) {
  error.value = "";
  try {
    const res = await todoServices.updateTodo(todo.id, { completed: !!completed });
    replaceTodo(res.data);
  } catch (err) {
    error.value = apiMessage(err, "Unable to update todo.");
  }
}

// --- Add item dialog ---
const addDialog = ref(false);
const addForm = ref(null);
const addTitle = ref("");
const addDueDate = ref("");
const addError = ref("");
const adding = ref(false);

function openAdd() {
  addTitle.value = "";
  addDueDate.value = "";
  addError.value = "";
  addDialog.value = true;
}

async function submitAdd() {
  addError.value = "";
  const { valid } = await addForm.value.validate();
  if (!valid) return;

  adding.value = true;
  try {
    const res = await todoServices.createTodo(props.list.id, {
      title: addTitle.value.trim(),
      dueDate: addDueDate.value || null,
    });
    todos.value = sortTodos([...todos.value, res.data]);
    addDialog.value = false;
  } catch (err) {
    addError.value = apiMessage(err, "Unable to add todo.");
  } finally {
    adding.value = false;
  }
}

// --- Edit item dialog ---
const editDialog = ref(false);
const editForm = ref(null);
const editTarget = ref(null);
const editTitle = ref("");
const editDueDate = ref("");
const editError = ref("");
const saving = ref(false);

function openEdit(todo) {
  editTarget.value = todo;
  editTitle.value = todo.title;
  editDueDate.value = toDateInputValue(todo.dueDate);
  editError.value = "";
  editDialog.value = true;
}

async function submitEdit() {
  editError.value = "";
  const { valid } = await editForm.value.validate();
  if (!valid) return;

  saving.value = true;
  try {
    const res = await todoServices.updateTodo(editTarget.value.id, {
      title: editTitle.value.trim(),
      dueDate: editDueDate.value || null, // empty clears the due date
    });
    replaceTodo(res.data);
    editDialog.value = false;
  } catch (err) {
    editError.value = apiMessage(err, "Unable to save todo.");
  } finally {
    saving.value = false;
  }
}

// --- Delete item dialog ---
const deleteDialog = ref(false);
const deleteTarget = ref(null);
const deleteError = ref("");
const deleting = ref(false);

function openDelete(todo) {
  deleteTarget.value = todo;
  deleteError.value = "";
  deleteDialog.value = true;
}

async function confirmDelete() {
  deleting.value = true;
  deleteError.value = "";
  try {
    await todoServices.deleteTodo(deleteTarget.value.id);
    todos.value = todos.value.filter((t) => t.id !== deleteTarget.value.id);
    deleteDialog.value = false;
  } catch (err) {
    deleteError.value = apiMessage(err, "Unable to delete todo.");
  } finally {
    deleting.value = false;
  }
}
</script>

<template>
  <v-dialog :model-value="modelValue" max-width="640" @update:model-value="emit('update:modelValue', $event)">
    <v-card data-test="items-dialog">
      <v-card-item>
        <h2 class="text-h6" data-test="items-title">{{ list?.name }} — Items</h2>
        <template #append>
          <v-btn color="primary" variant="elevated" class="oc-cta" data-test="add-item" @click="openAdd">
            + Add Item
          </v-btn>
        </template>
      </v-card-item>

      <v-card-text>
        <v-alert v-if="error" type="error" density="compact" class="mb-4" data-test="items-error">{{ error }}</v-alert>

        <v-progress-linear v-if="loading" indeterminate color="primary" data-test="items-loading" />

        <p v-else-if="!error && todos.length === 0" class="text-body-1 py-4" data-test="items-empty">
          No todos in this list yet.
        </p>

        <v-list v-else lines="one" data-test="items">
          <v-list-item v-for="todo in todos" :key="todo.id" :data-test="`todo-row-${todo.id}`">
            <template #prepend>
              <v-checkbox-btn
                :model-value="todo.completed"
                color="primary"
                :aria-label="`Mark ${todo.title} complete`"
                data-test="todo-completed"
                @update:model-value="toggleCompleted(todo, $event)"
              />
            </template>
            <v-list-item-title
              :class="{ 'text-decoration-line-through text-medium-emphasis': todo.completed }"
              data-test="todo-title"
            >
              {{ todo.title }}
            </v-list-item-title>
            <v-list-item-subtitle v-if="todo.dueDate">
              <span
                :class="isTodoOverdue(todo) ? 'text-error font-weight-medium todo-overdue' : 'text-medium-emphasis'"
                data-test="todo-due"
              >
                <v-icon icon="mdi-calendar" size="x-small" class="mr-1" />Due {{ formatDueDate(todo.dueDate) }}
              </span>
            </v-list-item-subtitle>
            <template #append>
              <v-btn
                icon="mdi-pencil"
                size="small"
                variant="text"
                aria-label="Edit item"
                data-test="edit-item"
                @click="openEdit(todo)"
              />
              <v-btn
                icon="mdi-delete"
                size="small"
                variant="text"
                color="error"
                aria-label="Delete item"
                data-test="delete-item"
                @click="openDelete(todo)"
              />
            </template>
          </v-list-item>
        </v-list>
      </v-card-text>

      <v-card-actions>
        <v-spacer />
        <v-btn color="secondary" variant="text" data-test="items-close" @click="close">Close</v-btn>
      </v-card-actions>
    </v-card>
  </v-dialog>

  <!-- Add item -->
  <v-dialog v-model="addDialog" max-width="480">
    <v-card data-test="add-item-dialog">
      <v-card-item><h2 class="text-h6">Add Item</h2></v-card-item>
      <v-card-text>
        <v-alert v-if="addError" type="error" density="compact" class="mb-4" data-test="add-item-error">
          {{ addError }}
        </v-alert>
        <v-form ref="addForm" @submit.prevent="submitAdd">
          <v-text-field v-model="addTitle" label="Todo title" :rules="titleRules" autofocus data-test="add-item-title" />
          <v-text-field
            v-model="addDueDate"
            label="Due date (optional)"
            type="date"
            :rules="optionalDueDateRules"
            data-test="add-item-due"
          />
        </v-form>
      </v-card-text>
      <v-card-actions>
        <v-spacer />
        <v-btn color="secondary" variant="text" data-test="add-item-cancel" @click="addDialog = false">Cancel</v-btn>
        <v-btn
          color="primary"
          variant="elevated"
          class="oc-cta"
          :loading="adding"
          data-test="add-item-confirm"
          @click="submitAdd"
        >
          Add
        </v-btn>
      </v-card-actions>
    </v-card>
  </v-dialog>

  <!-- Edit item -->
  <v-dialog v-model="editDialog" max-width="480">
    <v-card data-test="edit-item-dialog">
      <v-card-item><h2 class="text-h6">Edit Item</h2></v-card-item>
      <v-card-text>
        <v-alert v-if="editError" type="error" density="compact" class="mb-4" data-test="edit-item-error">
          {{ editError }}
        </v-alert>
        <v-form ref="editForm" @submit.prevent="submitEdit">
          <v-text-field
            v-model="editTitle"
            label="Todo title"
            :rules="titleRules"
            autofocus
            data-test="edit-item-title"
          />
          <v-text-field
            v-model="editDueDate"
            label="Due date (optional)"
            type="date"
            clearable
            :rules="optionalDueDateRules"
            data-test="edit-item-due"
          />
        </v-form>
      </v-card-text>
      <v-card-actions>
        <v-spacer />
        <v-btn color="secondary" variant="text" data-test="edit-item-cancel" @click="editDialog = false">Cancel</v-btn>
        <v-btn
          color="primary"
          variant="elevated"
          class="oc-cta"
          :loading="saving"
          data-test="edit-item-confirm"
          @click="submitEdit"
        >
          Save
        </v-btn>
      </v-card-actions>
    </v-card>
  </v-dialog>

  <!-- Delete item -->
  <v-dialog v-model="deleteDialog" max-width="480">
    <v-card data-test="delete-item-dialog">
      <v-card-item><h2 class="text-h6">Delete Item</h2></v-card-item>
      <v-card-text>
        <v-alert v-if="deleteError" type="error" density="compact" class="mb-4" data-test="delete-item-error">
          {{ deleteError }}
        </v-alert>
        Delete <strong>{{ deleteTarget?.title }}</strong>?
      </v-card-text>
      <v-card-actions>
        <v-spacer />
        <v-btn color="secondary" variant="text" data-test="delete-item-cancel" @click="deleteDialog = false">
          Cancel
        </v-btn>
        <v-btn
          color="error"
          variant="elevated"
          class="oc-cta"
          :loading="deleting"
          data-test="delete-item-confirm"
          @click="confirmDelete"
        >
          Delete
        </v-btn>
      </v-card-actions>
    </v-card>
  </v-dialog>
</template>
