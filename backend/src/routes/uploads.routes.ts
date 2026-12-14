import { Router } from "express";
import { z } from "zod";
import { limitRequests, listingRoles, requireAuth, requireRole } from "../middleware/security.js";
import { saveValidatedImage, UploadValidationError } from "../services/upload.service.js";
import { firstIssue } from "../utils/helpers.js";

export const uploadsRouter = Router();

const uploadSchema = z.object({
  data: z.string().min(16, "Provide a base64 or data-URI image payload").max(8 * 1024 * 1024),
  fileName: z.string().trim().max(160).optional(),
});

uploadsRouter.post(
  "/uploads",
  limitRequests(30, 15 * 60 * 1000),
  requireAuth,
  requireRole(...listingRoles),
  async (req, res) => {
    const parsed = uploadSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ success: false, error: firstIssue(parsed.error) });
      return;
    }
    try {
      const saved = await saveValidatedImage(parsed.data.data);
      res.status(201).json({ success: true, data: saved });
    } catch (error) {
      if (error instanceof UploadValidationError) {
        res.status(400).json({ success: false, error: error.message });
        return;
      }
      throw error;
    }
  },
);
