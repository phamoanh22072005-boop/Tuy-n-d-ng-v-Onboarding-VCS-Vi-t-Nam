import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, writeFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { persistUpload, uploadOriginalName } from "../modules/files/upload.service.js";

test("upload filenames preserve Vietnamese, Unicode and genuine Latin-1", () => {
  for (const name of ["Ảnh căn cước mặt trước.png", "Hồ sơ Nguyễn Thị Hương.jpg", "ảnh 😀.webp"]) {
    const multipartName = Buffer.from(name, "utf8").toString("latin1");
    assert.equal(uploadOriginalName(multipartName), name);
    assert.equal(uploadOriginalName(name), name);
  }
  assert.equal(uploadOriginalName("café.png"), "café.png");
  assert.equal(uploadOriginalName("photo.png"), "photo.png");
  assert.equal(uploadOriginalName("Ảnh.png"), "Ảnh.png");
});

test("upload persists and returns the decoded filename", async () => {
  const dir = await mkdtemp(path.join(tmpdir(), "vcs-upload-"));
  try {
    const filePath = path.join(dir, "stored.png");
    await writeFile(filePath, Buffer.from("89504e470d0a1a0a", "hex"));
    const name = "Ảnh căn cước.png";
    const file = {
      path: filePath,
      originalname: Buffer.from(name, "utf8").toString("latin1"),
      filename: "stored.png",
      size: 8,
    } as Express.Multer.File;
    const execute = (async (_sql: string, params: unknown[]) => {
      assert.equal(params[1], name);
      return [];
    }) as any;
    assert.equal((await persistUpload(file, 1, execute)).name, name);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});

const samples = [
  ["png", "89504e470d0a1a0a", "image/png"],
  ["jpg", "ffd8ffe000", "image/jpeg"],
  ["jpeg", "ffd8ffe100", "image/jpeg"],
  ["webp", "524946460400000057454250", "image/webp"],
  ["pdf", "255044462d312e34", "application/pdf"],
  ["doc", "d0cf11e0", "application/msword"],
  [
    "docx",
    "504b0304",
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  ],
];
for (const [ext, hex, mime] of samples) {
  test(`upload validates ${ext} and stores the correct MIME type`, async () => {
    const dir = await mkdtemp(path.join(tmpdir(), "vcs-upload-"));
    try {
      const filePath = path.join(dir, `test.${ext}`);
      await writeFile(filePath, Buffer.from(hex, "hex"));
      const file = {
        path: filePath,
        originalname: `test.${ext}`,
        filename: `stored.${ext}`,
        size: hex.length / 2,
      } as Express.Multer.File;
      let inserted = false;
      const execute = (async (_sql: string, params: unknown[]) => {
        assert.equal(params[3], mime);
        inserted = true;
        return [];
      }) as any;
      const result = await persistUpload(file, 1, execute);
      assert.equal(result.name, `test.${ext}`);
      assert.ok(inserted);
      await writeFile(filePath, "not a valid file");
      await assert.rejects(persistUpload(file, 1, execute));
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  });
}

test("PDF upload accepts a header within the first 1024 bytes but rejects disguised files", async () => {
  const dir = await mkdtemp(path.join(tmpdir(), "vcs-upload-"));
  try {
    const filePath = path.join(dir, "cv.PDF");
    const file = {
      path: filePath,
      originalname: "cv.PDF",
      filename: "stored.pdf",
      size: 0,
    } as Express.Multer.File;
    let inserts = 0;
    const execute = (async (_sql: string, params: unknown[]) => {
      assert.equal(params[3], "application/pdf");
      inserts++;
      return [];
    }) as any;
    for (const prefix of [Buffer.from([0xef, 0xbb, 0xbf]), Buffer.alloc(1016, 32)]) {
      await writeFile(filePath, Buffer.concat([prefix, Buffer.from("%PDF-1.7\n")]));
      await persistUpload(file, null, execute);
    }
    assert.equal(inserts, 2);
    for (const contents of ["not a PDF", "%PDF-invalid", " ".repeat(1024) + "%PDF-1.7"]) {
      await writeFile(filePath, contents);
      await assert.rejects(persistUpload(file, null, execute), /không khớp định dạng/);
    }
    assert.equal(inserts, 2);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});
