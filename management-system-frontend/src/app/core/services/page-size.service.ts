import {Service, signal} from '@angular/core';
import {DEFAULT_PAGE_SIZE, isValidPageSize, PAGE_SIZE_OPTIONS} from "../config/pagination";

const STORAGE_KEY = 'page_size';

@Service()
export class PageSizeService {

    readonly options = PAGE_SIZE_OPTIONS;
    private readonly size = signal<number>(this.readStored());
    readonly pageSize = this.size.asReadonly();

    /** Values outside the three options are ignored */
    set(size: number): void {
        if (!isValidPageSize(size)) {
            return;
        }

        this.size.set(size);
        this.write(size);
    }

    /** The stored value if it is still valid, otherwise the default */
    private readStored(): number {
        try {
            const raw = localStorage.getItem(STORAGE_KEY);
            const value = raw === null ? Number.NaN : Number(raw);
            return isValidPageSize(value) ? value : DEFAULT_PAGE_SIZE;
        } catch {
            return DEFAULT_PAGE_SIZE;
        }
    }

    private write(size: number): void {
        try {
            localStorage.setItem(STORAGE_KEY, String(size));
        } catch {
            // storage can be full or blocked; the choice then lasts until the page is closed
        }
    }

}
