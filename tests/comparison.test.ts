import assert from "node:assert/strict";
import test from "node:test";
import {
  chartPoints,
  rangeDates,
  shanghaiToday,
  unitGroups
} from "../src/views/dashboard/comparison/model.ts";

test("rolling ranges use Shanghai calendar and clamp leap days", () => {
  assert.equal(shanghaiToday(new Date("2026-11-19T16:05:00Z")), "2026-11-20");
  assert.deepEqual(rangeDates({ preset: "1y" }, "2024-02-29"), {
    start_date: "2023-02-28",
    end_date: "2024-02-29"
  });
  assert.deepEqual(rangeDates({ preset: "all" }), {});
  assert.deepEqual(
    rangeDates({
      preset: "custom",
      start_date: "2020-01-01",
      end_date: "2020-02-01"
    }),
    { start_date: "2020-01-01", end_date: "2020-02-01" }
  );
});

test("market closures connect while missing observations break lines", () => {
  assert.deepEqual(
    chartPoints([
      { date: "2026-11-13", value: 100, status: "value" },
      { date: "2026-11-14", value: null, status: "closed" },
      { date: "2026-11-15", value: null, status: "closed" },
      { date: "2026-11-16", value: 102, status: "value" },
      { date: "2026-11-17", value: null, status: "missing" },
      { date: "2026-11-18", value: 103, status: "value" }
    ]),
    [
      ["2026-11-13", 100],
      ["2026-11-16", 102],
      ["2026-11-17", null],
      ["2026-11-18", 103]
    ]
  );
});

test("units keep user-selected order and share axes", () => {
  const indicators = [
    {
      code: "index1",
      name: "one",
      category: "index",
      unit: "点",
      line_type: "line" as const
    },
    {
      code: "index2",
      name: "two",
      category: "index",
      unit: "点",
      line_type: "line" as const
    },
    {
      code: "rate",
      name: "rate",
      category: "rate",
      unit: "%",
      line_type: "step" as const
    }
  ];
  assert.deepEqual(unitGroups(["rate", "index2", "index1"], indicators), [
    "%",
    "点"
  ]);
});
