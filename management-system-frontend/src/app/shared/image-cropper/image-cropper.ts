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

/** How much of the picture the selection covers when it is placed or reset */
const SELECTION_COVERAGE = 0.8;

@Component({
    imports: [],
    selector: 'app-image-cropper',
    templateUrl: './image-cropper.html',
    host: {class: 'block h-full w-full'},
})
export class ImageCropper {

    readonly src = input.required<string>();
    /** The crop is built only while this is true */
    readonly active = input(false);
    /** width / height of the selection; undefined means a free selection */
    readonly aspectRatio = input<number | undefined>(undefined);
    readonly alt = input('Image to crop');
    /** Whether the mouse wheel and pinch gestures can resize the picture. Read when the crop starts. */
    readonly zoomable = input(false);

    private readonly injector = inject(Injector);
    private readonly stage = viewChild<ElementRef<HTMLElement>>('stage');

    private cropper: Cropper | null = null;
    private ready = false;

    constructor() {
        // the cropper exists only while the crop is active; a new picture or a new state rebuilds it
        effect((onCleanup) => {
            const src = this.src();

            if (!this.active()) {
                return;
            }

            let cancelled = false;

            // wait until the page has drawn the container
            afterNextRender(
                () => {
                    if (!cancelled) {
                        untracked(() => this.create(src));
                    }
                },
                {injector: this.injector},
            );

            onCleanup(() => {
                cancelled = true;
                this.destroy();
            });
        });

        // a new shape re-fits the selection inside the picture
        effect(() => {
            const ratio = this.aspectRatio();

            untracked(() => {
                if (this.ready) {
                    this.fitSelection(ratio);
                }
            });
        });
    }

    /** The selected area as a file; null when there is no active crop */
    async toBlob(type = 'image/png', quality?: number): Promise<Blob | null> {
        const selection = this.ready ? this.cropper?.getCropperSelection() : null;

        if (!selection) {
            return null;
        }

        const canvas = await selection.$toCanvas();
        return new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, type, quality));
    }

    /** Puts the selection back to its starting position and size */
    reset(): void {
        if (this.ready) {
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

        const cropper = new Cropper(image, {container});
        this.cropper = cropper;

        const cropperImage = cropper.getCropperImage();

        if (cropperImage) {
            cropperImage.scalable = this.zoomable();
        }

        void this.prepare(cropper);
    }

    /** Waits for the picture to load and be centered, then places the first selection */
    private async prepare(cropper: Cropper): Promise<void> {
        await cropper.getCropperImage()?.$ready();
        await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));

        // the crop was turned off, or a new picture replaced this one, while waiting
        if (this.cropper !== cropper) {
            return;
        }

        this.ready = true;
        this.fitSelection(this.aspectRatio());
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
        this.stage()?.nativeElement.replaceChildren();
    }


}
