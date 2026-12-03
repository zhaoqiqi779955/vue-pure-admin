import assert from "node:assert/strict";
import test from "node:test";
import { getShanghaiDate } from "../src/utils/date.ts";

test("uses the Shanghai calendar when the UTC day has not changed", () => {
  assert.equal(getShanghaiDate(new Date("2026-10-27T15:59:59Z")), "2026-10-27");
  assert.equal(getShanghaiDate(new Date("2026-10-27T16:00:00Z")), "2026-10-28");
});
