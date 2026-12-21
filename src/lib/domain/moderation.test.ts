import { describe, expect, it } from "vitest";

import {
  MODERATION_QUEUE_LIMIT,
  parseModerationTarget,
  splitModerationQueue,
} from "@/lib/domain/moderation";
import { moderationComment, moderationThread } from "@/test/moderation";

const ID = "0b6f6c1e-7a4b-4c1d-9a51-3f0c2b9d1a01";

describe("splitModerationQueue", () => {
  it("separa lo oculto de lo reportado sin cambiar el orden", () => {
    const hiddenA = moderationComment({
      id: "a",
      hiddenAt: "2026-12-20T10:00:00Z",
      reportCount: 3,
    });
    const hiddenB = moderationThread({
      id: "b",
      hiddenAt: "2026-12-20T09:00:00Z",
      reportCount: 0,
      lastReportedAt: null,
    });
    const reportedC = moderationComment({ id: "c", reportCount: 2 });
    const reportedD = moderationThread({ id: "d", reportCount: 1 });

    const queue = splitModerationQueue({
      items: [hiddenA, hiddenB, reportedC, reportedD],
      hasMore: false,
    });

    expect(queue.hidden.map((item) => item.id)).toEqual(["a", "b"]);
    expect(queue.reported.map((item) => item.id)).toEqual(["c", "d"]);
    expect(queue.hasMore).toBe(false);
  });

  it("una cola vacía no tiene secciones", () => {
    expect(splitModerationQueue({ items: [], hasMore: false })).toEqual({
      hidden: [],
      reported: [],
      hasMore: false,
    });
  });

  it("conserva que hay más elementos", () => {
    const queue = splitModerationQueue({
      items: [moderationComment()],
      hasMore: true,
    });
    expect(queue.hasMore).toBe(true);
  });

  it("el límite es 50", () => {
    expect(MODERATION_QUEUE_LIMIT).toBe(50);
  });
});

describe("parseModerationTarget", () => {
  it("acepta un comentario, un hilo o un Quote con UUID", () => {
    expect(parseModerationTarget("comment", ID)).toEqual({
      kind: "comment",
      id: ID,
    });
    expect(parseModerationTarget("thread", ID)).toEqual({
      kind: "thread",
      id: ID,
    });
    expect(parseModerationTarget("quote", ID)).toEqual({
      kind: "quote",
      id: ID,
    });
  });

  it("rechaza otros tipos", () => {
    expect(parseModerationTarget("profile", ID)).toBeNull();
    expect(parseModerationTarget("", ID)).toBeNull();
    expect(parseModerationTarget("Comment", ID)).toBeNull();
  });

  it("rechaza ids que no son UUID", () => {
    expect(parseModerationTarget("comment", "")).toBeNull();
    expect(parseModerationTarget("comment", "123")).toBeNull();
    expect(parseModerationTarget("thread", `${ID} `)).toBeNull();
  });
});
