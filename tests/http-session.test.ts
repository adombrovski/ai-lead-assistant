import { describe, expect, test } from "vitest";
import { sessionFromHeader, SESSION_HEADER } from "@/lib/http";

const id = "3f2b8c1e-7a4d-4e5f-9b6a-1c2d3e4f5a6b";

describe("sessionFromHeader", () => {
  test("reads the visitor's session id from the header", () => {
    const req = new Request("https://x.test/api/leads", {
      headers: { [SESSION_HEADER]: id },
    });
    expect(sessionFromHeader(req)).toBe(id);
  });

  test("ignores an id in the query string", () => {
    expect(
      sessionFromHeader(
        new Request(`https://x.test/api/leads?session_id=${id}`),
      ),
    ).toBeNull();
  });

  test("rejects anything that isn't a UUID", () => {
    const req = new Request("https://x.test/api/leads", {
      headers: { [SESSION_HEADER]: "' or 1=1" },
    });
    expect(sessionFromHeader(req)).toBeNull();
  });
});
