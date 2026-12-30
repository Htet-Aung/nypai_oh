/*
 * The pictures the animals are drawn with. Every animal has its frames in one file, so a camp takes one download. The
 * frames stay packed in memory, and are only opened shortly before they are needed: all of them at once would take
 * hundreds of megabytes on a phone.
 */

const FOLDER = "/forest";
/** Phones keep these files for a week, so this goes up by one whenever a picture of an animal changes. */
const EDITION = 18;
export const pictureOf = (name: string) => `${FOLDER}/${name}.webp?${EDITION}`;
/** How many opened frames to keep. The ones not used for the longest go first. */
const MOST_OPEN = 260;
/** Clips this short are always kept. */
const ALWAYS_OPEN = 3;

export type Pack = Record<string, Blob[]>;

const packs = new Map<string, Promise<Pack>>();

/** Reads a file of pictures: the length of its index, the index, and then the pictures. */
async function fetchPack(name: string): Promise<Pack> {
  const answer = await fetch(`${FOLDER}/${name}.bin?${EDITION}`);
  if (!answer.ok) throw new Error(`Could not load ${name}`);
  const data = await answer.arrayBuffer();
  const length = new DataView(data).getUint32(0, true);
  const index = JSON.parse(new TextDecoder().decode(new Uint8Array(data, 4, length))) as Record<string, [start: number, size: number][]>;
  const from = 4 + length;
  return Object.fromEntries(Object.entries(index).map(([clip, parts]) => [clip, parts.map(([start, size]) => new Blob([new Uint8Array(data, from + start, size)]))]));
}

export function loadPack(name: string): Promise<Pack> {
  let pack = packs.get(name);
  if (!pack) {
    pack = fetchPack(name);
    packs.set(name, pack);
    // The next one to ask tries again.
    pack.catch(() => packs.delete(name));
  }
  return pack;
}

/** Opens a whole clip at once. Whoever asks for it closes it again. */
export const openAll = (blobs: Blob[]) => Promise.all(blobs.map((blob) => createImageBitmap(blob)));

/** The frames of a clip, wherever they come from */
export interface Shots {
  readonly length: number;
  want: (i: number) => void;
  get: (i: number) => ImageBitmap | undefined;
}

/** Frames that are open already */
export const shotsOf = (frames: ImageBitmap[]): Shots => ({ length: frames.length, want: () => undefined, get: (i) => frames[i] });

/** More at once would leave a phone no time to draw. */
const OPEN_AT_ONCE = 4;

/** Opens clips that are needed later on, one after another. The frames of a clip show up in its list once all of them are open. */
export function openLater(...clips: Blob[][]): ImageBitmap[][] {
  const lists = clips.map((): ImageBitmap[] => []);
  void (async () => {
    for (const [i, blobs] of clips.entries()) {
      const frames: ImageBitmap[] = [];
      for (let from = 0; from < blobs.length; from += OPEN_AT_ONCE) frames.push(...(await openAll(blobs.slice(from, from + OPEN_AT_ONCE))));
      lists[i].push(...frames);
    }
  })().catch(() => undefined);
  return lists;
}

/** Opened frames, the one used last at the end */
const open = new Map<string, () => void>();
let clips = 0;

export class Clip implements Shots {
  private frames: (ImageBitmap | undefined)[] = [];
  private opening = new Set<number>();
  private id = clips++;

  constructor(private blobs: Blob[]) {}

  get length() {
    return this.blobs.length;
  }

  /** Gets a frame ready, and keeps it from being closed for a while. */
  want(i: number) {
    if (this.frames[i]) {
      this.touch(i);
      return;
    }
    if (this.opening.has(i)) return;
    this.opening.add(i);
    createImageBitmap(this.blobs[i])
      .then((frame) => {
        this.frames[i] = frame;
        this.touch(i);
      })
      .catch(() => undefined)
      .finally(() => this.opening.delete(i));
  }

  /** Done once its first frame can be drawn */
  async start() {
    this.frames[0] ??= await createImageBitmap(this.blobs[0]);
    this.touch(0);
  }

  /** This frame, or the closest one that is open */
  get(i: number): ImageBitmap | undefined {
    this.want(i);
    for (let far = 0; far < this.length; far++) {
      const frame = this.frames[i - far] ?? this.frames[i + far];
      if (frame) return frame;
    }
    return undefined;
  }

  private touch(i: number) {
    if (this.length <= ALWAYS_OPEN) return;
    const key = `${this.id}/${i}`;
    const close =
      open.get(key) ??
      (() => {
        this.frames[i]?.close();
        this.frames[i] = undefined;
      });
    open.delete(key);
    open.set(key, close);
    if (open.size <= MOST_OPEN) return;
    const [oldest, closeOldest] = open.entries().next().value!;
    open.delete(oldest);
    closeOldest();
  }
}

/** Small pictures that several animals use: dust, stars, wool and so on. They stay open. */
export type Shared = Record<"bulb" | "bang" | "star" | "clod" | "lock" | "hole" | "puff" | "fish" | "tuft", ImageBitmap[]>;

let shared: Promise<Shared> | null = null;

export function loadShared(): Promise<Shared> {
  shared ??= loadPack("shared").then(async (pack) => Object.fromEntries(await Promise.all(Object.entries(pack).map(async ([name, blobs]) => [name, await openAll(blobs)]))) as Shared);
  shared.catch(() => (shared = null));
  return shared;
}
