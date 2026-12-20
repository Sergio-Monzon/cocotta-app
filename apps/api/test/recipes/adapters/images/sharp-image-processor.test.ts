import sharp from 'sharp';
import { describe, expect, it } from 'vitest';

import { SharpImageProcessor } from '../../../../src/recipes/adapters/images/sharp-image-processor.js';
import { CodedError } from '../../../../src/shared/errors/coded-error.js';
import { CODES } from '../../../../src/shared/errors/codes.js';

const processor = new SharpImageProcessor();
const UNSUPPORTED = new CodedError(CODES.PHOTO_FORMAT_UNSUPPORTED);
const UNREADABLE = new CodedError(CODES.PHOTO_UNREADABLE);

function picture(width: number, height: number) {
  return sharp({ create: { width, height, channels: 3, background: '#b5452a' } });
}

/** With transparency and 16 bits for each colour: 8 bytes for each pixel. */
function deep(width: number, height: number) {
  return sharp({
    create: { width, height, channels: 4, background: { r: 181, g: 69, b: 42, alpha: 0.5 } },
  }).toColourspace('rgb16');
}

/** A photo as a phone takes it: lying on its side, with where and with what it was taken. */
function phonePhoto(width: number, height: number): Promise<Buffer> {
  return picture(width, height)
    .withMetadata({ orientation: 6 })
    .withExifMerge({
      IFD0: { Make: 'A phone' },
      IFD3: { GPSLatitudeRef: 'N', GPSLatitude: '40/1 25/1 0/1' },
    })
    .jpeg()
    .toBuffer();
}

describe('SharpImageProcessor (D-PHOTOS)', () => {
  it('takes out where and how the photo was taken', async () => {
    const photo = await phonePhoto(64, 32);
    // The test is worth something only if the photo had it.
    expect(photo.includes('A phone')).toBe(true);
    expect((await sharp(photo).metadata()).exif).toBeDefined();

    const copies = await processor.copiesOf(photo);

    for (const copy of [copies.large, copies.small]) {
      const { exif, xmp, iptc, icc, orientation } = await sharp(copy).metadata();
      expect({ exif, xmp, iptc, icc, orientation }).toEqual({});
      expect(copy.includes('A phone')).toBe(false);
    }
  });

  it('turns it the way it was taken, before forgetting which way that was', async () => {
    const { large } = await processor.copiesOf(await phonePhoto(64, 32));

    expect(await sharp(large).metadata()).toMatchObject({ format: 'webp', width: 32, height: 64 });
  });

  it('makes a copy of 1,600 px and another of 480 px on the longer side', async () => {
    const { large, small } = await processor.copiesOf(await picture(3200, 1600).jpeg().toBuffer());

    expect(await sharp(large).metadata()).toMatchObject({ width: 1600, height: 800 });
    expect(await sharp(small).metadata()).toMatchObject({ width: 480, height: 240 });
  });

  it('never makes a small photo bigger', async () => {
    const { large, small } = await processor.copiesOf(await picture(300, 200).png().toBuffer());

    expect(await sharp(large).metadata()).toMatchObject({ width: 300, height: 200 });
    expect(await sharp(small).metadata()).toMatchObject({ width: 300, height: 200 });
  });

  it.each(['jpeg', 'png', 'webp'] as const)('takes a %s', async (format) => {
    const image = await picture(10, 10).toFormat(format).toBuffer();

    expect((await processor.copiesOf(image)).small.length).toBeGreaterThan(0);
  });

  it.each([
    ['a GIF', () => picture(10, 10).gif().toBuffer()],
    ['an AVIF, of the family of HEIC', () => picture(10, 10).avif().toBuffer()],
    ['a TIFF', () => picture(10, 10).tiff().toBuffer()],
    ['an SVG', () => Promise.resolve(Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"/>'))],
    ['a PDF', () => Promise.resolve(Buffer.from('%PDF-1.7'))],
    ['nothing', () => Promise.resolve(Buffer.alloc(0))],
  ])('refuses %s', async (_, image) => {
    await expect(processor.copiesOf(await image())).rejects.toThrow(UNSUPPORTED);
  });

  it('refuses a photo that arrived cut', async () => {
    const whole = await sharp({
      create: {
        width: 400,
        height: 400,
        channels: 3,
        background: 'white',
        noise: { type: 'gaussian', mean: 128, sigma: 60 },
      },
    })
      .jpeg()
      .toBuffer();

    await expect(processor.copiesOf(whole.subarray(0, whole.length / 2))).rejects.toThrow(
      UNREADABLE,
    );
  });

  it('refuses a small file that unfolds into an enormous image', async () => {
    const bomb = await picture(10_000, 5_001).png().toBuffer();
    expect(bomb.length).toBeLessThan(1_000_000);

    await expect(processor.copiesOf(bomb)).rejects.toThrow(UNREADABLE);
  });

  // `libvips` needs these whole in memory, and not line by line (measured on 19/12/2026, ADR-0016).
  it.each([
    ['an interlaced PNG of 16 bits', () => deep(3_000, 3_000).png({ progressive: true })],
    ['an interlaced PNG', () => picture(6_000, 5_600).png({ progressive: true })],
    ['a progressive JPEG', () => picture(6_000, 5_600).jpeg({ progressive: true })],
    [
      'a progressive JPEG with all its colour',
      () => picture(4_200, 4_000).jpeg({ progressive: true, chromaSubsampling: '4:4:4' }),
    ],
  ])('refuses %s that would not fit in memory', async (_, image) => {
    await expect(processor.copiesOf(await image().toBuffer())).rejects.toThrow(UNREADABLE);
  });

  it.each([
    ['an interlaced PNG of 16 bits', () => deep(2_800, 2_900).png({ progressive: true })],
    ['an interlaced PNG', () => picture(6_000, 5_500).png({ progressive: true })],
    ['a progressive JPEG', () => picture(6_000, 5_500).jpeg({ progressive: true })],
    [
      'a progressive JPEG with all its colour',
      () => picture(4_100, 4_000).jpeg({ progressive: true, chromaSubsampling: '4:4:4' }),
    ],
    ['a common photo of 50 megapixels', () => picture(10_000, 5_000).jpeg()],
  ])('takes %s that fits', async (_, image) => {
    const { small } = await processor.copiesOf(await image().toBuffer());
    expect(small.length).toBeGreaterThan(0);
  });

  it('says nothing about the image in its error', async () => {
    const error = await processor
      .copiesOf(Buffer.from([0xff, 0xd8, 0xff, 0x00]))
      .catch((reason: unknown) => reason);

    expect(error).toEqual(UNREADABLE);
    expect((error as Error).cause).toBeUndefined();
  });
});
