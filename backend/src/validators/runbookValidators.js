const { z } = require("zod");

const stepSchema = z.object({
  order: z.coerce.number().int().min(1).optional(),
  text: z.string().trim().min(3, "Each step needs at least 3 characters").max(240),
  command: z.string().trim().max(300).optional().default(""),
});

const objectIdOrEmpty = z
  .string()
  .trim()
  .refine(
    (val) => val === "" || /^[a-f\d]{24}$/i.test(val),
    "Invalid service ID format"
  )
  .nullable()
  .optional();

const createRunbookSchema = z.object({
  title: z.string().trim().min(3, "Runbook title must be at least 3 characters").max(120),
  category: z
    .enum(["Database", "Kubernetes", "Networking", "Deployment", "Auth/Security", "Other"])
    .default("Other"),
  service: objectIdOrEmpty,
  summary: z.string().trim().max(400).optional().default(""),
  estimatedMinutes: z.coerce.number().int().min(1).max(480).default(15),
  steps: z.array(stepSchema).min(1, "Add at least one runbook checklist step"),
});

const updateRunbookSchema = createRunbookSchema.partial();

module.exports = { createRunbookSchema, updateRunbookSchema };
