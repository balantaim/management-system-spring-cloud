import {computed, inject, Injectable, signal} from '@angular/core';
import {
    ASPECT_OPTIONS,
    AspectOption,
    IMAGE_FORMATS,
    ImageFormat,
    ImageSource
} from "../models/image-resource";
import {SubmitButton} from "../../shared/submit-button/submit-button";
import {BUTTON_SIZE, FIELD_SIZE} from "../config/ui-size";
import {ImageService} from "../services/image.service";
import {NotificationService} from "../services/notification.service";
import {LoggerService} from "../services/logger.service";
import {UiItem} from "../models/ui-config";
import {environment} from "../../../environments/environment";
import {
    canvasToBlob,
    drawTransformed,
    flipHorizontal,
    flipVertical,
    IDENTITY_TRANSFORM,
    ImageTransform,
    isIdentity,
    rotateBy
} from "../utils/image-transform";
import {form, maxLength, required, validate} from "@angular/forms/signals";
import {IMAGE_NAME_MAX_LENGTH, IMAGE_TAG_MAX_LENGTH, IMAGE_TAG_PATTERN} from "../validation/image-rules";
import {TextField} from "../../shared/text-field/text-field";


const DEFAULT_MAX_MB = 10;

/** A missing or invalid value in the environment falls back to the default */
const MAX_FILE_MB =
    Number.isFinite(environment.maxImageSizeMb) && environment.maxImageSizeMb > 0
        ? environment.maxImageSizeMb
        : DEFAULT_MAX_MB;
const MAX_FILE_BYTES = MAX_FILE_MB * 1024 * 1024;

const FALLBACK_QUALITY = 90;

function clampQuality(value: number): number {
    return Number.isFinite(value) ? Math.min(100, Math.max(1, Math.round(value))) : FALLBACK_QUALITY;
}

const FORMAT_BY_MIME: Partial<Record<string, ImageFormat>> = {
    'image/jpeg': 'jpg',
    'image/png': 'png',
    'image/webp': 'webp',
    'image/gif': 'gif',
    'image/bmp': 'bmp',
};

/** What the browser writes for a picture that was edited: JPG and WEBP with the chosen quality, everything else as PNG */
function mimeFor(format: ImageFormat): string {
    switch (format) {
        case 'jpg': {
            return 'image/jpeg';
        }
        case 'webp': {
            return 'image/webp';
        }
        default: {
            return 'image/png';
        }
    }
}

interface TransformAction {
    id: string;
    label: string;
    icon: string;
    run: () => void;
}

@Injectable()
export class ImageCreateController {

    private readonly imageService = inject(ImageService);
    private readonly notify = inject(NotificationService);
    private readonly logger = inject(LoggerService);

    readonly maxSizeMb = MAX_FILE_MB;
    readonly aspectOptions = ASPECT_OPTIONS;
    readonly formatOptions = IMAGE_FORMATS;

    readonly source = signal<ImageSource | null>(null);
    /** The chosen crop shape. null means the crop is not active. */
    readonly cropAspect = signal<AspectOption | null>(null);
    /** The format the server converts the image to */
    readonly format = signal<ImageFormat>('jpg');
    /** 1 to 100; used for JPG and WEBP */
    readonly quality = signal(clampQuality(environment.defaultImageQuality));
    readonly transform = signal<ImageTransform>(IDENTITY_TRANSFORM);
    readonly dragging = signal(false);
    readonly rendering = signal(false);
    readonly applying = signal(false);
    readonly saving = signal(false);

    /** Counts the redraws, so an older one that finishes late can't replace a newer one */
    private renderTicket = 0;

    // ---- name and tag ----

    private readonly model = signal({ name: '', tag: '' });

    readonly form = form(this.model, (path) => {
        required(path.name, { message: 'Name is required' });
        validate(path.name, ({ value }) =>
            value() !== '' && value().trim() === ''
                ? { kind: 'blank', message: 'The name cannot be only spaces' }
                : null,
        );
        maxLength(path.name, IMAGE_NAME_MAX_LENGTH, { message: `At most ${IMAGE_NAME_MAX_LENGTH} characters` });

        // the tag is optional, so an empty value is fine
        maxLength(path.tag, IMAGE_TAG_MAX_LENGTH, { message: `At most ${IMAGE_TAG_MAX_LENGTH} characters` });
        validate(path.tag, ({ value }) =>
            value() === '' || IMAGE_TAG_PATTERN.test(value())
                ? null
                : { kind: 'pattern', message: 'One word: letters and numbers only, no spaces or special characters' },
        );
    });

