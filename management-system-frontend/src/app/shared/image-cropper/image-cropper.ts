import {Component, effect, ElementRef, inject, input, untracked} from '@angular/core';
import Cropper from 'cropperjs';


@Component({
    imports: [],
    selector: 'app-image-cropper',
    template: '',
    host: {class: 'image-cropper block h-full w-full'}
})
export class ImageCropper {

    readonly src = input.required<string>();
    /** width / height of the crop area; undefined means a free selection */
    readonly aspectRatio = input<number | undefined>(undefined);
    readonly alt = input('Image to crop');
    /** Whether the mouse wheel and pinch gestures can resize the picture. Read when a picture is loaded. */
    readonly zoomable = input(false);

    private readonly container = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
    private cropper: Cropper | null = null;
    private appliedRatio: number | undefined;

    constructor() {
        // a new picture builds a new cropper, and the old one is removed
        effect((onCleanup) => {
            const src = this.src();
            untracked(() => this.create(src));
            onCleanup(() => this.destroy());
        });

        effect(() => {
            const ratio = this.aspectRatio();
            untracked(() => this.applyAspectRatio(ratio));
        });
    }

    /** The selected area as a file. PNG by default, so nothing is lost before the server converts it. */
    async toBlob(type = 'image/png', quality?: number): Promise<Blob | null> {
        const selection = this.cropper?.getCropperSelection();

        if (!selection) {
            return null;
        }

        const canvas = await selection.$toCanvas();
        return new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, type, quality));
    }

    /** Puts the selection back to its starting position and size */
    reset(): void {
        this.cropper?.getCropperSelection()?.$reset();
    }

    private create(src: string): void {
        this.destroy();

        const image = new Image();
        image.alt = this.alt();
        image.src = src;

        this.cropper = new Cropper(image, {container: this.container});
        this.appliedRatio = undefined;

        const cropperImage = this.cropper.getCropperImage();

        if (cropperImage) {
            cropperImage.scalable = this.zoomable();
        }
    }

    private applyAspectRatio(ratio: number | undefined): void {
        const selection = this.cropper?.getCropperSelection();

        if (!selection || ratio === this.appliedRatio) {
            return;
        }

        this.appliedRatio = ratio;

        // NaN means a free ratio in Cropper.js 2
        const value = ratio ?? Number.NaN;
        selection.aspectRatio = value;
        selection.initialAspectRatio = value;
        selection.$reset();
    }

    private destroy(): void {
        this.cropper?.destroy();
        this.cropper = null;
        this.container.replaceChildren();
    }

}
