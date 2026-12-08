/**
 * Generates the voices of the fake onboardings (marketing tools, client/public/tools/voices): every
 * line of every character of cast.js, spoken by its Fish Audio voice, saved as
 * <character>/<line>.mp3 and listed in manifest.json with a hash of what made it (voice and text).
 * Only new or changed lines are generated; files of lines gone from cast.js are removed.
 *
 *   bun run voices                   what is missing or changed
 *   bun run voices --force           every line again
 *   bun run voices mbappe/goal ...   these lines again (or a whole character: mbappe)
 *
 * Needs FISH_AUDIO_API_KEY (.env). FISH_AUDIO_MODEL picks the model: s3-pro-free by default (free
 * under fair use), s3-pro (the same model, paid) once the account has API credit.
 * The audio is generated once and served as static files: the browser never calls Fish Audio.
 */
import { createHash } from "crypto";
import { existsSync } from "fs";
import { mkdir, readFile, rm, writeFile } from "fs/promises";
import { fileURLToPath } from "url";
import vm from "vm";

type Character = { id: string; name: string; voice: string; lines: Record<string, string> };
type Manifest = Record<string, string>;

const DIR = fileURLToPath(new URL("../client/public/tools/voices/", import.meta.url));
const MANIFEST = `${DIR}manifest.json`;
const API = "https://api.fish.audio/v1/tts";
/** Bump to make every line again (a change of the request below, or of `said`). */
const FORMAT = "mp3-128-v2";
const CONCURRENCY = 3;

// Bun reads .env by itself (and has no loadEnvFile); Node (tsx) needs it read.
if (existsSync(".env")) process.loadEnvFile?.(".env");
const apiKey = process.env.FISH_AUDIO_API_KEY;
const model = process.env.FISH_AUDIO_MODEL || "s3-pro-free";

/** cast.js is a browser script (window.FO_CAST): run in a sandbox to read it. */
async function readCast(): Promise<Character[]> {
  const sandbox = { window: {} as { FO_CAST?: Character[] } };
  vm.runInNewContext(await readFile(`${DIR}cast.js`, "utf8"), sandbox);
  if (!Array.isArray(sandbox.window.FO_CAST)) throw new Error("cast.js does not set window.FO_CAST");
  return sandbox.window.FO_CAST;
}

/**
 * What the voice is given: the line with its exclamation marks said as full stops. A "!" makes Fish
 * shout, and a shouted voice is no longer recognizable; the captions keep them.
 */
const said = (text: string) => text.replace(/\s*!/g, ".");

const hashOf = (voice: string, text: string) =>
  createHash("sha1").update(JSON.stringify([FORMAT, voice, text])).digest("hex").slice(0, 10);

async function speak(voice: string, text: string): Promise<Buffer> {
  for (let attempt = 1; ; attempt++) {
    const response = await fetch(API, {
      method: "POST",
      headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json", model },
      body: JSON.stringify({
        text: said(text),
        reference_id: voice,
        format: "mp3",
        mp3_bitrate: 128,
        language: "fr",
        latency: "normal",
      }),
    });
    const type = response.headers.get("content-type") ?? "";
    if (response.ok && !type.includes("json")) return Buffer.from(await response.arrayBuffer());

    const detail = (await response.text()).slice(0, 300);
    // Busy or rate limited: wait and try again, a few times.
    if ((response.status === 429 || response.status >= 500) && attempt < 4) {
      await new Promise((resolve) => setTimeout(resolve, attempt * 3000));
      continue;
    }
    throw new Error(`Fish Audio ${response.status}: ${detail}`);
  }
}

async function main() {
  if (!apiKey) throw new Error("FISH_AUDIO_API_KEY is missing (.env)");
  const args = process.argv.slice(2);
  const force = args.includes("--force");
  const only = args.filter((arg) => !arg.startsWith("--"));

  const cast = await readCast();
  const manifest: Manifest = existsSync(MANIFEST) ? JSON.parse(await readFile(MANIFEST, "utf8")) : {};
  const next: Manifest = {};
  const todo: { key: string; voice: string; text: string; hash: string }[] = [];

  for (const character of cast) {
    for (const [line, text] of Object.entries(character.lines)) {
      const key = `${character.id}/${line}`;
      const hash = hashOf(character.voice, text);
      const asked = only.some((o) => o === key || o === character.id);
      const fresh = manifest[key] === hash && existsSync(`${DIR}${key}.mp3`);
      if (fresh && !force && !asked) next[key] = hash;
      else todo.push({ key, voice: character.voice, text, hash });
    }
  }

  // Lines gone from cast.js: their files go too.
  for (const key of Object.keys(manifest)) {
    if (next[key] || todo.some((t) => t.key === key)) continue;
    await rm(`${DIR}${key}.mp3`, { force: true });
    console.log(`removed  ${key}`);
  }

  console.log(`${todo.length} line(s) to generate with ${model}, ${Object.keys(next).length} up to date.`);
  const failed: string[] = [];
  const queue = [...todo];
  await Promise.all(
    Array.from({ length: CONCURRENCY }, async () => {
      for (let item = queue.shift(); item; item = queue.shift()) {
        try {
          const audio = await speak(item.voice, item.text);
          await mkdir(`${DIR}${item.key.split("/")[0]}`, { recursive: true });
          await writeFile(`${DIR}${item.key}.mp3`, audio);
          next[item.key] = item.hash;
          console.log(`made     ${item.key} (${Math.round(audio.length / 1024)} KB)`);
        } catch (error) {
          failed.push(item.key);
          // A line that already had a file keeps it (and its old hash, so it is tried again next time).
          if (manifest[item.key] && existsSync(`${DIR}${item.key}.mp3`)) next[item.key] = manifest[item.key];
          console.error(`FAILED   ${item.key}: ${(error as Error).message}`);
        }
      }
    }),
  );

  const sorted = Object.fromEntries(Object.entries(next).sort(([a], [b]) => a.localeCompare(b)));
  await writeFile(MANIFEST, `${JSON.stringify(sorted, null, 2)}\n`);
  if (failed.length) {
    console.error(`${failed.length} line(s) failed: ${failed.join(", ")}`);
    process.exitCode = 1;
  }
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
