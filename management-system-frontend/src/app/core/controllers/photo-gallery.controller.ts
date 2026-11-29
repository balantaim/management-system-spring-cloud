import {computed, effect, inject, Injectable, signal, untracked} from '@angular/core';
import {Photo, PhotoType} from "../models/photo";
import {PLACEHOLDER_IMAGE} from "../services/photo.service";
import {form} from "@angular/forms/signals";
import {TextField} from "../../shared/text-field/text-field";
import {FIELD_SIZE} from "../config/ui-size";
import {PageSizeService} from "../services/page-size.service";
import {UiItem} from "../models/ui-config";
import {LgGalleryItem} from "@lightgallery/angular";

export type SortKey = 'date' | 'name' | 'tag' | 'type';
export type SortDirection = 'asc' | 'desc';
export type SearchField = 'name' | 'tag';

interface SortOption {
    key: SortKey;
    label: string;
    icon: string;
    defaultDirection: SortDirection;
}

interface SearchFieldOption {
    value: SearchField;
    label: string;
}

export interface TypeOption {
    type: PhotoType;
    count: number;
}

@Injectable()
export class PhotoGalleryController {

    private readonly pageSizes = inject(PageSizeService);

    /** The pictures the page gives to the gallery (the demo list, the user's own list...) */
    private readonly source = signal<readonly Photo[]>([]);

    setPhotos(photos: readonly Photo[]): void {
        this.source.set(photos);
    }

    // ---- sorting ----

    /** Only date and name are sort buttons; type and tag are filters. Add entries here to bring sort buttons back. */
    readonly sortOptions: SortOption[] = [
        { key: 'date', label: 'Date', icon: 'pi pi-calendar', defaultDirection: 'desc' },
        { key: 'name', label: 'Name', icon: 'pi pi-sort-alpha-down', defaultDirection: 'asc' },
    ];

    readonly sortKey = signal<SortKey>('date');
    readonly direction = signal<SortDirection>('desc');

    // ---- filters ----

    /** False when there are no pictures at all: the sort buttons and the filter box are hidden then */
    readonly hasPhotos = computed(() => this.source().length > 0);

    /** The file types ticked by the user. Nothing ticked means every type is shown. */
    private readonly selectedTypes = signal<ReadonlySet<PhotoType>>(new Set());

    /** What the search box looks at; add an entry (and a case in `photos`) to search another field */
    readonly searchFieldOptions: SearchFieldOption[] = [
        { value: 'name', label: 'Name' },
        { value: 'tag', label: 'Tag' },
    ];

    readonly searchField = signal<SearchField>('name');

    private readonly filterModel = signal({ search: '' });
    private readonly filterForm = form(this.filterModel);

    /** The search input is loaded dynamically; its label follows the chosen field */
    readonly searchItem = computed<UiItem>(() => ({
        id: 'search-filter',
        component: TextField,
        inputs: {
            field: this.filterForm.search,
            id: 'search-filter',
            label: this.searchField() === 'name' ? 'Search by name' : 'Search by tag',
            icon: 'pi pi-search',
            autocomplete: 'off',
            showMessages: false,
            size: FIELD_SIZE,
        },
    }));

    /** Every file type that exists, with the number of pictures of that type */
    readonly typeOptions = computed<TypeOption[]>(() => {
        const counts = new Map<PhotoType, number>();

        for (const photo of this.source()) {
            counts.set(photo.type, (counts.get(photo.type) ?? 0) + 1);
        }

        return [...counts.entries()]
            .map(([type, count]) => ({ type, count }))
            .sort((a, b) => a.type.localeCompare(b.type));
    });

    /** Ticked types that still exist, so a type that disappears can't leave an empty gallery behind */
    private readonly activeTypes = computed(() => {
        const available = new Set(this.typeOptions().map((option) => option.type));
        return new Set([...this.selectedTypes()].filter((type) => available.has(type)));
    });

    private readonly searchText = computed(() => this.filterModel().search.trim().toLowerCase());

    readonly hasActiveFilters = computed(() => this.activeTypes().size > 0 || this.searchText() !== '');

    // ---- paging ----

    readonly pageSizeOptions = this.pageSizes.options;
    readonly pageSize = this.pageSizes.pageSize;

    /** The page the user asked for; `page` below keeps it inside the valid range */
    private readonly requestedPage = signal(1);

    /** Ids of pictures whose grid image failed to load */
    private readonly failedIds = signal<ReadonlySet<string>>(new Set());

    private readonly sortedPhotos = computed(() => {
        const dir = this.direction() === 'asc' ? 1 : -1;

        return [...this.source()].sort((a, b) => {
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

    /** The sorted pictures that pass both filters: the ticked types, and the typed text in the chosen field */
    readonly photos = computed(() => {
        const types = this.activeTypes();
        const text = this.searchText();
        const field = this.searchField();

        return this.sortedPhotos().filter((photo) => {
            const typeMatches = types.size === 0 || types.has(photo.type);
            const searched = field === 'name' ? photo.title : photo.tag;
            const textMatches = text === '' || searched.toLowerCase().includes(text);
            return typeMatches && textMatches;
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
            this.searchText();
            this.searchField();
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

    setSearchField(field: SearchField): void {
        this.searchField.set(field);
    }

    /** Clears the ticked types and the typed text; the chosen search field stays */
    clearFilters(): void {
        this.selectedTypes.set(new Set());
        this.filterModel.set({ search: '' });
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
