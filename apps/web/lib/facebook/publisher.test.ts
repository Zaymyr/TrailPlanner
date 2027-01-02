import { describe, expect, it, vi } from "vitest";

import { InstagramGraphError } from "../instagram/graph";
import { advancePost, claimAndAdvance, type PublisherDeps } from "../instagram/publisher";
import { socialPostRowSchema, type SocialPostRepository, type SocialPostRow } from "../social-posts";
import { createDryRunFacebookClient, type FacebookGraphClient, type FacebookReelStatus } from "./graph";
import { PROCESSING_TIMEOUT_MS, UPLOAD_TIMEOUT_MS } from "./publisher";

const NOW = new Date("2027-01-05T17:30:00Z");
const ID = "11111111-1111-4111-8111-111111111111";
const UPLOAD = "33333333-3333-4333-8333-333333333333";

const basePost = (overrides: Partial<SocialPostRow> = {}) => socialPostRowSchema.parse({
  id: ID, race_id: null, video_job_id: null, video_upload_id: UPLOAD, platform: "facebook", status: "publishing", caption: "Le mur", hashtags: ["trail"],
  cover_text: null, video_url: `jobs/${UPLOAD}/reel.mp4`, scheduled_at: NOW.toISOString(), published_at: null, ig_container_id: null, ig_container_created_at: null,
  publish_requested_at: null, ig_media_id: null, ig_permalink: null, error: null, dry_run: false, attempt_count: 0, locked_until: null, content: null,
  is_ai_generated: true, created_by: null, created_at: NOW.toISOString(), updated_at: NOW.toISOString(), ...overrides,
});
const status = (overrides: Partial<FacebookReelStatus> = {}): FacebookReelStatus => ({ uploading: "complete", processing: "not_started", publishing: "not_started", error: null, ...overrides });

const setup = (row: SocialPostRow, graph: Partial<FacebookGraphClient> = {}, extra: Partial<PublisherDeps> = {}) => {
  const post = { ...row };
  let now = NOW;
  const posts = {
    update: vi.fn(async (_id: string, patch: Record<string, unknown>, filter = "") => {
      if (post.status !== "publishing" || (filter.includes("ig_media_id=is.null") && post.ig_media_id)) return null;
      Object.assign(post, patch);
      return { ...post };
    }),
    claim: async (_id: string, at: Date, until: Date) => {
      if (post.status !== "publishing" || (post.locked_until && Date.parse(post.locked_until) >= at.getTime())) return null;
      post.locked_until = until.toISOString();
      return { ...post };
    },
  } as unknown as SocialPostRepository;
  const facebook = {
    getPageAccessToken: vi.fn(),
    startReel: vi.fn().mockResolvedValue({ videoId: "99", uploadUrl: null }),
    uploadHostedReel: vi.fn().mockResolvedValue(undefined),
    getReelStatus: vi.fn().mockResolvedValue(status()),
    finishReel: vi.fn().mockResolvedValue(undefined),
    getPermalink: vi.fn().mockResolvedValue("https://www.facebook.com/reel/99/"),
    setThumbnail: vi.fn().mockResolvedValue(undefined),
    ...graph,
  };
  const deps = {
    posts,
    now: () => now,
    // Any Instagram call would throw: the Facebook steps must never make one.
    graphFor: () => ({}),
    facebookFor: (dryRun: boolean) => (dryRun ? createDryRunFacebookClient() : facebook),
    getFacebookPage: vi.fn().mockResolvedValue({ pageId: "1064", accessToken: "PAGE" }),
    getVideoUpload: vi.fn().mockResolvedValue({ uploadedAt: "2027-01-04T10:00:00Z" }),
    signVideoUrl: vi.fn().mockResolvedValue("https://storage.googleapis.com/signed"),
    ...extra,
  } as unknown as PublisherDeps;
  const step = async (ms = 61_000) => {
    const result = await claimAndAdvance(ID, deps);
    now = new Date(now.getTime() + ms);
    return result?.outcome;
  };
  return { post, deps, facebook, step };
};

