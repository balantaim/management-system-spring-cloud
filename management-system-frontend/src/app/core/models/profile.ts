export interface UpdateFullNameRequest {
    fullName: string;
}

export interface UpdateFullNameResponse {
    fullName: string;
}

export interface UserProfileResponse {
    fullName: string;
}

export type ProfileStatus =
    | 'success'
    | 'invalid_data'
    | 'failed'
    | 'reported'
    | 'timeout'
    | 'no_user_id';

/** 'reported' means the HTTP error interceptor has already shown a toast, so nothing more is shown */
export const PROFILE_MESSAGES: Record<ProfileStatus, string> = {
    success: 'Your full name was updated',
    invalid_data: 'Please check the entered full name and try again',
    failed: 'Could not update your full name, please try again later',
    reported: '',
    timeout: 'Timeout',
    no_user_id: 'Please sign in again to update your full name',
};

export interface ProfileResult {
    status: ProfileStatus;
    message: string;
}

/** Thrown by UserApiService; ProfileService turns it into a ProfileResult */
export class ProfileError extends Error {
    constructor(readonly status: Exclude<ProfileStatus, 'success' | 'no_user_id'>) {
        super(status);
        this.name = 'ProfileError';
    }
}
