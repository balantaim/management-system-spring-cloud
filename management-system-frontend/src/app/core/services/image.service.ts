import {inject, Service, signal} from '@angular/core';
import {Photo} from "../models/photo";
import {CreateImageRequest} from "../models/image-resource";
import {LoggerService} from "./logger.service";

@Service()
export class ImageService {

    private readonly logger = inject(LoggerService);
    /** The signed-in user's pictures. There is no backend endpoint yet, so the list is empty. */
    private readonly list = signal<readonly Photo[]>([]);
    readonly images = this.list.asReadonly();

    /** Test version: waits a moment and succeeds. Later: send the file to the backend and reload the list. */
    async create(request: CreateImageRequest): Promise<void> {
        this.logger.debug('Creating an image resource (test version, nothing is sent)', {
            name: request.name,
            tag: request.tag,
            fileName: request.fileName,
            format: request.format,
            quality: request.quality,
            sizeBytes: request.file.size,
        });

        //Todo request
        await new Promise<void>((resolve) => setTimeout(resolve, 600));
    }

}
