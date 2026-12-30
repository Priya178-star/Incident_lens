const { z } = require("zod");

const objectId = z.string().regex(/^[a-f\d]{24}$/i, "Invalid incident ID format");

const createActionItemSchema = z.object({
  title: z.string().trim().min(4, "Title must be at least 4 characters").max(160),
  incident: objectId,
  owner: z.string().trim().max(80).optional().default("Unassigned"),
  priority: z.enum(["High", "Medium", "Low"]).default("Medium"),
  status: z.enum(["Open", "In Progress", "Done"]).default("Open"),
  dueDate: z
    .string()
    .trim()
    .refine(
      (val) => val === "" || !Number.isNaN(new Date(val).getTime()),
      "Please enter a valid due date"
    )
    .nullable()
    .optional(),
  notes: z.string().trim().max(600).optional().default(""),
});

const updateActionItemSchema = createActionItemSchema.partial();

module.exports = { createActionItemSchema, updateActionItemSchema };
