import {Component, computed, input, model} from '@angular/core';
import {FormsModule} from "@angular/forms";
import {Select} from "@openng/optimus-ui/select";

const GAP = 0;

@Component({
    imports: [FormsModule, Select],
    selector: 'app-pagination',
    templateUrl: './pagination.html',
    host: {class: 'block'},
})
export class Pagination {

    readonly totalItems = input.required<number>();
    // 1-based
    readonly page = model.required<number>();
    readonly pageSize = model.required<number>();
    // empty: no page size dropdown
    readonly pageSizeOptions = input<readonly number[]>([]);
    readonly ariaLabel = input('Pagination');

    protected readonly gap = GAP;

    protected readonly totalPages = computed(() =>
        Math.max(1, Math.ceil(this.totalItems() / Math.max(1, this.pageSize()))),
    );

    protected readonly current = computed(() =>
        Math.min(Math.max(this.page(), 1), this.totalPages()),
    );

    protected readonly firstItem = computed(() =>
        this.totalItems() === 0 ? 0 : (this.current() - 1) * this.pageSize() + 1,
    );

    protected readonly lastItem = computed(() =>
        Math.min(this.current() * this.pageSize(), this.totalItems()),
    );

    /** A mutable copy, because the select component does not accept a readonly array */
    protected readonly sizeChoices = computed(() => [...this.pageSizeOptions()]);

    /** First, last and the pages around the current one, with a gap marker where pages are skipped */
    protected readonly pages = computed(() => this.buildPages(this.current(), this.totalPages()));

    protected goTo(page: number): void {
        const target = Math.min(Math.max(page, 1), this.totalPages());

        if (target !== this.current()) {
            this.page.set(target);
        }
    }

    protected selectSize(size: number): void {
        if (size !== this.pageSize()) {
            this.pageSize.set(size);
        }
    }

    private buildPages(current: number, total: number): number[] {
        const wanted = new Set<number>([1, total, current - 1, current, current + 1]);
        const sorted = [...wanted].filter((n) => n >= 1 && n <= total).sort((a, b) => a - b);

        const items: number[] = [];
        let previous = 0;

        for (const n of sorted) {
            if (n - previous === 2) {
                // a single skipped page is shown instead of an ellipsis
                items.push(previous + 1);
            } else if (n - previous > 2) {
                items.push(GAP);
            }

            items.push(n);
            previous = n;
        }

        return items;
    }

}