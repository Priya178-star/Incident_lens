const express = require("express");
const {
  listRunbooks,
  getRunbookById,
  createRunbook,
  updateRunbook,
  deleteRunbook,
} = require("../controllers/runbookController");
const { protect, requireRole } = require("../middleware/auth");
const validate = require("../middleware/validate");
const { createRunbookSchema, updateRunbookSchema } = require("../validators/runbookValidators");

const router = express.Router();

router.use(protect);
router.get("/", listRunbooks);
router.get("/:id", getRunbookById);
router.post("/", requireRole("engineer", "admin"), validate(createRunbookSchema), createRunbook);
router.patch("/:id", requireRole("engineer", "admin"), validate(updateRunbookSchema), updateRunbook);
router.delete("/:id", requireRole("engineer", "admin"), deleteRunbook);

module.exports = router;
