export type StorefrontGlance = {
  totalSections: number;
  activeSections: number;
  // Slides published and inside their display dates.
  publishedSlides: number;
  announcementShown: boolean;
};

// Public port of the content module for the admin dashboard: "La vitrine en un coup d'œil" (docs/back-office/04 §3).
export interface ContentDashboard {
  glance(now: Date): Promise<StorefrontGlance>;
}
