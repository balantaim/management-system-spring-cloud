import {TestBed} from '@angular/core/testing';
import {ImageCreateController} from './image-create.controller';

describe('ImageCreateController', () => {
    let service: ImageCreateController;

    beforeEach(() => {
        TestBed.configureTestingModule({});
        service = TestBed.inject(ImageCreateController);
    });

    it('should be created', () => {
        expect(service).toBeTruthy();
    });
});
