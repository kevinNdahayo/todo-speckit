import apiClient from "./services.js";

export default {
  getTodos(listId) {
    return apiClient.get(`lists/${listId}/todos`);
  },
  createTodo(listId, payload) {
    return apiClient.post(`lists/${listId}/todos`, payload);
  },
  updateTodo(todoId, payload) {
    return apiClient.put(`todos/${todoId}`, payload);
  },
  deleteTodo(todoId) {
    return apiClient.delete(`todos/${todoId}`);
  },
};
