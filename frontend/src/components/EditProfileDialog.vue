<script setup>
import { ref, watch } from "vue";
import userServices from "../services/userServices.js";
import Utils from "../config/utils.js";
import { emailRules } from "../config/validation.js";

const props = defineProps({
  modelValue: { type: Boolean, default: false },
});
const emit = defineEmits(["update:modelValue", "saved"]);

const form = ref(null);
const fName = ref("");
const lName = ref("");
const email = ref("");
const username = ref("");
const password = ref("");
const confirmPassword = ref("");
const saving = ref(false);
const error = ref("");

// Same rules as Register.vue; password is optional here (FR-005).
const fNameRules = [(v) => !!v?.trim() || "First name is required."];
const lNameRules = [(v) => !!v?.trim() || "Last name is required."];
const usernameRules = [(v) => !!v?.trim() || "Username is required."];
const passwordRules = [(v) => !v || v.length >= 8 || "Password must be at least 8 characters."];
const confirmRules = [(v) => (v || "") === (password.value || "") || "Passwords do not match."];

function fill(profile) {
  fName.value = profile?.fName ?? "";
  lName.value = profile?.lName ?? "";
  email.value = profile?.email ?? "";
  username.value = profile?.username ?? "";
}

async function prefill() {
  error.value = "";
  password.value = "";
  confirmPassword.value = "";
  const session = Utils.getStore("user");
  fill(session);

  if (!session?.userId) return;
  try {
    const res = await userServices.getUser(session.userId);
    fill(res.data);
  } catch (err) {
    error.value = err.response?.data?.message || "Unable to load profile.";
  }
}

watch(
  () => props.modelValue,
  (open) => {
    if (open) prefill();
  },
  { immediate: true }
);

function cancel() {
  emit("update:modelValue", false);
}

async function save() {
  error.value = "";
  const { valid } = await form.value.validate();
  if (!valid) return;

  const session = Utils.getStore("user");
  const payload = {
    fName: fName.value.trim(),
    lName: lName.value.trim(),
    email: email.value.trim(),
    username: username.value.trim(),
  };
  if (password.value) {
    payload.password = password.value;
  }

  saving.value = true;
  try {
    const res = await userServices.updateUser(session.userId, payload);
    const { fName: f, lName: l, email: e, username: u, role } = res.data;
    // FR-008 — refresh the stored session and notify the MenuBar
    Utils.setStore("user", { ...session, fName: f, lName: l, email: e, username: u, role });
    window.dispatchEvent(new CustomEvent("user-logged-in"));
    emit("saved", res.data);
    emit("update:modelValue", false);
  } catch (err) {
    error.value = err.response?.data?.message || "Unable to save profile.";
  } finally {
    saving.value = false;
  }
}
</script>

<template>
  <v-dialog :model-value="modelValue" max-width="560" @update:model-value="emit('update:modelValue', $event)">
    <v-card data-test="edit-profile-dialog">
      <v-card-item><h2 class="text-h6">Edit Profile</h2></v-card-item>
      <v-card-text>
        <v-alert v-if="error" type="error" density="compact" class="mb-4" data-test="profile-error">{{ error }}</v-alert>
        <v-form ref="form" @submit.prevent="save">
          <v-row>
            <v-col cols="12" md="6">
              <v-text-field v-model="fName" label="First name" :rules="fNameRules" data-test="profile-fName" />
            </v-col>
            <v-col cols="12" md="6">
              <v-text-field v-model="lName" label="Last name" :rules="lNameRules" data-test="profile-lName" />
            </v-col>
          </v-row>
          <v-text-field v-model="email" label="Email" type="email" :rules="emailRules" data-test="profile-email" />
          <v-text-field v-model="username" label="Username" :rules="usernameRules" data-test="profile-username" />
          <v-text-field
            v-model="password"
            label="New password (optional)"
            type="password"
            autocomplete="new-password"
            :rules="passwordRules"
            data-test="profile-password"
          />
          <v-text-field
            v-model="confirmPassword"
            label="Confirm new password"
            type="password"
            autocomplete="new-password"
            :rules="confirmRules"
            data-test="profile-confirmPassword"
          />
        </v-form>
      </v-card-text>
      <v-card-actions>
        <v-spacer />
        <v-btn color="secondary" variant="text" data-test="profile-cancel" @click="cancel">Cancel</v-btn>
        <v-btn color="primary" variant="elevated" class="oc-cta" :loading="saving" data-test="profile-save" @click="save">
          Save
        </v-btn>
      </v-card-actions>
    </v-card>
  </v-dialog>
</template>
