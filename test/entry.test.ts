import assert from "node:assert/strict";
import { mkdir, mkdtemp, readFile, readdir, rm, stat } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { test } from "node:test";
import { parseOutputPath } from "../main.ts";
import { emitLine } from "../src/emit.ts";
import { entry } from "../src/line.ts";
import { validateLine } from "../src/validate.ts";

test("validates the committed line and reports UTF-8 metadata", () => {
  const result = validateLine(entry.text);
  assert.equal(result.text, entry.text);
  assert.equal(result.characters, Array.from(entry.text).length);
  assert.equal(result.bytes, Buffer.byteLength(entry.text, "utf8"));
  assert.match(result.sha256, /^[a-f0-9]{64}$/);
});

test("accepts one and two hundred Unicode code points", () => {
  assert.equal(validateLine("x").characters, 1);
  assert.equal(validateLine("😀".repeat(200)).characters, 200);
  assert.throws(() => validateLine("😀".repeat(201)), /1 to 200/);
});

test("rejects empty, whitespace-only, controls, lines, and malformed Unicode", () => {
  assert.throws(() => validateLine(""), /1 to 200/);
  assert.throws(() => validateLine(" \t "), /whitespace-only/);
  assert.throws(() => validateLine("hello\0world"), /single line/);
  assert.throws(() => validateLine("hello\nworld"), /single line/);
  assert.throws(() => validateLine("hello\u2028world"), /single line/);
  assert.throws(() => validateLine("\ud800"), /valid Unicode/);
});

test("parses --out, environment fallback, default, and rejects malformed arguments", () => {
  assert.equal(parseOutputPath(["--out", "relative.txt"], "other.txt"), join(process.cwd(), "relative.txt"));
  assert.equal(parseOutputPath([], "local.txt"), join(process.cwd(), "local.txt"));
  assert.equal(parseOutputPath([]), resolve("/output/entry.txt"));
  assert.throws(() => parseOutputPath(["--out"]), /requires/);
  assert.throws(() => parseOutputPath(["--out", "one", "--out", "two"]), /once/);
  assert.throws(() => parseOutputPath(["--wat"]), /unknown argument/);
});

test("atomic emission is deterministic across repeated runs", async () => {
  const outputDirectory = join(process.cwd(), "output");
  await mkdir(outputDirectory, { recursive: true });
  const directory = await mkdtemp(join(outputDirectory, ".tmp-"));
  try {
    const target = join(directory, "nested", "entry.txt");
    await emitLine(entry.text, target);
    const first = await readFile(target);
    await emitLine(entry.text, target);
    const second = await readFile(target);

    assert.deepEqual(second, first);
    assert.equal(second.toString("utf8"), entry.text);
    assert.deepEqual((await readdir(join(directory, "nested"))).sort(), ["entry.txt"]);
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
});

test("emitted file is readable by other users", async () => {
  const directory = await mkdtemp(join(tmpdir(), "mf-entry-readable-"));
  try {
    const target = join(directory, "entry.txt");
    await emitLine(entry.text, target);

    assert.equal((await readFile(target, "utf8")), entry.text);
    if (process.platform !== "win32") {
      const { mode } = await stat(target);
      assert.equal(mode & 0o444, 0o444);
    }
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
});
