export type ImageFormat = 'jpg' | 'png' | 'webp' | 'gif' | 'bmp';

export interface ImageFormatOption {
    value: ImageFormat;
    label: string;
}

export const IMAGE_FORMATS: ImageFormatOption[] = [
    { value: 'jpg', label: 'JPG' },
    { value: 'png', label: 'PNG' },
    { value: 'webp', label: 'WEBP' },
    { value: 'gif', label: 'GIF' },
    { value: 'bmp', label: 'BMP' },
];

export interface AspectOption {
    id: string;
    label: string;
    /** width / height; undefined means a free selection */
    ratio: number | undefined;
}

export const FREE_ASPECT: AspectOption = { id: 'free', label: 'Free', ratio: undefined };

export const ASPECT_OPTIONS: AspectOption[] = [
    FREE_ASPECT,
    { id: '1-1', label: '1:1', ratio: 1 },
    { id: '4-3', label: '4:3', ratio: 4 / 3 },
    { id: '3-2', label: '3:2', ratio: 3 / 2 },
    { id: '16-9', label: '16:9', ratio: 16 / 9 },
];

/** The image the user is editing */
export interface ImageSource {
    name: string;
    /** What the editor window shows */
    dataUrl: string;
    /** The current picture as a file: the uploaded file at first, the cropped result after "Apply crop" */
    blob: Blob;
    /** The format of the current picture. A crop can change it (GIF and BMP become PNG). */
    format: ImageFormat;
}

export interface CreateImageRequest {
    file: Blob;
    fileName: string;
    /** The format the server should convert the image to */
    format: ImageFormat;
}