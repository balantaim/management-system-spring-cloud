export type Rotation = 0 | 90 | 180 | 270;

/** The picture is mirrored left to right first, then rotated clockwise by `rotation` degrees */
export interface ImageTransform {
    rotation: Rotation;
    mirrored: boolean;
}

export const IDENTITY_TRANSFORM: ImageTransform = {rotation: 0, mirrored: false};

function normalize(degrees: number): Rotation {
    return (((degrees % 360) + 360) % 360) as Rotation;
}

export function isIdentity(transform: ImageTransform): boolean {
    return transform.rotation === 0 && !transform.mirrored;
}

/** Positive degrees turn the picture clockwise. The result is what the user sees, whatever was done before. */
export function rotateBy(transform: ImageTransform, degrees: 90 | -90): ImageTransform {
    return {...transform, rotation: normalize(transform.rotation + degrees)};
}

export function flipHorizontal(transform: ImageTransform): ImageTransform {
    return {rotation: normalize(-transform.rotation), mirrored: !transform.mirrored};
}

/** A vertical flip is a horizontal mirror followed by a half turn */
export function flipVertical(transform: ImageTransform): ImageTransform {
    return {rotation: normalize(180 - transform.rotation), mirrored: !transform.mirrored};
}

/** Draws the picture with the transform applied. `background` fills transparent areas (needed for JPG). */
export async function drawTransformed(
    blob: Blob,
    transform: ImageTransform,
    background?: string,
): Promise<HTMLCanvasElement> {
    const bitmap = await createImageBitmap(blob);

    try {
        const turned = transform.rotation === 90 || transform.rotation === 270;
        const canvas = document.createElement('canvas');
        canvas.width = turned ? bitmap.height : bitmap.width;
        canvas.height = turned ? bitmap.width : bitmap.height;

        const context = canvas.getContext('2d');

        if (context === null) {
            throw new Error('The canvas is not available');
        }

        if (background !== undefined) {
            context.fillStyle = background;
            context.fillRect(0, 0, canvas.width, canvas.height);
        }

        context.translate(canvas.width / 2, canvas.height / 2);
        context.rotate((transform.rotation * Math.PI) / 180);

        if (transform.mirrored) {
            context.scale(-1, 1);
        }

        context.drawImage(bitmap, -bitmap.width / 2, -bitmap.height / 2);
        return canvas;
    } finally {
        bitmap.close();
    }
}

export function canvasToBlob(canvas: HTMLCanvasElement, type: string, quality?: number): Promise<Blob | null> {
    return new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, type, quality));
}
