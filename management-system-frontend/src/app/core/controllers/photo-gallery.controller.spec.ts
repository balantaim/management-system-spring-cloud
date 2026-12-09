import {TestBed} from '@angular/core/testing';
import {PhotoGalleryController} from './photo-gallery.controller';

describe('PhotoGalleryController', () => {
    let service: PhotoGalleryController;

    beforeEach(() => {
        TestBed.configureTestingModule({});
        service = TestBed.inject(PhotoGalleryController);
    });

    it('should be created', () => {
        expect(service).toBeTruthy();
    });
});