    readonly fields: UiItem[] = [
        {
            id: 'image-name',
            component: TextField,
            inputs: {
                field: this.form.name,
                id: 'image-name',
                label: 'Name',
                icon: 'pi pi-file-edit',
                autocomplete: 'off',
                size: FIELD_SIZE,
            },
        },
        {
            id: 'image-tag',
            component: TextField,
            inputs: {
                field: this.form.tag,
                id: 'image-tag',
                label: 'Tag (optional)',
                icon: 'pi pi-tag',
                autocomplete: 'off',
                size: FIELD_SIZE,
            },
        },
    ];

    // ---- derived state ----

    readonly cropActive = computed(() => this.cropAspect() !== null);
    readonly busy = computed(() => this.rendering() || this.applying() || this.saving());
    readonly qualityApplies = computed(() => this.format() === 'jpg' || this.format() === 'webp');

    readonly formatLabel = computed(() => this.source()?.format.toUpperCase() ?? '');

    /** The size of the uploaded file */
    readonly sizeLabel = computed(() => {
        const bytes = this.source()?.original.size ?? 0;

        return bytes < 1024 * 1024
            ? `${Math.max(1, Math.round(bytes / 1024))} KB`
            : `${(bytes / 1024 / 1024).toFixed(1)} MB`;
    });

    readonly transformActions: TransformAction[] = [
        {
            id: 'rotate-left',
            label: 'Rotate left',
            icon: 'pi pi-undo',
            run: () => {
                void this.updateTransform(rotateBy(this.transform(), -90));
            },
        },
        {
            id: 'rotate-right',
            label: 'Rotate right',
            icon: 'pi pi-refresh',
            run: () => {
                void this.updateTransform(rotateBy(this.transform(), 90));
            },
        },
        {
            id: 'flip-horizontal',
            label: 'Flip horizontal',
            icon: 'pi pi-arrows-h',
            run: () => {
                void this.updateTransform(flipHorizontal(this.transform()));
            },
        },
        {
            id: 'flip-vertical',
            label: 'Flip vertical',
            icon: 'pi pi-arrows-v',
            run: () => {
                void this.updateTransform(flipVertical(this.transform()));
            },
        },
    ];

    /** Loaded dynamically, like the buttons of the other pages; the spinner shows while applying */
    readonly applyButton = computed<UiItem>(() => ({
        id: 'apply',
        component: SubmitButton,
        inputs: {
            label: 'Apply crop',
            loading: this.applying(),
            disabled: this.saving() || this.rendering(),
            fluid: false,
            size: BUTTON_SIZE,
        },
    }));

    /** Disabled until the name (and the tag, when given) are valid; the spinner shows while saving */
    readonly saveButton = computed<UiItem>(() => ({
        id: 'save',
        component: SubmitButton,
        inputs: {
            label: 'Save',
            loading: this.saving(),
            disabled: this.source() === null || this.form().invalid() || this.applying() || this.rendering(),
            size: BUTTON_SIZE,
        },
    }));

    // ---- choosing and editing the picture ----

    async chooseFile(file: File): Promise<void> {
        const format = FORMAT_BY_MIME[file.type];

        if (format === undefined) {
            this.notify.warn('Please choose a JPG, PNG, WEBP, GIF or BMP image');
            return;
        }

        if (file.size > MAX_FILE_BYTES) {
            this.notify.warn(`The image must be smaller than ${MAX_FILE_MB} MB`);
            return;
        }

        try {
            const dataUrl = await this.readAsDataUrl(file);

            this.renderTicket += 1;
            this.rendering.set(false);
            this.cropAspect.set(null);
            this.transform.set(IDENTITY_TRANSFORM);
            this.format.set(format);
            this.model.set({ name: this.nameFromFile(file.name), tag: '' });
            this.source.set({ name: file.name, format, original: file, base: file, edited: false, dataUrl });
        } catch (error) {
            this.logger.error('Could not read the chosen image', error);
            this.notify.error('Could not read the image, please try another one');
        }
    }

    /** Clicking a shape starts the crop with it; clicking the selected shape again cancels the crop */
    toggleCrop(option: AspectOption): void {
        this.cropAspect.update((current) => (current?.id === option.id ? null : option));
    }

    setFormat(format: ImageFormat): void {
        this.format.set(format);
    }

    setQuality(value: number): void {
        this.quality.set(clampQuality(value));
    }

    setDragging(value: boolean): void {
        this.dragging.set(value);
    }

    /** Back to the upload step */
    clear(): void {
        this.renderTicket += 1;
        this.rendering.set(false);
        this.source.set(null);
        this.cropAspect.set(null);
        this.transform.set(IDENTITY_TRANSFORM);
        this.format.set('jpg');
        this.model.set({ name: '', tag: '' });
    }

