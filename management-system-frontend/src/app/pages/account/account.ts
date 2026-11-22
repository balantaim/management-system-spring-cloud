import {Component, inject} from '@angular/core';
import {AuthService} from "../../core/services/auth.service";
import {Card} from "../../shared/card/card";
import {NgComponentOutlet} from "@angular/common";
import {AccountController} from "../../core/controllers/account.controller";

@Component({
    imports: [NgComponentOutlet, Card],
    providers: [AccountController],
    selector: 'app-account',
    styleUrl: './account.css',
    templateUrl: './account.html',
})
export class Account {

    protected readonly user = inject(AuthService).user;
    protected readonly ctrl = inject(AccountController);

}
