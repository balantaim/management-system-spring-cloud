import {Component, inject} from '@angular/core';
import {ChangePasswordController} from "../../core/controllers/change-password.controller";
import {NgComponentOutlet} from "@angular/common";
import {RouterLink} from "@angular/router";
import {Card} from "../../shared/card/card";

@Component({
    imports: [NgComponentOutlet, RouterLink, Card],
    providers: [ChangePasswordController],
    selector: 'app-change-password',
    templateUrl: './change-password.html',
})
export class ChangePassword {
    protected readonly ctrl = inject(ChangePasswordController);
}
