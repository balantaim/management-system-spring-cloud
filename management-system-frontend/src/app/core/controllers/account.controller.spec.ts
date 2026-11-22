import {TestBed} from '@angular/core/testing';
import {AccountController} from './account.controller';

describe('AccountController', () => {
    let service: AccountController;

    beforeEach(() => {
        TestBed.configureTestingModule({});
        service = TestBed.inject(AccountController);
    });

    it('should be created', () => {
        expect(service).toBeTruthy();
    });
});
