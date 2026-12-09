export const IMAGE_NAME_MAX_LENGTH = 255;
export const IMAGE_TAG_MAX_LENGTH = 25;

/** One word: letters (any language) and digits only, no spaces or special characters */
export const IMAGE_TAG_PATTERN = /^[\p{L}\p{N}]+$/u;
