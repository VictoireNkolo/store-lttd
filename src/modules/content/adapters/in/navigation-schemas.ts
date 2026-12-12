import { z } from "zod";
import { MENU_PLACEMENTS, MENU_TARGET_KINDS, MENU_VISIBILITIES } from "../../application/navigation";

const flag = z.preprocess((value) => value === "on" || value === true, z.boolean());
const optionalId = z.preprocess((value) => (value === "" || value === undefined ? null : value), z.string().min(1).nullable());

export const menuEntrySchema = z.object({
  placement: z.enum(MENU_PLACEMENTS),
  label: z.string().trim().min(1).max(60),
  targetKind: z.enum(MENU_TARGET_KINDS),
  targetValue: z.string().trim().max(300).default(""),
  visibility: z.enum(MENU_VISIBILITIES),
  parentId: optionalId,
  status: z.enum(["published", "hidden"]),
});

export const footerTextsSchema = z.object({
  presentation: z.string().trim().max(600).default(""),
  copyright: z.string().trim().max(300).default(""),
  showAdminAccess: flag,
  showSocialInMobile: flag,
});

export const creditSchema = z.object({
  creditText: z.string().trim().max(120).default(""),
  creditUrl: z.string().trim().max(300).default(""),
  creditNewTab: flag,
});

export const idSchema = z.string().min(1).max(60);
export const directionSchema = z.enum(["up", "down"]);
