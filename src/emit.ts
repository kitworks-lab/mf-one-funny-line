import { randomUUID } from "node:crypto";
import { open, chmod, mkdir, readFile, rename, rm } from "node:fs/promises";
import { dirname } from "node:path";
import { validateLine } from "./validate.ts";

export async function emitLine(text: string, destination: string): Promise<void> {
  const validation = validateLine(text);
  const bytes = Buffer.from(text, "utf8");
  if (bytes.byteLength !== validation.bytes) {
    throw new Error("encoded byte length changed before writing");
  }

  await mkdir(dirname(destination), { recursive: true, mode: 0o755 });
  const temporary = `${destination}.${process.pid}.${randomUUID()}.tmp`;
  let handle: Awaited<ReturnType<typeof open>> | undefined;
  try {
    handle = await open(temporary, "wx", 0o644);
    await chmod(temporary, 0o644);
    await handle.writeFile(bytes);
    await handle.sync();
    await handle.close();
    handle = undefined;
    await rename(temporary, destination);

    const written = await readFile(destination);
    if (!written.equals(bytes) || written.byteLength !== validation.bytes) {
      throw new Error("post-write verification failed");
    }
  } finally {
    if (handle) await handle.close();
    await rm(temporary, { force: true });
  }
}
