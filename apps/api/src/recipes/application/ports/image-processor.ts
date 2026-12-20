/** The two copies of a photo that are kept, both WebP and with no metadata (D-PHOTOS). */
export interface PhotoCopies {
  /** For the page of the recipe: 1,600 px on its longer side at most. */
  large: Buffer;
  /** For «Mis recetas»: 480 px on its longer side at most. */
  small: Buffer;
}

export interface ImageProcessor {
  /**
   * Opens an image and makes its copies, turned the way it was taken. It throws
   * `PHOTO_FORMAT_UNSUPPORTED` if its content is not JPEG, PNG or WebP, whatever the request says,
   * and `PHOTO_UNREADABLE` if it is one and cannot be opened.
   */
  copiesOf(image: Buffer): Promise<PhotoCopies>;
}

export const IMAGE_PROCESSOR = Symbol('IMAGE_PROCESSOR');
