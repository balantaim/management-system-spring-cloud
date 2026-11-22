import {Component, inject} from '@angular/core';
import {HomeController} from "../../core/controllers/home.controller";
import {RouterLink} from "@angular/router";

@Component({
    imports: [RouterLink],
    providers: [HomeController],
    selector: 'app-home',
    styleUrl: './home.css',
    templateUrl: './home.html',
})
export class Home {
    protected readonly ctrl = inject(HomeController);
}
