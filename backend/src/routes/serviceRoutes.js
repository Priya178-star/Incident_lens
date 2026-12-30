const express = require("express");
const {
  listServices,
  getServiceById,
  createService,
  updateService,
  deleteService,
} = require("../controllers/serviceController");
const { protect, requireRole } = require("../middleware/auth");
const validate = require("../middleware/validate");
const { createServiceSchema, updateServiceSchema } = require("../validators/serviceValidators");

const router = express.Router();

router.use(protect);
router.get("/", listServices);
router.get("/:id", getServiceById);
router.post("/", requireRole("engineer", "admin"), validate(createServiceSchema), createService);
router.patch("/:id", requireRole("engineer", "admin"), validate(updateServiceSchema), updateService);
router.delete("/:id", requireRole("engineer", "admin"), deleteService);

module.exports = router;
