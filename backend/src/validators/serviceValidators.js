const { z } = require("zod");

const optionalUrl = z
  .string()
  .trim()
  .refine(
    (val) => val === "" || /^https?:\/\/.+/i.test(val),
    "Repository URL must start with http:// or https://"
  )
  .optional()
  .default("");

const createServiceSchema = z.object({
  name: z.string().trim().min(2, "Service name must be at least 2 characters").max(80),
  team: z.string().trim().min(2, "Team is required").max(60),
  owner: z.string().trim().min(2, "Owner is required").max(80),
  environment: z.enum(["prod", "staging", "dev"]).default("prod"),
  tier: z.enum(["tier-0", "tier-1", "tier-2"]).default("tier-1"),
  slaTargetPct: z.coerce.number().min(90).max(99.999).default(99.9),
  repoUrl: optionalUrl,
  description: z.string().trim().max(400).optional().default(""),
});

const updateServiceSchema = createServiceSchema.partial();

module.exports = { createServiceSchema, updateServiceSchema };
