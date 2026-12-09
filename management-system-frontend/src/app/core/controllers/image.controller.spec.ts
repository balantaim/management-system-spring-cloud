import {TestBed} from '@angular/core/testing';
import {ImageController} from './image.controller';

describe('ImageController', () => {
    let service: ImageController;

    beforeEach(() => {
        TestBed.configureTestingModule({});
        service = TestBed.inject(ImageController);
    });

    it('should be created', () => {
        expect(service).toBeTruthy();
    });
});
