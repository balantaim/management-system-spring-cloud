import {computed, inject, Injectable, signal} from '@angular/core';
import {
    ASPECT_OPTIONS,
    AspectOption,
    IMAGE_FORMATS,
    ImageFormat,
    ImageSource
} from "../models/image-resource";
import {SubmitButton} from "../../shared/submit-button/submit-button";
import {BUTTON_SIZE} from "../config/ui-size";
import {ImageService} from "../services/image.service";
import {NotificationService} from "../services/notification.service";
import {LoggerService} from "../services/logger.service";
import {UiItem} from "../models/ui-config";
import {environment} from "../../../environments/environment";



const DEFAULT_MAX_MB = 10;

/** A missing or invalid value in the environment falls back to the default */
const MAX_FILE_MB =
    Number.isFinite(environment.maxImageSizeMb) && environment.maxImageSizeMb > 0
        ? environment.maxImageSizeMb
        : DEFAULT_MAX_MB;
const MAX_FILE_BYTES = MAX_FILE_MB * 1024 * 1024;

const FORMAT_BY_MIME: Partial<Record<string, ImageFormat>> = {
    'image/jpeg': 'jpg',
    'image/png': 'png',
    'image/webp': 'webp',
    'image/gif': 'gif',
    'image/bmp': 'bmp',
};

interface ExportSettings {
    type: string;
    quality?: number;
    /** The format of the file the browser writes */
    format: ImageFormat;
}

/** What the browser can write for a cropped picture: JPG and WEBP stay as they are, everything else becomes PNG */
function exportFor(format: ImageFormat): ExportSettings {
    switch (format) {
        case 'jpg': {
            return { type: 'image/jpeg', quality: 0.95, format: 'jpg' };
        }
        case 'webp': {
            return { type: 'image/webp', quality: 0.95, format: 'webp' };
        }
        default: {
            return { type: 'image/png', format: 'png' };
        }
    }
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
    readonly dragging = signal(false);
    readonly applying = signal(false);
    readonly saving = signal(false);

    readonly cropActive = computed(() => this.cropAspect() !== null);

    readonly formatLabel = computed(() => this.source()?.format.toUpperCase() ?? '');

    readonly sizeLabel = computed(() => {
        const bytes = this.source()?.blob.size ?? 0;

        return bytes < 1024 * 1024
            ? `${Math.max(1, Math.round(bytes / 1024))} KB`
            : `${(bytes / 1024 / 1024).toFixed(1)} MB`;
    });

    readonly exportSettings = computed(() => exportFor(this.source()?.format ?? 'png'));

    /** Loaded dynamically, like the buttons of the other pages; the spinner shows while applying */
    readonly applyButton = computed<UiItem>(() => ({
        id: 'apply',
        component: SubmitButton,
        inputs: {
            label: 'Apply crop',
            loading: this.applying(),
            disabled: this.saving(),
            fluid: false,
            size: BUTTON_SIZE,
        },
    }));

    /** The spinner shows while saving */
    readonly saveButton = computed<UiItem>(() => ({
        id: 'save',
        component: SubmitButton,
        inputs: {
            label: 'Save',
            loading: this.saving(),
            disabled: this.source() === null || this.applying(),
            size: BUTTON_SIZE,
        },
    }));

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

            this.cropAspect.set(null);
            this.format.set(format);
            this.source.set({ name: file.name, dataUrl, blob: file, format });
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

    setDragging(value: boolean): void {
        this.dragging.set(value);
    }

    /** Back to the upload step */
    clear(): void {
        this.source.set(null);
        this.cropAspect.set(null);
        this.format.set('jpg');
    }

    /** Replaces the picture with the selected area, and turns the crop off */
    async applyCrop(getBlob: () => Promise<Blob | null>): Promise<void> {
        const image = this.source();

        if (image === null || this.applying() || this.saving()) {
            return;
        }

        this.applying.set(true);

        try {
            const settings = this.exportSettings();
            const blob = await getBlob();

            if (blob === null) {
                this.notify.warn('Please select an area of the image to crop');
                return;
            }

            const dataUrl = await this.readAsDataUrl(blob);

            this.source.set({ ...image, dataUrl, blob, format: settings.format });
            this.cropAspect.set(null);
        } catch (error) {
            this.logger.error('Could not crop the image', error);
            this.notify.error('Could not crop the image, please try again');
        } finally {
            this.applying.set(false);
        }
    }

    /** `getBlob` exports the selected area; it is used only while the crop is active */
    async save(getBlob: () => Promise<Blob | null>): Promise<void> {
        const image = this.source();

        if (image === null || this.saving() || this.applying()) {
            return;
        }

        this.saving.set(true);

        try {
            // while the crop is active, the outlined area is what gets saved; otherwise the current picture
            const file = this.cropActive() ? await getBlob() : image.blob;

            if (file === null) {
                this.notify.warn('Please select an area of the image to save');
                return;
            }

            if (file.size > MAX_FILE_BYTES) {
                this.notify.warn(`The image is larger than ${MAX_FILE_MB} MB`);
                return;
            }

            await this.imageService.create({ file, fileName: image.name, format: this.format() });
            this.notify.success('Image resource is created');
            this.clear();
        } catch (error) {
            this.logger.error('Could not create the image resource', error);
            this.notify.error('Could not create the image, please try again later');
        } finally {
            this.saving.set(false);
        }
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
