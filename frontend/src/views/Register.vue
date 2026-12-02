<script setup>
import { ref } from "vue";
import { useRouter } from "vue-router";
import authServices from "../services/authServices.js";
import Utils from "../config/utils.js";
import { emailRules } from "../config/validation.js";

const router = useRouter();

const form = ref(null);
const fName = ref("");
const lName = ref("");
const email = ref("");
const username = ref("");
const password = ref("");
const confirmPassword = ref("");
const loading = ref(false);
const error = ref("");

const fNameRules = [(v) => !!v?.trim() || "First name is required."];
const lNameRules = [(v) => !!v?.trim() || "Last name is required."];
const usernameRules = [(v) => !!v?.trim() || "Username is required."];
const passwordRules = [
  (v) => !!v || "Password is required.",
  (v) => (v?.length ?? 0) >= 8 || "Password must be at least 8 characters.",
];
const confirmRules = [(v) => v === password.value || "Passwords do not match."];

async function createAccount() {
  error.value = "";
  const { valid } = await form.value.validate();
  if (!valid) {
    return;
  }

  loading.value = true;
  try {
    const res = await authServices.registerUser({
      fName: fName.value.trim(),
      lName: lName.value.trim(),
      email: email.value.trim(),
      username: username.value.trim(),
      password: password.value,
    });
    Utils.setStore("user", res.data);
    window.dispatchEvent(new CustomEvent("user-logged-in"));
    await router.push({ name: "home" });
  } catch (err) {
    error.value = err.response?.data?.message || "Unable to create account. Please try again.";
  } finally {
    loading.value = false;
  }
}
</script>

<template>
  <v-container class="fill-height" fluid>
    <v-row justify="center" align="center">
      <v-col cols="12" sm="10" md="7" lg="5">
        <v-card elevation="4" class="pa-6">
          <h1 class="text-h5 mb-6">Create account</h1>

          <v-alert v-if="error" type="error" density="compact" class="mb-4" data-test="register-error">
            {{ error }}
          </v-alert>

          <v-form ref="form" @submit.prevent="createAccount">
            <v-row>
              <v-col cols="12" md="6">
                <v-text-field v-model="fName" label="First name" :rules="fNameRules" data-test="fName" />
              </v-col>
              <v-col cols="12" md="6">
                <v-text-field v-model="lName" label="Last name" :rules="lNameRules" data-test="lName" />
              </v-col>
            </v-row>
            <v-text-field v-model="email" label="Email" type="email" :rules="emailRules" data-test="email" />
            <v-text-field v-model="username" label="Username" :rules="usernameRules" data-test="username" />
            <v-text-field
              v-model="password"
              label="Password"
              type="password"
              autocomplete="new-password"
              :rules="passwordRules"
              data-test="password"
            />
            <v-text-field
              v-model="confirmPassword"
              label="Confirm password"
              type="password"
              autocomplete="new-password"
              :rules="confirmRules"
              data-test="confirmPassword"
            />
            <v-btn
              type="submit"
              color="primary"
              variant="elevated"
              class="oc-cta mt-2"
              block
              :loading="loading"
              data-test="create-account"
            >
              Create account
            </v-btn>
          </v-form>

          <div class="text-center mt-6">
            <span class="text-body-2">Already have an account?</span>
            <v-btn color="secondary" variant="text" :to="{ name: 'login' }" data-test="to-login">Sign in</v-btn>
          </div>
        </v-card>
      </v-col>
    </v-row>
  </v-container>
</template>
