import {inject, Service} from '@angular/core';
import {UserApiService} from "./user-api.service";
import {PROFILE_MESSAGES, ProfileError, ProfileResult, ProfileStatus} from "../models/profile";
import {AuthService} from "./auth.service";
import {TokenStorageService} from "./token-storage.service";
import {LoggerService} from "./logger.service";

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
            return this.result('no_user_id');
        }

        try {
            const saved = await this.api.updateFullName(userId, fullName.trim());
            this.auth.setFullName(saved);
            return this.result('success');
        } catch (error) {
            if (error instanceof ProfileError) {
                return this.result(error.status);
            }

            this.logger.error('Unexpected profile error', error);
            return this.result('failed');
        }
    }

    private result(status: ProfileStatus): ProfileResult {
        return { status, message: PROFILE_MESSAGES[status] };
    }

}
