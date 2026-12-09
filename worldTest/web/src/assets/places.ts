import groceriesPlace from '../../../assets/groceries-pixel-art-320x200-px-v0-moqmtdttkrs11.png';

const DEFAULT_PLACE_IMAGE = groceriesPlace;

const PLACE_IMAGES: Readonly<Record<string, string>> = {
    groceries: groceriesPlace,
};

/** Resolves a place's `image` key to its bundled artwork, or the default image. */
export function placeImageOf(image?: string): string {
    return image ? PLACE_IMAGES[image] ?? DEFAULT_PLACE_IMAGE : DEFAULT_PLACE_IMAGE;
}
