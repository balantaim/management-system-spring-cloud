import {Component, effect, inject, input} from '@angular/core';
import {Photo} from "../../core/models/photo";
import {PhotoGalleryController} from "../../core/controllers/photo-gallery.controller";
import {DatePipe, NgComponentOutlet} from "@angular/common";
import {LgGalleryComponent} from "@lightgallery/angular";
import {Pagination} from "../pagination/pagination";
import {withZoom} from "@lightgallery/angular/plugins/zoom";
import {withThumbnail} from "@lightgallery/angular/plugins/thumbnail";

@Component({
    imports: [DatePipe, NgComponentOutlet, LgGalleryComponent, Pagination],
    providers: [PhotoGalleryController],
    selector: 'app-photo-gallery',
    templateUrl: './photo-gallery.html',
    host: {class: 'block'}
})
export class PhotoGallery {

    readonly title = input.required<string>();
    readonly photos = input.required<readonly Photo[]>();
    readonly emptyText = input('There are no pictures yet.');

    protected readonly ctrl = inject(PhotoGalleryController);
    protected readonly features = [withThumbnail({thumbWidth: 100}), withZoom()];

    /** On phones lightGallery hides the arrows, the close button and the download button by default; this shows them */
    protected readonly mobileSettings = { controls: true, showCloseIcon: true, download: true };

    constructor() {
        // the controller works on whatever list the page provides
        effect(() => {
            this.ctrl.setPhotos(this.photos());
        });
    }

}
