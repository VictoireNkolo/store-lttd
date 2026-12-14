import "server-only";
import { social } from "@/composition-root";
import { authorizeAdminApi } from "@/modules/identity/adapters/in/next/api-guard";
import { logger } from "@/shared/logging/logger";
import { VISUAL_FORMATS, type VisualFormat } from "../../../application/social";

const isFormat = (value: string | null): value is VisualFormat => value !== null && Object.hasOwn(VISUAL_FORMATS, value);

// GET /api/social/posts/{id}/visual?format=square|portrait|story (BO-08.3): the source image of the publication,
// cropped around its focal point, as a JPEG to download. Permission socialPosts (read).
export async function visualRoute(request: Request, postId: string): Promise<Response> {
  const access = await authorizeAdminApi(request, "socialPosts", "read");
  if (!access.actor) return new Response(null, { status: access.denied === "unauthenticated" ? 401 : 403 });

  const format = new URL(request.url).searchParams.get("format");
  if (!isFormat(format)) return new Response(null, { status: 422 });
  const post = await social.posts.find(postId);
  if (!post?.sourceMediaId) return new Response(null, { status: 404 });
  try {
    const visual = await social.visuals.render(post.sourceMediaId, VISUAL_FORMATS[format]);
    if (!visual) return new Response(null, { status: 404 });
    return new Response(Buffer.from(visual.bytes), {
      headers: { "Content-Type": "image/jpeg", "Content-Disposition": `attachment; filename="${visual.fileName}"`, "Cache-Control": "private, no-store" },
    });
  } catch (error) {
    logger.error({ err: error }, "publication visual failed");
    return new Response(null, { status: 500 });
  }
}
