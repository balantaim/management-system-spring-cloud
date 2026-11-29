import {computed, effect, inject, Injectable, signal, untracked} from '@angular/core';
import {PhotoService, PLACEHOLDER_IMAGE} from "../services/photo.service";
import {LgGalleryItem} from "@lightgallery/angular";
import {Photo, PhotoType} from "../models/photo";
import {PageSizeService} from "../services/page-size.service";
import {form} from "@angular/forms/signals";
import {UiItem} from "../models/ui-config";
import {TextField} from "../../shared/text-field/text-field";
import {FIELD_SIZE} from "../config/ui-size";


export type SortKey = 'date' | 'name' | 'tag' | 'type';
export type SortDirection = 'asc' | 'desc';

interface SortOption {
    key: SortKey;
    label: string;
    icon: string;
    defaultDirection: SortDirection;
}

export interface TypeOption {
    type: PhotoType;
    count: number;
}

@Injectable()
export class DemosController {

    private readonly photoService = inject(PhotoService);
    private readonly pageSizes = inject(PageSizeService);

    readonly sortOptions: SortOption[] = [
        {key: 'date', label: 'Date', icon: 'pi pi-calendar', defaultDirection: 'desc'},
        {key: 'name', label: 'Name', icon: 'pi pi-sort-alpha-down', defaultDirection: 'asc'},
    ];


    readonly sortKey = signal<SortKey>('date');
    readonly direction = signal<SortDirection>('desc');

    // ---- filters ----

    /** The file types ticked by the user. Nothing ticked means every type is shown. */
    private readonly selectedTypes = signal<ReadonlySet<PhotoType>>(new Set());

    private readonly filterModel = signal({tag: ''});
    private readonly filterForm = form(this.filterModel);

    /** The tag input is loaded dynamically, like the fields of the other pages */
    readonly tagField: UiItem = {
        id: 'tag-filter',
        component: TextField,
        inputs: {
            field: this.filterForm.tag,
            id: 'tag-filter',
            label: 'Tag',
            icon: 'pi pi-tag',
            autocomplete: 'off',
            showMessages: false,
            size: FIELD_SIZE,
        },
    };

    /** Every file type that exists, with the number of pictures of that type */
    readonly typeOptions = computed<TypeOption[]>(() => {
        const counts = new Map<PhotoType, number>();

        for (const photo of this.photoService.photos()) {
            counts.set(photo.type, (counts.get(photo.type) ?? 0) + 1);
        }

        return [...counts.entries()]
            .map(([type, count]) => ({type, count}))
            .sort((a, b) => a.type.localeCompare(b.type));
    });

    /** Ticked types that still exist, so a type that disappears can't leave an empty gallery behind */
    private readonly activeTypes = computed(() => {
        const available = new Set(this.typeOptions().map((option) => option.type));
        return new Set([...this.selectedTypes()].filter((type) => available.has(type)));
    });

    private readonly tagFilter = computed(() => this.filterModel().tag.trim().toLowerCase());

    readonly hasActiveFilters = computed(() => this.activeTypes().size > 0 || this.tagFilter() !== '');

    // ---- paging ----

    readonly pageSizeOptions = this.pageSizes.options;
    readonly pageSize = this.pageSizes.pageSize;

    /** The page the user asked for; `page` below keeps it inside the valid range */
    private readonly requestedPage = signal(1);

    /** Ids of pictures whose grid image failed to load */
    private readonly failedIds = signal<ReadonlySet<string>>(new Set());

    private readonly sortedPhotos = computed(() => {
        const dir = this.direction() === 'asc' ? 1 : -1;

        return [...this.photoService.photos()].sort((a, b) => {
            switch (this.sortKey()) {
                case 'date': {
                    return dir * a.date.localeCompare(b.date);
                }
                case 'name': {
                    return dir * a.title.localeCompare(b.title);
                }
                case 'tag': {
                    return dir * a.tag.localeCompare(b.tag) || a.title.localeCompare(b.title);
                }
                case 'type': {
                    return dir * a.type.localeCompare(b.type) || a.title.localeCompare(b.title);
                }
                default: {
                    return 0;
                }
            }
        });
    });

