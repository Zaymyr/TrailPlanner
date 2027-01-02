import { describe, expect, it } from "vitest";

import { describeVideoProblem, titleFromFileName } from "./video-file";

describe("chosen video file", () => {
  it("accepts an MP4 of 3 to 90 seconds, or of unknown length", () => {
    expect(describeVideoProblem({ type: "video/mp4", size: 1_000, seconds: 26.6 })).toBeNull();
    expect(describeVideoProblem({ type: "video/mp4", size: 1_000, seconds: null })).toBeNull();
  });

  it("explains a wrong type, size or length", () => {
    expect(describeVideoProblem({ type: "video/quicktime", size: 1, seconds: 10 })).toContain("MP4");
    expect(describeVideoProblem({ type: "video/mp4", size: 400 * 1024 * 1024, seconds: 10 })).toContain("300 Mo");
    expect(describeVideoProblem({ type: "video/mp4", size: 1, seconds: 120 })).toContain("120 s");
  });

  it("names the video after its file", () => expect(titleFromFileName("reel-3-marcher_v2.mp4")).toBe("reel 3 marcher v2"));
});
