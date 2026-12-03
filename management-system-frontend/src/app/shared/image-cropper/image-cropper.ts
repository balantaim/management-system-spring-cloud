import {
    afterNextRender,
    Component,
    effect,
    ElementRef,
    inject,
    Injector,
    input,
    untracked,
    viewChild
} from '@angular/core';
import Cropper from 'cropperjs';
import {environment} from "../../../environments/environment";

const DEFAULT_SELECTION_COVERAGE = 0.8;

/** How much of the picture the selection covers when it is placed or reset; anything outside 0..1 falls back to the default */
const SELECTION_COVERAGE =
    Number.isFinite(environment.cropSelectionCoverage)
    && environment.cropSelectionCoverage > 0
    && environment.cropSelectionCoverage <= 1
        ? environment.cropSelectionCoverage
        : DEFAULT_SELECTION_COVERAGE;

@Component({
    imports: [],
    selector: 'app-image-cropper',
    templateUrl: './image-cropper.html',
    host: {class: 'block h-full w-full'},
})
export class ImageCropper {

    readonly src = input.required<string>();
    /** Shows the selection and lets the user choose an area */
    readonly active = input(false);
    /** width / height of the selection; undefined means a free selection */
    readonly aspectRatio = input<number | undefined>(undefined);
    readonly alt = input('Image to crop');
    /** Whether the mouse wheel and pinch gestures can resize the picture. Read when the picture is loaded. */
    readonly zoomable = input(false);

    private readonly injector = inject(Injector);
    private readonly stage = viewChild<ElementRef<HTMLElement>>('stage');

    private cropper: Cropper | null = null;
    private source: HTMLImageElement | null = null;
    private ready = false;

    constructor() {
        effect((onCleanup) => {
            const src = this.src();
            let cancelled = false;

            // wait until the page has drawn the container
            afterNextRender(
                () => {
                    if (!cancelled) {
                        untracked(() => this.create(src));
                    }
                },
                { injector: this.injector },
            );

            onCleanup(() => {
                cancelled = true;
                this.destroy();
            });
        });

        // turning the crop on or off, or choosing another shape
        effect(() => {
            const active = this.active();
            const ratio = this.aspectRatio();

            untracked(() => this.sync(active, ratio));
        });
    }

    /** The selected area as a file, at the picture's real pixel size; null when there is no active crop */
    async toBlob(type = 'image/png', quality?: number): Promise<Blob | null> {
        const selection = this.ready && this.active() ? this.cropper?.getCropperSelection() : null;
        const image = this.cropper?.getCropperImage();
        const source = this.source;

        if (!selection || !image || !source) {
            return null;
        }

        // the picture is shown scaled to fit the window, so convert the selection to the picture's own pixels
        const shownWidth = image.getBoundingClientRect().width;
        const scale = shownWidth > 0 ? source.naturalWidth / shownWidth : 1;

        const width = Math.max(1, Math.round(selection.width * scale));
        const height = Math.max(1, Math.round(selection.height * scale));

        const canvas = await selection.$toCanvas({ width, height });
        return new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, type, quality));
    }

    /** Puts the selection back to its starting position and size */
    reset(): void {
        if (this.ready && this.active()) {
            this.fitSelection(this.aspectRatio());
        }
    }

    private create(src: string): void {
        const container = this.stage()?.nativeElement;

        if (!container) {
            return;
        }

        this.destroy();

        const image = new Image();
        image.alt = this.alt();
        image.src = src;
        this.source = image;

        const cropper = new Cropper(image, { container });
        this.cropper = cropper;

        // hidden until the user starts a crop, so only the picture is visible
        this.setCropVisible(false);

        // the window draws the checkerboard, so it looks the same with the crop on and off
        const canvas = cropper.getCropperCanvas();

        if (canvas) {
            canvas.background = false;
        }

        const cropperImage = cropper.getCropperImage();

        if (cropperImage) {
            cropperImage.scalable = this.zoomable();
        }

        void this.prepare(cropper, image);
    }

    /** Waits for the picture to load and be centered, then applies the current state */
    private async prepare(cropper: Cropper, source: HTMLImageElement): Promise<void> {
        await cropper.getCropperImage()?.$ready();
        await source.decode().catch(() => undefined);
        await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));

        // a new picture replaced this one while waiting
        if (this.cropper !== cropper) {
            return;
        }

        this.ready = true;
        this.sync(this.active(), this.aspectRatio());
    }

    private sync(active: boolean, ratio: number | undefined): void {
        if (!this.ready) {
            return;
        }

        this.setCropVisible(active);

        if (active) {
            this.fitSelection(ratio);
        }
    }

    /** Shows or hides the selection and its shade, and enables or disables the mouse handling */
    private setCropVisible(visible: boolean): void {
        const canvas = this.cropper?.getCropperCanvas();
        const selection = this.cropper?.getCropperSelection();
        const shade = canvas?.querySelector('cropper-shade');

        if (canvas) {
            canvas.disabled = !visible;
        }

        if (selection) {
            selection.hidden = !visible;
        }

        if (shade instanceof HTMLElement) {
            shade.hidden = !visible;
        }
    }

    /** Centers a selection inside the visible part of the picture, so it can never be bigger than the picture or the view */
    private fitSelection(ratio: number | undefined): void {
        const selection = this.cropper?.getCropperSelection();
        const canvas = this.cropper?.getCropperCanvas();
        const image = this.cropper?.getCropperImage();

        if (!selection || !canvas || !image) {
            return;
        }

        const canvasBox = canvas.getBoundingClientRect();
        const imageBox = image.getBoundingClientRect();

        // the picture's area, relative to the cropper, and never outside the cropper itself
        const left = Math.max(imageBox.left, canvasBox.left) - canvasBox.left;
        const top = Math.max(imageBox.top, canvasBox.top) - canvasBox.top;
        const right = Math.min(imageBox.right, canvasBox.right) - canvasBox.left;
        const bottom = Math.min(imageBox.bottom, canvasBox.bottom) - canvasBox.top;

        const areaWidth = right - left;
        const areaHeight = bottom - top;

        if (areaWidth <= 0 || areaHeight <= 0) {
            return;
        }

        let width = areaWidth * SELECTION_COVERAGE;
        let height = areaHeight * SELECTION_COVERAGE;

        if (ratio !== undefined) {
            width = Math.min(width, height * ratio);
            height = width / ratio;
        }

        const x = left + (areaWidth - width) / 2;
        const y = top + (areaHeight - height) / 2;

        // NaN means a free ratio in Cropper.js 2
        selection.aspectRatio = ratio ?? Number.NaN;
        selection.$change(x, y, width, height, ratio);
    }

    private destroy(): void {
        this.ready = false;
        this.cropper?.destroy();
        this.cropper = null;
        this.source = null;
        this.stage()?.nativeElement.replaceChildren();
    }

}