    /** The sorted pictures that pass both filters: the ticked types and the part of a tag that was typed */
    readonly photos = computed(() => {
        const types = this.activeTypes();
        const tag = this.tagFilter();

        return this.sortedPhotos().filter((photo) => {
            const typeMatches = types.size === 0 || types.has(photo.type);
            const tagMatches = tag === '' || photo.tag.toLowerCase().includes(tag);
            return typeMatches && tagMatches;
        });
    });

    readonly totalItems = computed(() => this.photos().length);

    readonly totalPages = computed(() =>
        Math.max(1, Math.ceil(this.totalItems() / this.pageSize())),
    );

    readonly page = computed(() =>
        Math.min(Math.max(this.requestedPage(), 1), this.totalPages()),
    );

    /** Only the pictures of the current page are shown in the grid */
    readonly pagedPhotos = computed(() => {
        const start = (this.page() - 1) * this.pageSize();
        return this.photos().slice(start, start + this.pageSize());
    });

    // ---- lightbox ----

    /** The lightbox follows the filtered, sorted list, and next/previous continue across pages */
    readonly slides = computed<LgGalleryItem[]>(() =>
        this.photos().map((photo) => {
            // Without a separate thumb, the grid image IS the full image, so its failure means the full image is broken too
            const fullImageBroken = this.failedIds().has(photo.id) && !photo.thumb;

            return {
                src: fullImageBroken ? PLACEHOLDER_IMAGE : photo.src,
                thumb: this.thumbOf(photo),
                alt: photo.alt,
                caption: `${photo.title} · ${photo.tag}`,
            };
        }),
    );

    readonly sortSummary = computed(() => {
        const asc = this.direction() === 'asc';

        switch (this.sortKey()) {
            case 'date': {
                return asc ? 'Sorted by date, oldest first' : 'Sorted by date, newest first';
            }
            case 'name': {
                return asc ? 'Sorted by name, A to Z' : 'Sorted by name, Z to A';
            }
            case 'tag': {
                return asc ? 'Sorted by tag, A to Z' : 'Sorted by tag, Z to A';
            }
            default: {
                return asc ? 'Sorted by file type, A to Z' : 'Sorted by file type, Z to A';
            }
        }
    });

    constructor() {
        // any change of the filters starts again from the first page
        effect(() => {
            this.activeTypes();
            this.tagFilter();
            untracked(() => this.requestedPage.set(1));
        });
    }

    isTypeSelected(type: PhotoType): boolean {
        return this.selectedTypes().has(type);
    }

    toggleType(type: PhotoType): void {
        this.selectedTypes.update((current) => {
            const next = new Set(current);

            if (next.has(type)) {
                next.delete(type);
            } else {
                next.add(type);
            }

            return next;
        });
    }

    clearFilters(): void {
        this.selectedTypes.set(new Set());
        this.filterModel.set({tag: ''});
    }

    /** The image shown in the grid: the thumb if there is one, the default picture if loading failed */
    thumbOf(photo: Photo): string {
        return this.failedIds().has(photo.id) ? PLACEHOLDER_IMAGE : (photo.thumb ?? photo.src);
    }

    markFailed(id: string): void {
        this.failedIds.update((ids) => (ids.has(id) ? ids : new Set(ids).add(id)));
    }

    /** The position of a grid item in the full filtered list, which is what the lightbox needs */
    globalIndex(indexOnPage: number): number {
        return (this.page() - 1) * this.pageSize() + indexOnPage;
    }

    setPage(page: number): void {
        this.requestedPage.set(page);
    }

    /** Saves the new size and keeps the first picture on screen visible */
    setPageSize(size: number): void {
        const firstVisibleIndex = (this.page() - 1) * this.pageSize();

        this.pageSizes.set(size);
        this.requestedPage.set(Math.floor(firstVisibleIndex / this.pageSize()) + 1);
    }

    /** Clicking the active button flips the direction; another button selects it with its default */
    sortBy(key: SortKey): void {
        this.requestedPage.set(1);

        if (this.sortKey() === key) {
            this.direction.update((d) => (d === 'asc' ? 'desc' : 'asc'));
            return;
        }

        const option = this.sortOptions.find((o) => o.key === key);
        this.sortKey.set(key);
        this.direction.set(option?.defaultDirection ?? 'asc');
    }

}