    /** Replaces the picture with the selected area (as a lossless PNG), and turns the crop off */
    async applyCrop(getBlob: () => Promise<Blob | null>): Promise<void> {
        const image = this.source();

        if (image === null || this.busy()) {
            return;
        }

        this.applying.set(true);

        try {
            const blob = await getBlob();

            if (blob === null) {
                this.notify.warn('Please select an area of the image to crop');
                return;
            }

            const dataUrl = await this.readAsDataUrl(blob);

            // the selection already contains the rotate and flip, so they start again from nothing
            this.transform.set(IDENTITY_TRANSFORM);
            this.source.set({ ...image, base: blob, edited: true, dataUrl });
            this.cropAspect.set(null);
        } catch (error) {
            this.logger.error('Could not crop the image', error);
            this.notify.error('Could not crop the image, please try again');
        } finally {
            this.applying.set(false);
        }
    }

    /** `getSelection` exports the outlined area as a PNG; it is used only while the crop is active */
    async save(getSelection: () => Promise<Blob | null>): Promise<void> {
        const image = this.source();

        if (image === null || this.busy() || this.form().invalid()) {
            return;
        }

        this.saving.set(true);

        try {
            const file = await this.buildFile(image, getSelection);

            if (file === null) {
                this.notify.warn('Please select an area of the image to save');
                return;
            }

            if (file.size > MAX_FILE_BYTES) {
                this.notify.warn(`The image is larger than ${MAX_FILE_MB} MB. Try a lower quality or crop it.`);
                return;
            }

            await this.imageService.create({
                file,
                fileName: image.name,
                name: this.model().name.trim(),
                tag: this.model().tag.trim(),
                format: this.format(),
                quality: this.qualityApplies() ? this.quality() : null,
            });

            this.notify.success('Image resource is created');
            this.clear();
        } catch (error) {
            this.logger.error('Could not create the image resource', error);
            this.notify.error('Could not create the image, please try again later');
        } finally {
            this.saving.set(false);
        }
    }

    // ---- private ----

    /** The file that is uploaded: the original when nothing was edited, otherwise the edited picture encoded once */
    private async buildFile(image: ImageSource, getSelection: () => Promise<Blob | null>): Promise<Blob | null> {
        const target = this.format();
        let picture: Blob = image.base;
        let transform = this.transform();
        let edited = image.edited;

        if (this.cropActive()) {
            const selection = await getSelection();

            if (selection === null) {
                return null;
            }

            picture = selection;
            transform = IDENTITY_TRANSFORM; // the selection already shows the rotate and flip
            edited = true;
        }

        // an untouched upload is sent as it is, and the server converts it
        if (!edited && isIdentity(transform)) {
            return image.original;
        }

        // JPG has no transparency, so transparent areas become white
        const canvas = await drawTransformed(picture, transform, target === 'jpg' ? '#ffffff' : undefined);
        return canvasToBlob(canvas, mimeFor(target), this.qualityApplies() ? this.quality() / 100 : undefined);
    }

    /** Applies a new rotate/flip state and redraws the picture shown in the window */
    private async updateTransform(next: ImageTransform): Promise<void> {
        const image = this.source();

        if (image === null || this.busy()) {
            return;
        }

        this.transform.set(next);
        this.renderTicket += 1;
        const ticket = this.renderTicket;
        this.rendering.set(true);

        try {
            let dataUrl: string;

            if (isIdentity(next)) {
                dataUrl = await this.readAsDataUrl(image.base);
            } else {
                const canvas = await drawTransformed(image.base, next);
                const blob = await canvasToBlob(canvas, 'image/png');

                if (blob === null) {
                    throw new Error('Could not draw the image');
                }

                dataUrl = await this.readAsDataUrl(blob);
            }

            if (ticket === this.renderTicket) {
                this.source.update((current) => (current === null ? current : { ...current, dataUrl }));
            }
        } catch (error) {
            this.logger.error('Could not rotate or flip the image', error);
            this.notify.error('Could not change the image, please try again');
        } finally {
            if (ticket === this.renderTicket) {
                this.rendering.set(false);
            }
        }
    }

    /** "holiday.photo.jpg" becomes "holiday.photo", cut to the longest allowed name */
    private nameFromFile(fileName: string): string {
        const withoutExtension = fileName.replace(/\.[^.]+$/, '');
        return (withoutExtension || fileName).slice(0, IMAGE_NAME_MAX_LENGTH);
    }

    private readAsDataUrl(file: Blob): Promise<string> {
        return new Promise<string>((resolve, reject) => {
            const reader = new FileReader();

            reader.onload = () => resolve(String(reader.result));
            reader.onerror = () => reject(reader.error);
            reader.readAsDataURL(file);
        });
    }

}
