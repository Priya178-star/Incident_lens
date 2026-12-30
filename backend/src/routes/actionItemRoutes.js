const express = require("express");
const {
  listActionItems,
  createActionItem,
  updateActionItem,
  deleteActionItem,
} = require("../controllers/actionItemController");
const { protect, requireRole } = require("../middleware/auth");
const validate = require("../middleware/validate");
const {
  createActionItemSchema,
  updateActionItemSchema,
} = require("../validators/actionItemValidators");

const router = express.Router();

router.use(protect);
router.get("/", listActionItems);
router.post("/", requireRole("engineer", "admin"), validate(createActionItemSchema), createActionItem);
router.patch(
  "/:id",
  requireRole("engineer", "admin"),
  validate(updateActionItemSchema),
  updateActionItem
);
router.delete("/:id", requireRole("engineer", "admin"), deleteActionItem);

module.exports = router;
