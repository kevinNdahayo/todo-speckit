import { Router } from "express";
import todos from "../controllers/todo.controller.js";
import { authenticate } from "../authorization/authorization.js";

// Mounted on the lists router: /todo/lists/:listId/todos
const router = Router({ mergeParams: true });

router.get("/", [authenticate], todos.findAllForList);
router.post("/", [authenticate], todos.create);

export default router;
