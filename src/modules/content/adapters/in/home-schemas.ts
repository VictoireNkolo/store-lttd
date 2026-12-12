import { z } from "zod";
import { ANNOUNCEMENT_COLORS, ANNOUNCEMENT_MAX_LENGTH, BANNER_PLACEMENTS, BEST_SELLER_MODES, DIRECTIONS, HOME_SECTION_KEYS, INTRO_FREQUENCIES, SLIDER_TYPES, TRUST_ICONS } from "../../application/home-content";

const flag = z.preprocess((value) => value === "on" || value === true, z.boolean());
const text = (max: number) => z.string().trim().max(max).default("");
const optionalMedia = z.preprocess((value) => (value === "" || value === undefined ? null : value), z.string().min(1).max(60).nullable());
const status = z.enum(["published", "hidden"]);

// `datetime-local` values are in the business time zone (Africa/Douala, UTC+1 all year).
const optionalDateTime = z
  .string()
  .trim()
  .default("")
  .transform((value, context) => {
    if (value === "") return null;
    const date = new Date(`${value.length === 16 ? `${value}:00` : value}+01:00`);
    if (Number.isNaN(date.getTime())) {
      context.addIssue({ code: "custom", message: "invalid date" });
      return z.NEVER;
    }
    return date;
  });

export const sectionSchema = z.object({ key: z.enum(HOME_SECTION_KEYS), title: text(120), subtitle: text(120), enabled: flag });

export const slideSchema = z.object({
  imageId: optionalMedia,
  mobileImageId: optionalMedia,
  title: text(120),
  text: text(300),
  buttonLabel: text(40),
  link: text(300),
  startsAt: optionalDateTime,
  endsAt: optionalDateTime,
  status,
});

export const announcementSchema = z.object({
  text: z.string().trim().min(1).max(ANNOUNCEMENT_MAX_LENGTH),
  link: text(300),
  color: z.enum(ANNOUNCEMENT_COLORS),
  startsAt: optionalDateTime,
  endsAt: optionalDateTime,
  status,
});

export const bannerSchema = z.object({
  placement: z.enum(BANNER_PLACEMENTS),
  name: z.string().trim().min(1).max(120),
  imageId: optionalMedia,
  mobileImageId: optionalMedia,
  title: text(120),
  text: text(300),
  buttonLabel: text(40),
  link: text(300),
  startsAt: optionalDateTime,
  endsAt: optionalDateTime,
  status,
});

export const trustSchema = z.object({ icon: z.enum(TRUST_ICONS), title: z.string().trim().min(1).max(80), text: text(200), status });

const positiveNumber = (max: number) => z.coerce.number().positive().max(max);

export const SETTINGS_SCHEMAS = {
  slider: z.object({
    durationSeconds: positiveNumber(60),
    transitionSeconds: positiveNumber(10),
    type: z.enum(SLIDER_TYPES),
    direction: z.enum(DIRECTIONS),
    autoplay: flag,
    pauseOnHover: flag,
  }),
  animations: z.object({
    introLogo: flag,
    wave: flag,
    titleZoom: flag,
    photoHover: flag,
    coinDrop: flag,
    goldPrize: flag,
    storeArrow: flag,
    introLogoMediaId: optionalMedia,
    introFrequency: z.enum(INTRO_FREQUENCIES),
    direction: z.enum(DIRECTIONS),
  }),
  partnersBlock: z.object({ enabled: flag, title: text(120), speedSeconds: positiveNumber(300), direction: z.enum(DIRECTIONS) }),
  featured: z.object({
    newDays: z.coerce.number().int().min(1).max(365),
    itemCount: z.coerce.number().int().min(1).max(12),
    bestSellerMode: z.enum(BEST_SELLER_MODES),
    bestSellerDays: z.coerce.number().int().min(1).max(365),
  }),
} as const;

export const settingsGroupSchema = z.enum(["slider", "animations", "partnersBlock", "featured"]);
export const idSchema = z.string().min(1).max(60);
export const directionSchema = z.enum(["up", "down"]);
