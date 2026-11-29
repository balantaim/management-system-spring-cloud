import {Service, signal} from '@angular/core';
import {Photo} from "../models/photo";

@Service()
export class ImageService {

    private readonly list = signal<readonly Photo[]>([]);
    readonly images = this.list.asReadonly();

}
