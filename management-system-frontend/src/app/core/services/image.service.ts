import {inject, Service, signal} from '@angular/core';
import {Photo} from "../models/photo";
import {CreateImageRequest} from "../models/image-resource";
import {LoggerService} from "./logger.service";

@Service()
export class ImageService {

    private readonly logger = inject(LoggerService);
    private readonly list = signal<readonly Photo[]>([]);
    readonly images = this.list.asReadonly();

    /** Test version: waits a moment and succeeds. Later: send the file to the backend and reload the list. */
    async create(request: CreateImageRequest): Promise<void> {
        this.logger.debug('Creating an image resource (test version, nothing is sent)', {
            fileName: request.fileName,
            format: request.format,
            sizeBytes: request.file.size,
        });

        await new Promise<void>((resolve) => setTimeout(resolve, 600));
    }

}
