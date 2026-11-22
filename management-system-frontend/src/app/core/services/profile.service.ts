import {inject, Service} from '@angular/core';
import {UserApiService} from "./user-api.service";
import {PROFILE_MESSAGES, ProfileError, ProfileResult, ProfileStatus} from "../models/profile";
import {AuthService} from "./auth.service";
import {TokenStorageService} from "./token-storage.service";
import {LoggerService} from "./logger.service";
import {
    CHANGE_PASSWORD_MESSAGES,
    ChangePasswordError,
    ChangePasswordResult,
    ChangePasswordStatus
} from "../models/password";

@Service()
export class ProfileService {

    private readonly api = inject(UserApiService);
    private readonly auth = inject(AuthService);
    private readonly storage = inject(TokenStorageService);
    private readonly logger = inject(LoggerService);

    /** Never throws: every outcome is a ProfileResult */
    async updateFullName(fullName: string): Promise<ProfileResult> {
        const userId = this.storage.userId;

        if (userId === null || userId === '') {
            this.logger.error('Cannot update the name: no User-Id is stored (does the backend expose the header to the browser?)');
            return this.profileResult('no_user_id');
        }

        try {
            const saved = await this.api.updateFullName(userId, fullName.trim());
            this.auth.setFullName(saved);
            return this.profileResult('success');
        } catch (error) {
            if (error instanceof ProfileError) {
                return this.profileResult(error.status);
            }

            this.logger.error('Unexpected profile error', error);
            return this.profileResult('failed');
        }
    }

    /** Never throws: every outcome is a ChangePasswordResult */
    async changePassword(oldPassword: string, newPassword: string): Promise<ChangePasswordResult> {
        const userId = this.storage.userId;

        if (userId === null || userId === '') {
            this.logger.error('Cannot change the password: no User-Id is stored (does the backend expose the header to the browser?)');
            return this.passwordResult('no_user_id');
        }

        try {
            await this.api.changePassword(userId, {oldPassword, newPassword});
            return this.passwordResult('success');
        } catch (error) {
            if (error instanceof ChangePasswordError) {
                return this.passwordResult(error.status);
            }

            this.logger.error('Unexpected change-password error', error);
            return this.passwordResult('failed');
        }
    }

    private profileResult(status: ProfileStatus): ProfileResult {
        return {status, message: PROFILE_MESSAGES[status]};
    }

    private passwordResult(status: ChangePasswordStatus): ChangePasswordResult {
        return {status, message: CHANGE_PASSWORD_MESSAGES[status]};
    }

}
