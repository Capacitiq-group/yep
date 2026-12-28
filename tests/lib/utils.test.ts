import { describe, expect, it } from "vitest";

import { cn } from "@/lib/utils/cn";
import { err, ok, type Result } from "@/types";

describe("cn", () => {
  it("joins truthy classes with spaces", () => {
    expect(cn("a", "b", "c")).toBe("a b c");
  });

  it("skips false, null, undefined and 0", () => {
    expect(cn("a", false, null, undefined, 0, "b")).toBe("a b");
  });

  it("supports conditional classes", () => {
    const active = false;
    expect(cn("btn", active && "btn-active")).toBe("btn");
  });
});

describe("Result helpers", () => {
  it("ok wraps data in the success branch", () => {
    const result: Result<number> = ok(42);
    expect(result).toEqual({ ok: true, data: 42 });
  });

  it("err wraps an error in the failure branch", () => {
    const error = new Error("boom");
    const result: Result<number, Error> = err(error);
    expect(result).toEqual({ ok: false, error });
  });

  it("narrows correctly with a switch", () => {
    const results: Array<Result<number>> = [ok(1), err(new Error("x"))];
    const successes = results.filter(
      (r): r is Extract<Result<number>, { ok: true }> => r.ok
    );
    expect(successes.map((r) => r.data)).toEqual([1]);
  });
});
