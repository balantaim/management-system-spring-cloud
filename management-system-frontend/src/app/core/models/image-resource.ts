export type ImageFormat = 'jpg' | 'png' | 'webp' | 'gif' | 'bmp';

export interface ImageFormatOption {
    value: ImageFormat;
    label: string;
}

export const IMAGE_FORMATS: ImageFormatOption[] = [
    {value: 'jpg', label: 'JPG'},
    {value: 'png', label: 'PNG'},
    {value: 'webp', label: 'WEBP'},
    {value: 'gif', label: 'GIF'},
    {value: 'bmp', label: 'BMP'},
];

export interface AspectOption {
    id: string;
    label: string;
    /** width / height; undefined means a free selection */
    ratio: number | undefined;
}

export const FREE_ASPECT: AspectOption = {id: 'free', label: 'Free', ratio: undefined};

export const ASPECT_OPTIONS: AspectOption[] = [
    FREE_ASPECT,
    {id: '1-1', label: '1:1', ratio: 1},
    {id: '4-3', label: '4:3', ratio: 4 / 3},
    {id: '3-2', label: '3:2', ratio: 3 / 2},
    {id: '16-9', label: '16:9', ratio: 16 / 9},
];

/** The image the user is editing */
export interface ImageSource {
    /** The name of the uploaded file */
    name: string;
    /** The format of the uploaded file */
    format: ImageFormat;
    /** The uploaded file, never changed */
    original: Blob;
    /** The picture before rotate and flip: the upload, or the result of the last "Apply crop" */
    base: Blob;
    /** True once a crop was applied */
    edited: boolean;
    /** What the editor window shows: `base` with the rotate and flip applied */
    dataUrl: string;
}

export interface CreateImageRequest {
    file: Blob;
    fileName: string;
    name: string;
    /** Empty when the user gave no tag */
    tag: string;
    /** The format the server should convert the image to */
    format: ImageFormat;
    /** 1 to 100 for JPG and WEBP, null for the other formats */
    quality: number | null;
}