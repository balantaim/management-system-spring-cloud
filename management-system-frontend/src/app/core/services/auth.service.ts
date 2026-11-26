import {computed, inject, Service, signal} from '@angular/core';
import {LoginRequest} from "../models/login-request";
import {RegisterRequest} from "../models/register-request";
import {AuthUser} from "../models/auth-user";
import {
    AUTH_MESSAGES,
    AuthError,
    AuthResult,
    AuthStatus,
    REGISTER_MESSAGES,
    RegisterError,
    RegisterResult,
    RegisterStatus
} from "../models/auth-result";
import {isTokenExpired, readAuthorities} from "../utils/jwt";
import {AUTHORITY} from "../models/authority";
import {AuthApiService} from "./auth-api.service";
import {TokenStorageService} from "./token-storage.service";
import {LoggerService} from "./logger.service";
import {UserApiService} from "./user-api.service";

@Service()
export class AuthService {

    private readonly api = inject(AuthApiService);
    private readonly userApi = inject(UserApiService);
    private readonly storage = inject(TokenStorageService);
    private readonly logger = inject(LoggerService);

    private readonly currentUser = signal<AuthUser | null>(null);
    private readonly accessToken = signal<string | null>(null);

    readonly user = this.currentUser.asReadonly();
    readonly isLoggedIn = computed(() => this.currentUser() !== null);

    /** Read from the access token, so they follow every refresh. UI only: the server enforces access. */
    readonly authorities = computed(() => {
        const token = this.accessToken();
        return token ? readAuthorities(token) : [];
    });
    readonly isAdmin = computed(() => this.hasAuthority(AUTHORITY.admin));
    readonly isCustomer = computed(() => this.hasAuthority(AUTHORITY.customer));

    /** Shared by all callers, so several expired requests trigger only one refresh */
    private refreshing: Promise<boolean> | null = null;

    /** Accepts "ROLE_ADMIN" and "ADMIN": Spring adds the ROLE_ prefix, Quarkus does not */
    hasAuthority(authority: string): boolean {
        const granted = this.authorities();
        return granted.includes(authority) || granted.includes(`ROLE_${authority}`);
    }

    /** Never throws: every outcome is an AuthResult with the text to show */
    async login(request: LoginRequest): Promise<AuthResult> {
        const email = request.email.trim();
        try {
            const response = await this.api.login({email, password: request.password});
            this.storage.saveTokens(response.tokens, response.userId);
            const fullName = await this.loadFullName(email);
            this.setUser(response.tokens.access_token, {email, fullName});

            return {status: 'success', message: AUTH_MESSAGES.success};
        } catch (error) {
            if (!(error instanceof AuthError)) {
                this.logger.error('Unexpected login error', error);
            }

            const status: AuthStatus = error instanceof AuthError ? error.status : 'server_error';
            return {status, message: AUTH_MESSAGES[status]};
        }
    }

    /** Autologin: runs once at startup, before the first route is activated */
    async autoLogin(): Promise<void> {
        const accessToken = this.storage.accessToken;

        if (accessToken && !isTokenExpired(accessToken)) {
            this.accessToken.set(accessToken);
            this.currentUser.set(this.storedUser());
            return;
        }

        if (this.storage.refreshToken) {
            await this.refresh();
            return;
        }

        this.storage.clear();
    }

    /** Gets a new access token with the refresh token. Resolves to true when it worked. */
    refresh(): Promise<boolean> {
        this.refreshing ??= this.requestNewTokens().finally(() => {
            this.refreshing = null;
        });
        return this.refreshing;
    }

    logout(): void {
        this.storage.clear();
        this.accessToken.set(null);
        this.currentUser.set(null);
    }

    async register(request: RegisterRequest): Promise<RegisterResult> {
        try {
            await this.api.register({
                email: request.email.trim(),
                fullName: request.fullName.trim(),
                password: request.password,
            });
            return {status: 'success', message: REGISTER_MESSAGES.success};
        } catch (error) {
            if (!(error instanceof RegisterError)) {
                this.logger.error('Unexpected register error', error);
            }

            const status: RegisterStatus = error instanceof RegisterError ? error.status : 'server_error';
            return {status, message: REGISTER_MESSAGES[status]};
        }
    }

    /** Updates the name in memory and in storage, so the account page and the header change at once */
    setFullName(fullName: string): void {
        const user = this.currentUser();

        if (user === null) {
            return;
        }

        const updated: AuthUser = {...user, fullName};
        this.storage.saveUser(updated);
        this.currentUser.set(updated);
    }

    /** The name stored on the server; the email-derived name is used when it can't be loaded */
    private async loadFullName(email: string): Promise<string> {
        const userId = this.storage.userId;

        if (userId === null || userId === '') {
            this.logger.warn('No User-Id stored, the name is derived from the email');
            return this.nameFromEmail(email);
        }

        try {
            return await this.userApi.getFullName(userId);
        } catch {
            return this.nameFromEmail(email);
        }
    }

    private async requestNewTokens(): Promise<boolean> {
        const refreshToken = this.storage.refreshToken;
        if (!refreshToken) {
            return false;
        }

        try {
            const response = await this.api.refresh(refreshToken);
            this.storage.saveTokens(response.tokens, response.userId);
            this.setUser(response.tokens.access_token, this.storedUser());
            return true;
        } catch (error) {
            // the server rejected the refresh token, so log out.
            // A network or server failure keeps the tokens, so a later attempt can still work.
            if (error instanceof AuthError && (error.status === 'wrong_credentials' || error.status === 'account_locked')) {
                this.logout();
            }
            return false;
        }
    }

    private setUser(accessToken: string, user: AuthUser): void {
        this.accessToken.set(accessToken);
        this.storage.saveUser(user);
        this.currentUser.set(user);
    }

    private storedUser(): AuthUser {
        return this.storage.user ?? {email: '', fullName: 'User'};
    }

    /** "john.doe@example.com" becomes "John Doe" */
    private nameFromEmail(email: string): string {
        const name = email
            .split('@')[0]
            .split(/[._-]+/)
            .filter(Boolean)
            .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
            .join(' ');
        return name || 'User';
    }

}
