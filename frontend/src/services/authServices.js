import apiClient from "./services.js";

export default {
  registerUser(payload) {
    return apiClient.post("register", payload);
  },
  loginUser(credentials) {
    return apiClient.post("login", credentials);
  },
  logoutUser() {
    return apiClient.post("logout");
  },
};
