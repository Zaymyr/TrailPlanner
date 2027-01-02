import { afterEach, describe, expect, it, vi } from "vitest";

import { createFacebookGraphClient } from "./graph";

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });
const page = { pageId: "1064", accessToken: "PAGE-TOKEN" };
const client = (...responses: Response[]) => {
  const fetcher = vi.fn<Parameters<typeof fetch>, Promise<Response>>();
  responses.forEach((response) => fetcher.mockResolvedValueOnce(response));
  return { fetcher, graph: createFacebookGraphClient({ fetcher, version: "v27.0" }) };
};
const body = (fetcher: ReturnType<typeof client>["fetcher"], index = 0) => new URLSearchParams(String(fetcher.mock.calls[index][1]?.body));

afterEach(() => vi.unstubAllEnvs());

describe("Facebook Reels client", () => {
  it("reads the page token with the system user token, and explains a page without access", async () => {
    const { fetcher, graph } = client(json({ access_token: "PAGE-TOKEN", id: "1064" }), json({ id: "1064" }));
    await expect(graph.getPageAccessToken("1064", "SYSTEM")).resolves.toBe("PAGE-TOKEN");
    expect(String(fetcher.mock.calls[0][0])).toBe("https://graph.facebook.com/v27.0/1064?fields=access_token&access_token=SYSTEM");
    await expect(graph.getPageAccessToken("1064", "SYSTEM")).rejects.toMatchObject({ kind: "auth" });
  });

  it("starts, sends the hosted file, then publishes with the AI label", async () => {
    const uploadUrl = "https://rupload.facebook.com/video-upload/v27.0/99";
    const { fetcher, graph } = client(json({ video_id: "99", upload_url: uploadUrl }), json({ success: true }), json({ success: true }));
    await expect(graph.startReel(page)).resolves.toEqual({ videoId: "99", uploadUrl });
    expect(body(fetcher).get("upload_phase")).toBe("start");

    await graph.uploadHostedReel(page, "99", "https://storage.googleapis.com/signed", uploadUrl);
    expect(fetcher.mock.calls[1][0]).toBe(uploadUrl);
    expect(fetcher.mock.calls[1][1]?.headers).toEqual({ Authorization: "OAuth PAGE-TOKEN", file_url: "https://storage.googleapis.com/signed" });

    await graph.finishReel(page, { videoId: "99", description: "Texte", isAiGenerated: true });
    expect(Object.fromEntries(body(fetcher, 2))).toMatchObject({ upload_phase: "finish", video_id: "99", video_state: "PUBLISHED", description: "Texte", is_ai_generated: "true" });
  });

  it("never sends the page token to another host than Meta's upload host", async () => {
    const { fetcher, graph } = client(json({ success: true }));
    await graph.uploadHostedReel(page, "99", "https://file", "https://evil.example/video");
    expect(fetcher.mock.calls[0][0]).toBe("https://rupload.facebook.com/video-upload/v27.0/99");
  });

  it("leaves the AI label out when it is not asked", async () => {
    const { fetcher, graph } = client(json({ success: true }));
    await graph.finishReel(page, { videoId: "99", description: "", isAiGenerated: false });
    expect(body(fetcher).has("is_ai_generated")).toBe(false);
  });

  it("reads the three phases and a processing error", async () => {
    const { graph } = client(
      json({ status: { video_status: "processing", uploading_phase: { status: "complete" }, processing_phase: { status: "in_progress" }, publishing_phase: { status: "not_started" } } }),
      json({ status: { video_status: "processing", uploading_phase: { status: "complete" }, processing_phase: { status: "not_started", error: { message: "Resolution too low" } }, publishing_phase: { status: "not_started" } } }),
    );
    await expect(graph.getReelStatus(page, "99")).resolves.toEqual({ uploading: "complete", processing: "in_progress", publishing: "not_started", error: null });
    await expect(graph.getReelStatus(page, "99")).resolves.toMatchObject({ processing: "error", error: "Resolution too low" });
  });

  it("classifies a missing permission and masks a page token echoed by Meta", async () => {
    const { graph } = client(json({ error: { code: 200, message: "Denied for EAAGabcdef12345678" } }, 403));
    await expect(graph.startReel(page)).rejects.toMatchObject({ kind: "auth", message: "Denied for ***" });
  });

  it("completes a relative permalink and ignores another site", async () => {
    const { graph } = client(json({ permalink_url: "/reel/99/" }), json({ permalink_url: "https://evil.example/reel" }));
    await expect(graph.getPermalink(page, "99")).resolves.toBe("https://www.facebook.com/reel/99/");
    await expect(graph.getPermalink(page, "99")).resolves.toBeNull();
  });

  it("sends the cover as the preferred thumbnail of the video", async () => {
    const { fetcher, graph } = client(json({ success: true }));
    await graph.setThumbnail({ pageId: "1064", accessToken: "PAGE-TOKEN" }, "99", new Blob(["jpeg"], { type: "image/jpeg" }));
    expect(fetcher.mock.calls[0][0]).toBe("https://graph.facebook.com/v27.0/99/thumbnails");
    const sent = fetcher.mock.calls[0][1]?.body as FormData;
    expect([sent.get("is_preferred"), sent.get("access_token"), (sent.get("source") as File).name]).toEqual(["true", "PAGE-TOKEN", "cover.jpg"]);
  });
});
