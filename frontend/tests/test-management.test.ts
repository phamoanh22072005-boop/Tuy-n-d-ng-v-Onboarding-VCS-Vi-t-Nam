import { test } from "node:test";
import assert from "node:assert/strict";
import { renderToStaticMarkup } from "react-dom/server";
import { cellValue } from "../src/features/records/lib/cell-value";
import { matchesRecordSearch } from "../src/features/records/lib/search";
import { icons, navGroups } from "../src/app/config/navigation";
import { moduleMap, type RecordItem } from "../src/shared/domain";
import { exportCsv } from "../src/lib/export-csv";

const record: RecordItem = {
  id: "test",
  code: "BT-2026-ABC123",
  module: "tests",
  status: "Đang sử dụng",
  createdBy: 7,
  createdAt: "2026-10-24",
  updatedAt: "2026-10-24",
  version: 4,
  data: {
    name: "Kiểm tra kỹ thuật",
    positionIds: ["p1", "p2"],
    positionIdsName: "Kế toán · Kỹ sư",
    fileId: "private-file",
    version: "2.0",
  },
};

test("test list shows canonical positions, content version and downloadable attachment", () => {
  const positions = renderToStaticMarkup(cellValue(record, "positionIds"));
  assert.match(positions, /class="test-position-badges"/);
  assert.match(positions, /<span class="badge blue">Kế toán<\/span>/);
  assert.match(positions, /<span class="badge blue">Kỹ sư<\/span>/);
  assert.equal(cellValue(record, "version"), "2.0");
  assert.equal(cellValue(record, "code"), record.code);
  const download = renderToStaticMarkup(cellValue(record, "fileId"));
  assert.match(download, /href="\/api\/files\/private-file"/);
  assert.match(download, /Tải xuống/);
  assert.equal(cellValue({ ...record, data: {} }, "fileId"), "—");
  assert.equal(matchesRecordSearch(record, "ky su"), true);
  assert.equal(matchesRecordSearch(record, "BT-2026-ABC123"), true);
  assert.ok(icons.tests);
  assert.ok(navGroups.some((group) => group.items.includes("tests")));
});

test("test CSV includes one generated code, readable positions and content version", async () => {
  let blob: Blob | undefined;
  const oldDocument = Object.getOwnPropertyDescriptor(globalThis, "document");
  const oldCreate = URL.createObjectURL;
  const oldRevoke = URL.revokeObjectURL;
  try {
    Object.defineProperty(globalThis, "document", {
      configurable: true,
      value: { createElement: () => ({ click() {} }) },
    });
    URL.createObjectURL = (value) => {
      blob = value as Blob;
      return "blob:test";
    };
    URL.revokeObjectURL = () => {};
    exportCsv([record], moduleMap.tests);
    const csv = await blob!.text();
    assert.equal(csv.split(record.code).length - 1, 1);
    assert.match(csv, /Kế toán · Kỹ sư/);
    assert.match(csv, /"2.0"/);
  } finally {
    URL.createObjectURL = oldCreate;
    URL.revokeObjectURL = oldRevoke;
    if (oldDocument) Object.defineProperty(globalThis, "document", oldDocument);
    else Reflect.deleteProperty(globalThis, "document");
  }
});

test("test form position select validates required multiselect and formats multiple positions", () => {
  const testsModule = moduleMap.tests;
  const positionField = testsModule.fields.find((f) => f.key === "positionIds");
  assert.ok(positionField, "Field positionIds must exist in tests module");
  assert.equal(positionField.type, "multiselect");
  assert.equal(positionField.ref, "positions");
  assert.equal(positionField.required, true);

  // Cell formatting for multiple positions
  const multiPositionRecord: RecordItem = {
    ...record,
    data: {
      ...record.data,
      positionIds: ["p1", "p2", "p3"],
      positionIdsName: "Frontend · Backend · DevOps",
    },
  };
  const positions = renderToStaticMarkup(cellValue(multiPositionRecord, "positionIds"));
  assert.equal((positions.match(/class="badge blue"/g) || []).length, 3);
  for (const name of ["Frontend", "Backend", "DevOps"]) {
    assert.ok(positions.includes(`>${name}</span>`));
  }

  // Fallback formatting when positionIdsName is not set
  const fallbackRecord: RecordItem = {
    ...record,
    data: {
      ...record.data,
      positionIds: ["VT-001", "VT-002"],
      positionIdsName: undefined,
    },
  };
  const fallback = renderToStaticMarkup(cellValue(fallbackRecord, "positionIds"));
  assert.match(fallback, />VT-001<\/span>/);
  assert.match(fallback, />VT-002<\/span>/);
  assert.equal(cellValue({ ...record, data: { positionIds: [] } }, "positionIds"), "—");
});
