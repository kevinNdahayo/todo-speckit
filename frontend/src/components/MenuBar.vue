<script setup>
import { ref, onMounted, onBeforeUnmount } from "vue";
import { useRouter } from "vue-router";
import authServices from "../services/authServices.js";
import Utils from "../config/utils.js";

const router = useRouter();
const user = ref(Utils.getStore("user"));
const loading = ref(false);

function refreshUser() {
  user.value = Utils.getStore("user");
}

onMounted(() => window.addEventListener("user-logged-in", refreshUser));
onBeforeUnmount(() => window.removeEventListener("user-logged-in", refreshUser));

async function signOut() {
  loading.value = true;
  try {
    await authServices.logoutUser();
  } catch {
    // Session may already be invalid server-side; still clear it locally.
  } finally {
    Utils.removeItem("user");
    user.value = null;
    loading.value = false;
    await router.push({ name: "login" });
  }
}
</script>

<template>
  <v-app-bar color="primary" elevation="1">
    <v-app-bar-title class="font-weight-bold">Todo</v-app-bar-title>
    <span class="mr-4" data-test="menu-user-name">{{ user?.fName }} {{ user?.lName }}</span>
    <v-btn variant="outlined" class="oc-cta mr-2" :loading="loading" data-test="menu-sign-out" @click="signOut">
      Sign out
    </v-btn>
  </v-app-bar>
</template>
