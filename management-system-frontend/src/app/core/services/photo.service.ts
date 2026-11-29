import {Service, signal} from '@angular/core';
import {Photo} from "../models/photo";


export const PLACEHOLDER_IMAGE = '/images/placeholder.svg';


/** Replace with resources from the server */
const DEMO_PHOTOS: Photo[] = [
    {
        id: 'alpine-dawn', title: 'Alpine Dawn', tag: 'Nature', date: '2025-03-14',
        src: '/user/alpine-dawn.jpeg', type: 'jpeg', alt: 'Layered mountains at sunrise'
    },
    {
        id: 'sunrise', title: 'Sunrise', tag: 'Nature', date: '2026-03-14',
        src: '/user/sunrise.webp', type: 'webp', alt: 'Sunrise'
    },
    {
        id: 'bridge', title: 'Long bridge', tag: 'Building', date: '2025-03-14',
        src: '/user/bridge.avif', type: 'avif', alt: 'Long bridge'
    },
    {
        id: 'tree', title: 'Forest tree', tag: 'Nature', date: '2020-05-24',
        src: '/user/forest-tree.svg', type: 'svg', alt: 'Forest tree'
    },
    {
        id: 'logo', title: 'Company logo', tag: 'Logo', date: '2026-05-24',
        src: '/user/company-logo.webp', type: 'webp', alt: 'Company log'
    }
];

@Service()
export class PhotoService {
    /** Demo data in memory. Later: load from the backend. */
    readonly photos = signal<Photo[]>(DEMO_PHOTOS).asReadonly();
}
