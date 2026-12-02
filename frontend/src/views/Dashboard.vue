<script setup>
import { ref, onMounted } from "vue";
import listServices from "../services/listServices.js";
import ListItemsDialog from "../components/ListItemsDialog.vue";

const lists = ref([]);
const loading = ref(false);
const error = ref("");

const nameRules = [(v) => !!v?.trim() || "List name is required."];
const apiMessage = (err, fallback) => err.response?.data?.message || fallback;

const sortByName = (rows) => [...rows].sort((a, b) => a.name.localeCompare(b.name));

async function loadLists() {
  loading.value = true;
  error.value = "";
  try {
    const res = await listServices.getLists();
    lists.value = res.data;
  } catch (err) {
    error.value = apiMessage(err, "Unable to load lists.");
  } finally {
    loading.value = false;
  }
}

onMounted(loadLists);

// --- List items dialog (Feature 3) ---
const itemsDialog = ref(false);
const itemsList = ref(null);

function openItems(list) {
  itemsList.value = list;
  itemsDialog.value = true;
}

// --- Create list dialog ---
const createDialog = ref(false);
const createForm = ref(null);
const createName = ref("");
const createError = ref("");
const creating = ref(false);

function openCreate() {
  createName.value = "";
  createError.value = "";
  createDialog.value = true;
}

async function submitCreate() {
  createError.value = "";
  const { valid } = await createForm.value.validate();
  if (!valid) return;

  creating.value = true;
  try {
    const res = await listServices.createList({ name: createName.value.trim() });
    lists.value = sortByName([...lists.value, res.data]);
    createDialog.value = false;
  } catch (err) {
    createError.value = apiMessage(err, "Unable to create list.");
  } finally {
    creating.value = false;
  }
}

// --- Rename list dialog ---
const renameDialog = ref(false);
const renameForm = ref(null);
const renameTarget = ref(null);
const renameName = ref("");
const renameError = ref("");
const renaming = ref(false);

function openRename(list) {
  renameTarget.value = list;
  renameName.value = list.name;
  renameError.value = "";
  renameDialog.value = true;
}

async function submitRename() {
  renameError.value = "";
  const { valid } = await renameForm.value.validate();
  if (!valid) return;

  renaming.value = true;
  try {
    const res = await listServices.updateList(renameTarget.value.id, { name: renameName.value.trim() });
    lists.value = sortByName(lists.value.map((l) => (l.id === res.data.id ? res.data : l)));
    renameDialog.value = false;
  } catch (err) {
    renameError.value = apiMessage(err, "Unable to rename list.");
  } finally {
    renaming.value = false;
  }
}

// --- Delete list dialog ---
const deleteDialog = ref(false);
const deleteTarget = ref(null);
const deleteError = ref("");
const deleting = ref(false);

function openDelete(list) {
  deleteTarget.value = list;
  deleteError.value = "";
  deleteDialog.value = true;
}

async function confirmDelete() {
  deleting.value = true;
  deleteError.value = "";
  try {
    await listServices.deleteList(deleteTarget.value.id);
    lists.value = lists.value.filter((l) => l.id !== deleteTarget.value.id);
    deleteDialog.value = false;
  } catch (err) {
    deleteError.value = apiMessage(err, "Unable to delete list.");
  } finally {
    deleting.value = false;
  }
}
</script>

