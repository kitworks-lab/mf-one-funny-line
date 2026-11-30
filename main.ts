import { pathToFileURL } from "node:url";
import { resolve } from "node:path";
import { entry } from "./src/line.ts";
import { emitLine } from "./src/emit.ts";

export function parseOutputPath(args: readonly string[], envPath?: string): string {
  let argumentPath: string | undefined;
  for (let index = 0; index < args.length; index += 1) {
    if (args[index] !== "--out") {
      throw new Error(`unknown argument: ${args[index]}`);
    }
    if (argumentPath !== undefined) {
      throw new Error("--out may only be provided once");
    }
    const value = args[index + 1];
    if (!value || value.startsWith("--")) {
      throw new Error("--out requires a non-empty path");
    }
    argumentPath = value;
    index += 1;
  }

  const selected = argumentPath ?? (envPath?.trim() || "/output/entry.txt");
  return resolve(selected);
}

export async function main(args = process.argv.slice(2), envPath = process.env.OUTPUT_PATH): Promise<void> {
  const destination = parseOutputPath(args, envPath);
  await emitLine(entry.text, destination);
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  main().catch((error: unknown) => {
    console.error(error instanceof Error ? error.message : String(error));
    process.exitCode = 1;
  });
}
