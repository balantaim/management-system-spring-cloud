import {AUTH_MESSAGES} from "./auth-result";

/** The form model; confirmPassword never leaves the form */
export interface ChangePasswordForm {
    oldPassword: string;
    newPassword: string;
    confirmPassword: string;
}

/** What the backend receives */
export interface ChangePasswordRequest {
    oldPassword: string;
    newPassword: string;
}

export type ChangePasswordStatus =
    | 'success'
    | 'wrong_password'
    | 'too_many_requests'
    | 'timeout'
    | 'server_error'
    | 'failed'
    | 'reported'
    | 'no_user_id';

/** 'reported' means the error interceptor has already shown a toast, so nothing more is shown */
export const CHANGE_PASSWORD_MESSAGES: Record<ChangePasswordStatus, string> = {
    success: 'Your password was changed',
    wrong_password: 'Could not change the password. Please check your old password.',
    too_many_requests: AUTH_MESSAGES.too_many_requests,
    timeout: AUTH_MESSAGES.timeout,
    server_error: AUTH_MESSAGES.server_error,
    failed: 'Could not change the password, please try again later',
    reported: '',
    no_user_id: 'Please sign in again to change your password',
};

export interface ChangePasswordResult {
    status: ChangePasswordStatus;
    message: string;
}

/** Thrown by UserApiService; ProfileService turns it into a ChangePasswordResult */
export class ChangePasswordError extends Error {
    constructor(readonly status: Exclude<ChangePasswordStatus, 'success' | 'no_user_id'>) {
        super(status);
        this.name = 'ChangePasswordError';
    }
}
