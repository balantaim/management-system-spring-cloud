import {inject, Service} from '@angular/core';
import {HomeFeature, HomeStat, HomeStep, HomeValue} from "../models/home-content";
import {AuthService} from "../services/auth.service";


@Service()
export class HomeController {

    private readonly auth = inject(AuthService);

    readonly isLoggedIn = this.auth.isLoggedIn;

    readonly features: HomeFeature[] = [
        {
            icon: 'pi pi-cloud-upload',
            title: 'Secure image storage',
            description:
                'Keep every original safe with encrypted storage, automatic backups and version history. Your files stay yours.',
        },
        {
            icon: 'pi pi-pencil',
            title: 'Built-in image editing',
            description:
                'Crop, resize, rotate and adjust brightness, contrast and color right in the browser, with no extra software.',
        },
        {
            icon: 'pi pi-sync',
            title: 'File type conversion',
            description:
                'Convert between JPEG, PNG, WebP and AVIF in one click, or convert a whole folder in a single batch.',
        },
        {
            icon: 'pi pi-bookmark',
            title: 'Logos and watermarks',
            description:
                'Add your logo or a text watermark to any image, choose its position and opacity, and apply it to many images at once.',
        },
        {
            icon: 'pi pi-tags',
            title: 'Tags and search',
            description:
                'Organize pictures with tags, sort them by date, name, type or tag, and find any image in seconds.',
        },
        {
            icon: 'pi pi-share-alt',
            title: 'Share and deliver',
            description:
                'Share a private link, or deliver optimized images to your website through our fast global network.',
        },
    ];

    readonly steps: HomeStep[] = [
        {
            title: 'Upload',
            description: 'Drag and drop your pictures or import a whole folder. Originals are stored untouched.',
        },
        {
            title: 'Edit and convert',
            description: 'Crop, adjust, add a watermark and pick the output format. Edits never overwrite the original.',
        },
        {
            title: 'Share and deliver',
            description: 'Download the result, send a private link, or serve the images directly to your website.',
        },
    ];

    readonly stats: HomeStat[] = [
        {value: '4.8M', label: 'Images stored'},
        {value: '12,000+', label: 'Happy customers'},
        {value: '99.9%', label: 'Uptime last year'},
        {value: '24', label: 'People on the team'},
    ];

    readonly values: HomeValue[] = [
        {
            title: 'Privacy first',
            description: 'We never sell or analyze your pictures. Your library is yours alone.',
        },
        {
            title: 'Simple by design',
            description: 'Every tool does one job well, so you spend your time on pictures, not on menus.',
        },
        {
            title: 'Fast everywhere',
            description: 'Images are optimized and delivered from locations close to your visitors.',
        },
    ];

}
