<script setup>
import { ref, computed, onMounted, onBeforeUnmount } from "vue";
import { useRouter } from "vue-router";
import authServices from "../services/authServices.js";
import Utils from "../config/utils.js";
import EditProfileDialog from "./EditProfileDialog.vue";

const router = useRouter();
const user = ref(Utils.getStore("user"));
const menu = ref(false);
const editDialog = ref(false);
const loggingOut = ref(false);

const fullName = computed(() => [user.value?.fName, user.value?.lName].filter(Boolean).join(" "));

function refreshUser() {
  user.value = Utils.getStore("user");
}

onMounted(() => window.addEventListener("user-logged-in", refreshUser));
onBeforeUnmount(() => window.removeEventListener("user-logged-in", refreshUser));

function openEditProfile() {
  menu.value = false;
  editDialog.value = true;
}

async function logOut() {
  loggingOut.value = true;
  try {
    await authServices.logoutUser();
  } catch {
    // Session may already be invalid server-side; still clear it locally.
  } finally {
    Utils.removeItem("user");
    user.value = null;
    menu.value = false;
    loggingOut.value = false;
    await router.push({ name: "login" });
  }
}
</script>

<template>
  <v-app-bar color="primary" elevation="1">
    <v-app-bar-title class="font-weight-bold">Todo</v-app-bar-title>

    <v-menu v-model="menu" location="bottom end" :close-on-content-click="false">
      <template #activator="{ props: activatorProps }">
        <v-btn v-bind="activatorProps" icon="mdi-account-circle" aria-label="Profile" data-test="profile-menu" />
      </template>

      <v-card min-width="280" data-test="profile-dropdown">
        <v-list>
          <v-list-item :title="fullName" data-test="profile-summary">
            <v-list-item-subtitle data-test="profile-username">{{ user?.username }}</v-list-item-subtitle>
            <v-list-item-subtitle data-test="profile-email">{{ user?.email }}</v-list-item-subtitle>
          </v-list-item>
        </v-list>
        <v-card-actions class="px-4">
          <v-btn color="primary" variant="elevated" class="oc-cta" data-test="edit-profile" @click="openEditProfile">
            Edit Profile
          </v-btn>
        </v-card-actions>
        <v-divider />
        <v-list density="compact">
          <v-list-item
            prepend-icon="mdi-logout"
            title="Log out"
            :disabled="loggingOut"
            data-test="log-out"
            @click="logOut"
          />
        </v-list>
      </v-card>
    </v-menu>

    <EditProfileDialog v-model="editDialog" />
  </v-app-bar>
</template>
