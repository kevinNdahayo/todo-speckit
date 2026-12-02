<script setup>
import { ref } from "vue";
import { useRouter } from "vue-router";
import authServices from "../services/authServices.js";
import Utils from "../config/utils.js";

const router = useRouter();

const form = ref(null);
const username = ref("");
const password = ref("");
const loading = ref(false);
const error = ref("");

const usernameRules = [(v) => !!v?.trim() || "Username is required."];
const passwordRules = [(v) => !!v || "Password is required."];

async function signIn() {
  error.value = "";
  const { valid } = await form.value.validate();
  if (!valid) {
    return;
  }

  loading.value = true;
  try {
    const res = await authServices.loginUser({ username: username.value.trim(), password: password.value });
    Utils.setStore("user", res.data);
    window.dispatchEvent(new CustomEvent("user-logged-in"));
    await router.push({ name: "home" });
  } catch (err) {
    error.value = err.response?.data?.message || "Unable to sign in. Please try again.";
  } finally {
    loading.value = false;
  }
}
</script>

<template>
  <v-container class="fill-height" fluid>
    <v-row justify="center" align="center">
      <v-col cols="12" sm="8" md="5" lg="4">
        <v-card elevation="4" class="pa-6">
          <h1 class="text-h5 mb-6">Sign in</h1>

          <v-alert v-if="error" type="error" density="compact" class="mb-4" data-test="login-error">
            {{ error }}
          </v-alert>

          <v-form ref="form" @submit.prevent="signIn">
            <v-text-field
              v-model="username"
              label="Username"
              autocomplete="username"
              :rules="usernameRules"
              data-test="username"
            />
            <v-text-field
              v-model="password"
              label="Password"
              type="password"
              autocomplete="current-password"
              :rules="passwordRules"
              data-test="password"
            />
            <v-btn
              type="submit"
              color="primary"
              variant="elevated"
              class="oc-cta mt-2"
              block
              :loading="loading"
              data-test="sign-in"
            >
              Sign in
            </v-btn>
          </v-form>

          <div class="text-center mt-6">
            <span class="text-body-2">Need an account?</span>
            <v-btn color="secondary" variant="text" :to="{ name: 'register' }" data-test="to-register">
              Create account
            </v-btn>
          </div>
        </v-card>
      </v-col>
    </v-row>
  </v-container>
</template>