<template>
  <v-container class="py-8">
    <v-card elevation="2">
      <v-card-item>
        <h1 class="text-h5">My Lists</h1>
        <template #append>
          <v-btn color="primary" variant="elevated" class="oc-cta" data-test="new-list" @click="openCreate">
            + New List
          </v-btn>
        </template>
      </v-card-item>

      <v-card-text>
        <v-alert v-if="error" type="error" density="compact" class="mb-4" data-test="lists-error">{{ error }}</v-alert>

        <v-progress-linear v-if="loading" indeterminate color="primary" data-test="lists-loading" />

        <p v-else-if="!error && lists.length === 0" class="text-body-1 py-4" data-test="lists-empty">
          No lists yet. Create your first list.
        </p>

        <v-list v-else lines="one" data-test="lists">
          <v-list-item v-for="list in lists" :key="list.id" :data-test="`list-row-${list.id}`">
            <v-list-item-title data-test="list-name">{{ list.name }}</v-list-item-title>
            <template #append>
              <v-btn
                icon="mdi-format-list-checks"
                size="small"
                variant="text"
                :aria-label="`View items for ${list.name}`"
                title="Items"
                data-test="list-items"
                @click="openItems(list)"
              />
              <v-btn
                icon="mdi-pencil"
                size="small"
                variant="text"
                aria-label="Edit list"
                data-test="edit-list"
                @click="openRename(list)"
              />
              <v-btn
                icon="mdi-delete"
                size="small"
                variant="text"
                color="error"
                aria-label="Delete list"
                data-test="delete-list"
                @click="openDelete(list)"
              />
            </template>
          </v-list-item>
        </v-list>
      </v-card-text>
    </v-card>

    <ListItemsDialog v-model="itemsDialog" :list="itemsList" />

    <!-- Create list -->
    <v-dialog v-model="createDialog" max-width="480">
      <v-card data-test="create-dialog">
        <v-card-item><h2 class="text-h6">New List</h2></v-card-item>
        <v-card-text>
          <v-alert v-if="createError" type="error" density="compact" class="mb-4" data-test="create-error">
            {{ createError }}
          </v-alert>
          <v-form ref="createForm" @submit.prevent="submitCreate">
            <v-text-field v-model="createName" label="List name" :rules="nameRules" autofocus data-test="create-name" />
          </v-form>
        </v-card-text>
        <v-card-actions>
          <v-spacer />
          <v-btn color="secondary" variant="text" data-test="create-cancel" @click="createDialog = false">Cancel</v-btn>
          <v-btn
            color="primary"
            variant="elevated"
            class="oc-cta"
            :loading="creating"
            data-test="create-confirm"
            @click="submitCreate"
          >
            Create
          </v-btn>
        </v-card-actions>
      </v-card>
    </v-dialog>

    <!-- Rename list -->
    <v-dialog v-model="renameDialog" max-width="480">
      <v-card data-test="rename-dialog">
        <v-card-item><h2 class="text-h6">Rename List</h2></v-card-item>
        <v-card-text>
          <v-alert v-if="renameError" type="error" density="compact" class="mb-4" data-test="rename-error">
            {{ renameError }}
          </v-alert>
          <v-form ref="renameForm" @submit.prevent="submitRename">
            <v-text-field v-model="renameName" label="List name" :rules="nameRules" autofocus data-test="rename-name" />
          </v-form>
        </v-card-text>
        <v-card-actions>
          <v-spacer />
          <v-btn color="secondary" variant="text" data-test="rename-cancel" @click="renameDialog = false">Cancel</v-btn>
          <v-btn
            color="primary"
            variant="elevated"
            class="oc-cta"
            :loading="renaming"
            data-test="rename-confirm"
            @click="submitRename"
          >
            Save
          </v-btn>
        </v-card-actions>
      </v-card>
    </v-dialog>

    <!-- Delete list -->
    <v-dialog v-model="deleteDialog" max-width="480">
      <v-card data-test="delete-dialog">
        <v-card-item><h2 class="text-h6">Delete List</h2></v-card-item>
        <v-card-text>
          <v-alert v-if="deleteError" type="error" density="compact" class="mb-4" data-test="delete-error">
            {{ deleteError }}
          </v-alert>
          Delete <strong>{{ deleteTarget?.name }}</strong>? This cannot be undone.
        </v-card-text>
        <v-card-actions>
          <v-spacer />
          <v-btn color="secondary" variant="text" data-test="delete-cancel" @click="deleteDialog = false">Cancel</v-btn>
          <v-btn
            color="error"
            variant="elevated"
            class="oc-cta"
            :loading="deleting"
            data-test="delete-confirm"
            @click="confirmDelete"
          >
            Delete
          </v-btn>
        </v-card-actions>
      </v-card>
    </v-dialog>
  </v-container>
</template>
