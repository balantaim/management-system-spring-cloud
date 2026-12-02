import {Component, inject} from '@angular/core';
import {ImageController} from "../../core/controllers/image.controller";
import {PhotoGallery} from "../../shared/photo-gallery/photo-gallery";
import {RouterLink} from "@angular/router";

@Component({
    imports: [PhotoGallery, RouterLink],
    providers: [ImageController],
    selector: 'app-gallery-page',
    templateUrl: './gallery-page.html',
})
export class GalleryPage {
    protected readonly ctrl = inject(ImageController);
}
