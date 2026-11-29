import {environment} from "../../../environments/environment";

const MIDDLE_PAGE_SIZE = 40;

/** The three page sizes users can choose from */
export const PAGE_SIZE_OPTIONS: readonly number[] = [
    environment.basePageSize,
    MIDDLE_PAGE_SIZE,
    environment.maxPageSize,
];

export const DEFAULT_PAGE_SIZE: number = environment.basePageSize;

export function isValidPageSize(value: number): boolean {
    return PAGE_SIZE_OPTIONS.includes(value);
}
