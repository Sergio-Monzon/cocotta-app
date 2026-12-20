import sharp, { type Metadata } from 'sharp';

import { CodedError } from '../../../shared/errors/coded-error.js';
import { CODES } from '../../../shared/errors/codes.js';
import type { ImageProcessor, PhotoCopies } from '../../application/ports/image-processor.js';

// `libvips` keeps the last images open in case the same one comes again, and here each one is new: with
// eight progressive photos in a row, that and the arenas of the allocator (`MALLOC_ARENA_MAX` in the
// `Dockerfile`) took 790 MB (ADR-0016).
sharp.cache(false);

const LARGE = 1600;
const SMALL = 480;

/** A small file can unfold into an enormous image. The biggest phones take some 50 megapixels. */
const MAX_PIXELS = 50_000_000;

/**
 * One, because the instance of the demo has 512 MB: two PNG of 50 megapixels at once filled them
 * (measured on 19/12/2026). The others wait, some 300 ms for each photo.
 */
const MAX_AT_ONCE = 1;

/**
 * `libvips` reads a photo line by line, except one that arrives in several passes: an interlaced PNG or
 * a progressive JPEG, which it needs whole. One of 2 MB took 604 MB, more than the instance has
 * (measured on 19/12/2026, ADR-0016). This takes a progressive photo of 33 megapixels.
 */
const MAX_HELD_BYTES = 100_000_000;

const PNG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
const JPEG = Buffer.from([0xff, 0xd8, 0xff]);

/**
 * Whether the content starts as one of the three formats. It is checked before `libvips` sees the
 * image, because it would open others, such as an SVG, which can ask for other files.
 */
function isSupported(image: Buffer): boolean {
  return (
    image.subarray(0, JPEG.length).equals(JPEG) ||
    image.subarray(0, PNG.length).equals(PNG) ||
    (image.toString('latin1', 0, 4) === 'RIFF' && image.toString('latin1', 8, 12) === 'WEBP')
  );
}

/** The port on `sharp`, which writes no metadata unless it is asked to (ADR-0016). */
export class SharpImageProcessor implements ImageProcessor {
  private running = 0;
  private readonly waiting: (() => void)[] = [];

  async copiesOf(image: Buffer): Promise<PhotoCopies> {
    if (!isSupported(image)) throw new CodedError(CODES.PHOTO_FORMAT_UNSUPPORTED);
    await this.turn();
    try {
      // It reads the header only, whose sizes are the ones that `libvips` then holds in memory.
      if (heldBytes(await sharp(image).metadata()) > MAX_HELD_BYTES) {
        throw new CodedError(CODES.PHOTO_UNREADABLE);
      }
      // One after the other, so that only one copy is open at a time.
      const large = await copyOf(image, LARGE);
      return { large, small: await copyOf(large, SMALL) };
    } catch {
      // The error of `sharp` is dropped: it can name what it found in the image.
      throw new CodedError(CODES.PHOTO_UNREADABLE);
    } finally {
      // Whoever waits takes this place, so nobody else can slip in between.
      const next = this.waiting.shift();
      if (next === undefined) this.running -= 1;
      else next();
    }
  }

  /** Waits until fewer than `MAX_AT_ONCE` images are open. */
  private async turn(): Promise<void> {
    if (this.running < MAX_AT_ONCE) {
      this.running += 1;
      return;
    }
    await new Promise<void>((resolve) => this.waiting.push(resolve));
  }
}

/** The memory that an image in several passes takes, more or less, and 0 for any other. */
function heldBytes(image: Metadata): number {
  if (!image.isProgressive) return 0;
  const pixels = image.width * image.height;
  if (image.format === 'jpeg') {
    // Two bytes for each coefficient, and a quarter of those of the colour in a 4:2:0.
    return pixels * 2 * (image.chromaSubsampling === '4:2:0' ? 1.5 : image.channels);
  }
  // With 16 bits, it holds half as much again as the image itself.
  return pixels * image.channels * (image.depth === 'uchar' ? 1 : 3);
}

function copyOf(image: Buffer, side: number): Promise<Buffer> {
  return (
    sharp(image, { limitInputPixels: MAX_PIXELS, failOn: 'truncated' })
      // Turns the image as its metadata says, because the copy will not carry it.
      .autoOrient()
      .resize({ width: side, height: side, fit: 'inside', withoutEnlargement: true })
      .webp()
      .toBuffer()
  );
}
