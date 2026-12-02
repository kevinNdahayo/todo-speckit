import { flushPromises } from "@vue/test-utils";
import { nextTick } from "vue";

/** Dialogs teleport to <body>, so these helpers query the whole document. */
export const q = (selector) => document.body.querySelector(selector);
export const qa = (selector) => [...document.body.querySelectorAll(selector)];

export async function settle() {
  await flushPromises();
  await nextTick();
  await new Promise((resolve) => setTimeout(resolve, 0));
  await flushPromises();
}

export async function click(selector) {
  const el = q(selector);
  if (!el) {
    throw new Error(`No element for ${selector}`);
  }
  el.click();
  await settle();
}

export async function type(selector, value) {
  const input = q(`${selector} input`);
  if (!input) {
    throw new Error(`No input for ${selector}`);
  }
  input.value = value;
  input.dispatchEvent(new Event("input"));
  await settle();
}

export function clearBody() {
  while (document.body.firstChild) {
    document.body.removeChild(document.body.firstChild);
  }
}
