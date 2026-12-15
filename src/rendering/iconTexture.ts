import { CanvasTexture, SRGBColorSpace } from 'three';
import { iconUrl, type SignFace } from '../art/icons';

export interface IconLayer {
  readonly svg: string;
  /** Normalised rectangle inside the canvas: x, y, width, height in [0, 1]. */
  readonly rect: readonly [number, number, number, number];
}

/** Layers of a sign face inside `rect`: the main picture, or the letter with its picture beside it. */
export function signFaceLayers(face: SignFace, rect: IconLayer['rect']): IconLayer[] {
  const [x, y, w, h] = rect;
  if (!face.companion) return [{ svg: face.main, rect }];
  // The letter and its picture side by side, never overlapping: both stay readable (user feedback).
  // The picture is as big as the letter while it is new, small once the letter is well known.
  const picture = face.smallCompanion ? 0.3 : 0.46;
  return [
    { svg: face.main, rect: [x - w * 0.06, y + h * 0.18, w * 0.64, h * 0.64] },
    { svg: face.companion, rect: [x + w * 0.6, y + h * (0.5 - picture / 2), w * picture, h * picture] },
  ];
}

/**
 * Draws icons onto a canvas texture (offline, from inline SVG). The texture is returned at once
 * and filled as soon as the images are decoded.
 */
export function iconTexture(layers: readonly IconLayer[], background: string | null, size = 256): CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.anisotropy = 4;

  const context = canvas.getContext('2d');
  if (!context) return texture;

  if (background) {
    context.fillStyle = background;
    context.beginPath();
    context.roundRect(size * 0.04, size * 0.04, size * 0.92, size * 0.92, size * 0.14);
    context.fill();
  }

  void Promise.all(layers.map((layer) => loadImage(iconUrl(layer.svg)))).then((images) => {
    images.forEach((image, i) => {
      const [x, y, w, h] = layers[i]!.rect;
      context.drawImage(image, x * size, y * size, w * size, h * size);
    });
    texture.needsUpdate = true;
  });

  return texture;
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error('Icon image could not be decoded'));
    image.src = src;
  });
}
