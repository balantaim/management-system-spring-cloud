import {Component, inject} from '@angular/core';
import {AuthService} from "../../core/services/auth.service";
import {Card} from "../../shared/card/card";
import {NgComponentOutlet} from "@angular/common";
import {AccountController} from "../../core/controllers/account.controller";
import {RouterLink} from "@angular/router";

@Component({
    imports: [NgComponentOutlet, Card, RouterLink],
    providers: [AccountController],
    selector: 'app-account',
    templateUrl: './account.html',
})
export class Account {

    protected readonly user = inject(AuthService).user;
    protected readonly ctrl = inject(AccountController);

}
