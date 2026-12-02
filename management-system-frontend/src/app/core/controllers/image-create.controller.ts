import {computed, inject, Injectable, signal} from '@angular/core';
import {
    ASPECT_OPTIONS,
    AspectOption,
    FREE_ASPECT,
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


const MAX_FILE_MB = 10;
const MAX_FILE_BYTES = MAX_FILE_MB * 1024 * 1024;
const FORMAT_BY_MIME: Partial<Record<string, ImageFormat>> = {
    'image/jpeg': 'jpg',
    'image/png': 'png',
    'image/webp': 'webp',
    'image/gif': 'gif',
    'image/bmp': 'bmp',
};

@Injectable()
export class ImageCreateController {

    private readonly imageService = inject(ImageService);
    private readonly notify = inject(NotificationService);
    private readonly logger = inject(LoggerService);

    readonly maxSizeMb = MAX_FILE_MB;
    readonly aspectOptions = ASPECT_OPTIONS;
    readonly formatOptions = IMAGE_FORMATS;

    readonly source = signal<ImageSource | null>(null);
    readonly aspect = signal<AspectOption>(FREE_ASPECT);
    /** The format the server converts the image to */
    readonly format = signal<ImageFormat>('jpg');
    readonly dragging = signal(false);
    readonly saving = signal(false);

    readonly formatLabel = computed(() => this.source()?.format.toUpperCase() ?? '');

    readonly sizeLabel = computed(() => {
        const bytes = this.source()?.sizeBytes ?? 0;

        return bytes < 1024 * 1024
            ? `${Math.max(1, Math.round(bytes / 1024))} KB`
            : `${(bytes / 1024 / 1024).toFixed(1)} MB`;
    });

    /** Loaded dynamically, like the buttons of the other pages; the spinner shows while saving */
    readonly saveButton = computed<UiItem>(() => ({
        id: 'save',
        component: SubmitButton,
        inputs: {
            label: 'Save',
            loading: this.saving(),
            disabled: this.source() === null,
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

            this.aspect.set(FREE_ASPECT);
            this.format.set(format);
            this.source.set({ name: file.name, dataUrl, format, sizeBytes: file.size });
        } catch (error) {
            this.logger.error('Could not read the chosen image', error);
            this.notify.error('Could not read the image, please try another one');
        }
    }

    setAspect(option: AspectOption): void {
        this.aspect.set(option);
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
        this.aspect.set(FREE_ASPECT);
        this.format.set('jpg');
    }

    /** `getBlob` exports the cropped area; it is called after the button shows its spinner */
    async save(getBlob: () => Promise<Blob | null>): Promise<void> {
        const image = this.source();

        if (image === null || this.saving()) {
            return;
        }

        this.saving.set(true);

        try {
            const file = await getBlob();

            if (file === null) {
                this.notify.warn('Please select an area of the image to save');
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

    private readAsDataUrl(file: File): Promise<string> {
        return new Promise<string>((resolve, reject) => {
            const reader = new FileReader();

            reader.onload = () => resolve(String(reader.result));
            reader.onerror = () => reject(reader.error);
            reader.readAsDataURL(file);
        });
    }

}
