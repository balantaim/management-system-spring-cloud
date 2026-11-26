import {CanActivateFn, Router} from '@angular/router';
import {inject} from "@angular/core";
import {AuthService} from "../services/auth.service";

/** Use after authGuard: lets the user in only if the token has the given authority */
export const authorityGuard = (authority: string): CanActivateFn => () => {
    const auth = inject(AuthService);
    const router = inject(Router);

    if (auth.hasAuthority(authority)) {
        return true;
    }

    return router.createUrlTree(['/']);
};