describe("Facebook publishing steps", () => {
  it("uploads, publishes once with the AI label, and waits for the reel to be online", async () => {
    const { post, facebook, step } = setup(basePost(), {
      getReelStatus: vi.fn()
        .mockResolvedValueOnce(status({ uploading: "in_progress" }))
        .mockResolvedValueOnce(status())
        .mockResolvedValueOnce(status({ processing: "in_progress" }))
        .mockResolvedValueOnce(status({ processing: "complete", publishing: "complete" })),
    });
    expect(await step()).toBe("container_created");
    expect(post.ig_container_id).toBe("99");
    expect(await step()).toBe("waiting");
    expect(facebook.finishReel).not.toHaveBeenCalled();
    expect(await step()).toBe("waiting");
    expect(facebook.finishReel).toHaveBeenCalledWith({ pageId: "1064", accessToken: "PAGE" }, { videoId: "99", description: "Le mur\n\n#trail", isAiGenerated: true });
    expect(await step()).toBe("waiting");
    expect(post.status).toBe("publishing");
    expect(await step()).toBe("published");
    expect(post).toMatchObject({ status: "published", ig_media_id: "99", ig_permalink: "https://www.facebook.com/reel/99/" });
    expect(facebook.startReel).toHaveBeenCalledTimes(1);
    expect(facebook.finishReel).toHaveBeenCalledTimes(1);
  });

  it("keeps the video id when the upload call fails, and sends the file again for the same id", async () => {
    const { post, facebook, step } = setup(basePost(), {
      uploadHostedReel: vi.fn().mockRejectedValueOnce(new InstagramGraphError("coupure", "transient")).mockResolvedValue(undefined),
      getReelStatus: vi.fn().mockResolvedValue(status({ uploading: "not_started" })),
    });
    expect(await step(3 * 60_000)).toBe("retry_later");
    expect(post.ig_container_id).toBe("99");
    expect(await step()).toBe("waiting");
    expect(facebook.startReel).toHaveBeenCalledTimes(1);
    expect(facebook.uploadHostedReel).toHaveBeenCalledTimes(2);
  });

  it("asks again for the same video when the answer of the publication was lost", async () => {
    const { post, facebook, step } = setup(basePost({ ig_container_id: "99", ig_container_created_at: NOW.toISOString() }), {
      finishReel: vi.fn().mockRejectedValueOnce(new InstagramGraphError("coupure", "transient")).mockResolvedValue(undefined),
    });
    expect(await step(3 * 60_000)).toBe("retry_later");
    expect(post).toMatchObject({ ig_media_id: null, publish_requested_at: NOW.toISOString() });
    expect(await step()).toBe("waiting");
    expect(facebook.startReel).not.toHaveBeenCalled();
    expect(post.ig_media_id).toBe("99");
  });

  it("does not publish again when the lost answer was a success", async () => {
    const { facebook, step } = setup(basePost({ ig_container_id: "99", ig_container_created_at: NOW.toISOString(), publish_requested_at: NOW.toISOString() }), {
      getReelStatus: vi.fn().mockResolvedValue(status({ publishing: "complete" })),
    });
    expect(await step()).toBe("published");
    expect(facebook.finishReel).not.toHaveBeenCalled();
  });

  it("sets the cover once the reel is online, and a refusal never fails the post", async () => {
    const online = basePost({ ig_container_id: "99", ig_container_created_at: NOW.toISOString(), publish_requested_at: NOW.toISOString(), ig_media_id: "99" });
    const image = new Blob(["jpeg"]);
    const extra = { getVideoUpload: vi.fn().mockResolvedValue({ uploadedAt: "2027-01-04T10:00:00Z", coverPath: "jobs/x/cover.jpg" }), readImage: vi.fn().mockResolvedValue(image) };
    const getReelStatus = vi.fn().mockResolvedValue(status({ publishing: "complete" }));
    const accepted = setup(online, { getReelStatus }, extra);
    expect(await accepted.step()).toBe("published");
    expect(accepted.facebook.setThumbnail).toHaveBeenCalledWith({ pageId: "1064", accessToken: "PAGE" }, "99", image);
    expect(accepted.post.error).toBeNull();
    const refused = setup(online, { getReelStatus, setThumbnail: vi.fn().mockRejectedValue(new InstagramGraphError("Unsupported", "permanent")) }, extra);
    expect(await refused.step()).toBe("published");
    expect(refused.post.error).toBe("Publiée sur Facebook, mais sans la miniature : Unsupported");
  });

  it("fails and can restart when Facebook refuses the file before publication", async () => {
    const { post, step } = setup(basePost({ ig_container_id: "99", ig_container_created_at: NOW.toISOString() }), {
      getReelStatus: vi.fn().mockResolvedValue(status({ processing: "error", error: "Resolution too low" })),
    });
    expect(await step()).toBe("failed");
    expect(post).toMatchObject({ status: "failed", ig_container_id: null, error: "Facebook a refusé la vidéo : Resolution too low" });
  });

  it("asks for a check, and keeps the ids, when the processing fails or never ends after the publication", async () => {
    const requested = { ig_container_id: "99", ig_container_created_at: NOW.toISOString(), ig_media_id: "99" };
    const failed = setup(basePost({ ...requested, publish_requested_at: NOW.toISOString() }), { getReelStatus: vi.fn().mockResolvedValue(status({ processing: "error" })) });
    expect(await failed.step()).toBe("failed");
    const stuck = setup(basePost({ ...requested, publish_requested_at: new Date(NOW.getTime() - PROCESSING_TIMEOUT_MS - 1).toISOString() }));
    expect(await stuck.step()).toBe("failed");
    [failed, stuck].forEach(({ post }) => {
      expect(post).toMatchObject({ ig_container_id: "99", ig_media_id: null });
      expect(post.publish_requested_at).not.toBeNull();
      expect(post.error).toContain("sur la page");
    });
  });

  it("drops an upload that never completes", async () => {
    const { post, step } = setup(basePost({ ig_container_id: "99", ig_container_created_at: new Date(NOW.getTime() - UPLOAD_TIMEOUT_MS - 1).toISOString() }), {
      getReelStatus: vi.fn().mockResolvedValue(status({ uploading: "in_progress" })),
    });
    expect(await step()).toBe("failed");
    expect(post.ig_container_id).toBeNull();
  });

  it("names the page permissions when Meta refuses the publication, without asking for a double-post check", async () => {
    const { post, step } = setup(basePost({ ig_container_id: "99", ig_container_created_at: NOW.toISOString() }), {
      finishReel: vi.fn().mockRejectedValue(new InstagramGraphError("Denied", "auth")),
    });
    expect(await step()).toBe("failed");
    expect(post.error).toContain("Accès à la page Facebook refusé");
    expect(post.publish_requested_at).toBeNull();
  });

  it("calls nothing when the page is not configured or the file never arrived", async () => {
    const noPage = setup(basePost(), {}, { getFacebookPage: vi.fn().mockResolvedValue({ error: "FB_PAGE_ID absent" }) });
    expect(await noPage.step()).toBe("failed");
    const noFile = setup(basePost(), {}, { getVideoUpload: vi.fn().mockResolvedValue({ uploadedAt: null }) });
    expect(await noFile.step()).toBe("failed");
    expect(noFile.post.error).toContain("n’a pas fini d’être envoyée");
    expect(noPage.facebook.startReel).not.toHaveBeenCalled();
    expect(noFile.facebook.startReel).not.toHaveBeenCalled();
  });

  it("runs a simulation to the end without the live client", async () => {
    const { post, deps, facebook } = setup(basePost({ dry_run: true }));
    await advancePost(ID, true, deps);
    expect(post.status).toBe("published");
    expect(post.ig_media_id).toMatch(/^dry-run-video-/);
    expect(deps.getFacebookPage).not.toHaveBeenCalled();
    expect(deps.signVideoUrl).not.toHaveBeenCalled();
    expect(facebook.startReel).not.toHaveBeenCalled();
  });
});
