import {inject, Service} from '@angular/core';
import {ProfileError, UpdateFullNameRequest, UpdateFullNameResponse, UserProfileResponse} from "../models/profile";
import {ApiClientService, RequestTimeoutError} from "../http/api-client.service";
import {HttpErrorResponse, HttpResponse} from "@angular/common/http";
import {classify} from "../http/http-error";
import {LoggerService} from "./logger.service";

const userPath = (userId: string): string => `/api/users/${encodeURIComponent(userId)}`;
const updateFullNamePath = (userId: string): string =>
    `/api/users/update-fullname/${encodeURIComponent(userId)}`;

@Service()
export class UserApiService {

    private readonly client = inject(ApiClientService);
    private readonly logger = inject(LoggerService);

    /** Resolves to the full name stored on the server */
    async getFullName(userId: string): Promise<string> {
        let response: HttpResponse<UserProfileResponse>;

        try {
            response = await this.client.get<UserProfileResponse>(userPath(userId));
        } catch (error) {
            throw this.toProfileError(error);
        }

        const fullName = response.body?.fullName;

        if (typeof fullName !== 'string' || fullName.trim() === '') {
            this.logger.warn('The user response has no fullName');
            throw new ProfileError('failed');
        }
        return fullName.trim();
    }

    /** Resolves to the name saved by the server */
    async updateFullName(userId: string, fullName: string): Promise<string> {
        const body: UpdateFullNameRequest = { fullName };

        try {
            const response = await this.client.put<UpdateFullNameResponse>(updateFullNamePath(userId), body);
            const saved = response.body?.fullName;

            if (typeof saved === 'string' && saved.trim() !== '') {
                return saved;
            }

            this.logger.warn('The update response has no fullName, the submitted value is used');
            return fullName;
        } catch (error) {
            throw this.toProfileError(error);
        }
    }

    private toProfileError(error: unknown): ProfileError {
        if (error instanceof RequestTimeoutError) {
            return new ProfileError('timeout');
        }

        if (error instanceof HttpErrorResponse) {
            switch (classify(error)) {
                case 'bad_request': {
                    return new ProfileError('invalid_data');
                }
                // the error interceptor has already told the user about these
                case 'unauthorized':
                case 'forbidden':
                case 'account_locked':
                case 'too_many_requests':
                case 'server': {
                    return new ProfileError('reported');
                }
                default: {
                    return new ProfileError('failed');
                }
            }
        }

        this.logger.error('Unexpected error while calling the user API', error);
        return new ProfileError('failed');
    }

}
