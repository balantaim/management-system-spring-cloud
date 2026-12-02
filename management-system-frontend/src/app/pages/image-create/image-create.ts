import {Component, inject, viewChild} from '@angular/core';
import {NgComponentOutlet} from "@angular/common";
import {ImageCreateController} from "../../core/controllers/image-create.controller";
import {RouterLink} from "@angular/router";
import {ImageCropper} from "../../shared/image-cropper/image-cropper";

@Component({
    imports: [NgComponentOutlet, RouterLink, ImageCropper],
    providers: [ImageCreateController],
    selector: 'app-image-create',
    templateUrl: './image-create.html',
})
export class ImageCreate {

    protected readonly ctrl = inject(ImageCreateController);
    private readonly cropper = viewChild(ImageCropper);

    protected onFileInput(event: Event): void {
        const input = event.target as HTMLInputElement;
        const file = input.files?.item(0);

        // lets the user choose the same file again later
        input.value = '';

        if (file) {
            void this.ctrl.chooseFile(file);
        }
    }

    protected onDragOver(event: DragEvent): void {
        event.preventDefault();
        this.ctrl.setDragging(true);
    }

    protected onDrop(event: DragEvent): void {
        event.preventDefault();
        this.ctrl.setDragging(false);

        const file = event.dataTransfer?.files.item(0);

        if (file) {
            void this.ctrl.chooseFile(file);
        }
    }

    protected resetCrop(): void {
        this.cropper()?.reset();
    }

    protected async applyCrop(): Promise<void> {
        await this.ctrl.applyCrop(() => this.exportSelection());
    }

    protected async save(): Promise<void> {
        await this.ctrl.save(() => this.exportSelection());
    }

    private exportSelection(): Promise<Blob | null> {
        const { type, quality } = this.ctrl.exportSettings();
        return this.cropper()?.toBlob(type, quality) ?? Promise.resolve(null);
    }

}
