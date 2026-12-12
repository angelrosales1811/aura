import assert from "node:assert/strict";
import test from "node:test";
import { layoutViewFields } from "./layoutViewFields.js";

const fields = (count) =>
  Array.from({ length: count }, (_, index) => ({ key: `field_${index}` }));

test("balances subsequent fields in two- or three-column rows after four", () => {
  for (const [count, expected] of [
    [1, [1]],
    [2, [2]],
    [3, [3]],
    [4, [4]],
    [5, [3, 2]],
    [6, [3, 3]],
    [7, [3, 2, 2]],
    [8, [3, 3, 2]],
    [10, [3, 3, 2, 2]],
  ]) {
    const input = fields(count);
    const layout = layoutViewFields(input, { firstRowFilled: true });
    assert.deepEqual(
      layout.rows.map((row) => row.length),
      expected,
    );
    assert.deepEqual(layout.rows.flat(), input);
  }
});

test("preserves the first row's spans and isolates description from redistribution", () => {
  const input = [
    { key: "external_name" },
    { key: "internal_name" },
    ...fields(5),
    { key: "description" },
    ...fields(2).map(({ key }) => ({ key: `after_${key}` })),
  ];
  const layout = layoutViewFields(input, {
    getSpan: (key) => (key.endsWith("_name") ? 2 : 1),
  });
  assert.deepEqual(
    layout.firstRow.map(({ key }) => key),
    ["external_name", "internal_name"],
  );
  assert.deepEqual(
    layout.rows.map((row) => row.length),
    [3, 2, 1, 2],
  );
  assert.equal(layout.rows[2][0].key, "description");
  assert.deepEqual([...layout.firstRow, ...layout.rows.flat()], input);
});

test("keeps a partial original first row and handles empty input", () => {
  const input = fields(3);
  assert.deepEqual(layoutViewFields(input), { firstRow: input, rows: [] });
  assert.deepEqual(layoutViewFields([]), { firstRow: [], rows: [] });
});
