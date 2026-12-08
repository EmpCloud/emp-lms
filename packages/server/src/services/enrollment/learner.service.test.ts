import { describe, expect, it } from "vitest";
import { checkpointSchema, requireLessonEvidence } from "./learner.service";
import { getEmbeddedVideoUrl } from "@emp-lms/shared";

describe("learner completion evidence", () => {
  it("uses the TED player and provider acknowledgement for TED talk pages", () => {
    const url = "https://www.ted.com/talks/julian_treasure_how_to_speak_so_that_people_want_to_listen";
    expect(getEmbeddedVideoUrl(url)).toBe("https://embed.ted.com/talks/julian_treasure_how_to_speak_so_that_people_want_to_listen");
    expect(() => requireLessonEvidence({ content_type: "video", content_url: url }, { review_acknowledged: true })).not.toThrow();
  });
  it("does not recognize lookalike hosts or provider names in unrelated URL queries", () => {
    for (const url of ["https://ted.com.attacker.example/talks/example", "https://example.com/?video=https://youtu.be/abcdefghijk", "javascript:alert(1)"]) expect(getEmbeddedVideoUrl(url)).toBeNull();
  });
  it("rejects invalid checkpoints and excessive watch deltas", () => {
    for (const input of [
      { position_seconds: -1 },
      { duration_seconds: Infinity },
      { watched_delta: 16 },
    ])
      expect(checkpointSchema.safeParse(input).success).toBe(false);
  });
  it("requires actual accumulated viewing rather than a seek to the end", () => {
    expect(() =>
      requireLessonEvidence(
        { content_type: "video", content_url: "https://example.com/video.mp4" },
        { position_seconds: 100, duration_seconds: 100, watched_seconds: 2 },
      ),
    ).toThrow("90%");
    expect(() =>
      requireLessonEvidence(
        { content_type: "video" },
        { duration_seconds: 100, watched_seconds: 90 },
      ),
    ).not.toThrow();
  });
  it.each(["text", "slide", "document", "link", "embed"])(
    "requires acknowledgement for %s",
    (content_type) => {
      expect(() => requireLessonEvidence({ content_type }, undefined)).toThrow(
        "Confirm",
      );
      expect(() =>
        requireLessonEvidence({ content_type }, { review_acknowledged: true }),
      ).not.toThrow();
    },
  );
  it("uses acknowledgement for embedded video and blocks xAPI completion", () => {
    expect(() =>
      requireLessonEvidence(
        { content_type: "video", content_url: "https://youtu.be/abcdefghijk" },
        { review_acknowledged: true },
      ),
    ).not.toThrow();
    expect(() => requireLessonEvidence({ content_type: "xapi" }, {})).toThrow(
      "not supported",
    );
  });
});
