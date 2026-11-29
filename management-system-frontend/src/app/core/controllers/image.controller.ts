import {inject, Service} from '@angular/core';
import {ImageService} from "../services/image.service";

@Service()
export class ImageController {

    private readonly imageService = inject(ImageService);
    readonly title = 'Gallery';
    readonly emptyText = 'Your gallery is empty.';
    readonly photos = this.imageService.images;

}
