import {UiItem, UiSize} from "../models/ui-config";
import {computed, inject, Injectable, signal} from "@angular/core";
import {form, minLength, pattern, required, submit, validate} from "@angular/forms/signals";
import {TextField} from "../../shared/text-field/text-field";
import {SubmitButton} from "../../shared/submit-button/submit-button";
import {ChangePasswordForm, ChangePasswordResult} from "../models/password";
import {ProfileService} from "../services/profile.service";
import {NotificationService} from "../services/notification.service";
import {Router} from "@angular/router";
import {HAS_LOWERCASE, HAS_NUMBER, HAS_SPECIAL, HAS_UPPERCASE, PASSWORD_MIN_LENGTH} from "../validation/auth-rules";


// 'small' | 'large' | undefined (default)
const FIELD_SIZE: UiSize = undefined;
const BUTTON_SIZE: UiSize = undefined;

@Injectable()
export class ChangePasswordController {
    private readonly profile = inject(ProfileService);
    private readonly notify = inject(NotificationService);
    private readonly router = inject(Router);

    private readonly model = signal<ChangePasswordForm>({
        oldPassword: '',
        newPassword: '',
        confirmPassword: '',
    });

    /* The code do not cover case: oldPass != newPass */
    readonly form = form(this.model, (path) => {
        required(path.oldPassword, {message: 'Old password is required'});

        required(path.newPassword, {message: 'New password is required'});
        minLength(path.newPassword, PASSWORD_MIN_LENGTH, {message: `At least ${PASSWORD_MIN_LENGTH} characters`});
        pattern(path.newPassword, HAS_UPPERCASE, {message: 'At least 1 uppercase letter'});
        pattern(path.newPassword, HAS_LOWERCASE, {message: 'At least 1 lowercase letter'});
        pattern(path.newPassword, HAS_NUMBER, {message: 'At least 1 number'});
        pattern(path.newPassword, HAS_SPECIAL, {message: 'At least 1 special character'});

        required(path.confirmPassword, {message: 'Please repeat the new password'});
        validate(path.confirmPassword, ({value, valueOf}) =>
            value() === valueOf(path.newPassword)
                ? null
                : {kind: 'mismatch', message: 'Passwords do not match'},
        );
    });

    readonly fields: UiItem[] = [
        {
            id: 'oldPassword',
            component: TextField,
            inputs: {
                field: this.form.oldPassword,
                id: 'oldPassword',
                label: 'Old password',
                type: 'password',
                icon: 'pi pi-key',
                autocomplete: 'current-password',
                revealable: true,
                size: FIELD_SIZE,
            },
        },
        {
            id: 'newPassword',
            component: TextField,
            inputs: {
                field: this.form.newPassword,
                id: 'newPassword',
                label: 'New password',
                type: 'password',
                icon: 'pi pi-lock',
                autocomplete: 'new-password',
                revealable: true,
                size: FIELD_SIZE,
            },
        },
        {
            id: 'confirmPassword',
            component: TextField,
            inputs: {
                field: this.form.confirmPassword,
                id: 'confirmPassword',
                label: 'Repeat new password',
                type: 'password',
                icon: 'pi pi-lock',
                autocomplete: 'new-password',
                revealable: true,
                size: FIELD_SIZE,
            },
        },
    ];

    /** Disabled until every field is filled and valid; the spinner shows while the request runs */
    readonly saveButton = computed<UiItem>(() => ({
        id: 'save',
        component: SubmitButton,
        inputs: {
            label: 'Save',
            loading: this.form().submitting(),
            disabled: this.form().invalid(),
            size: BUTTON_SIZE,
        },
    }));

    async onSubmit(): Promise<void> {
        if (this.form().submitting()) {
            return;
        }

        await submit(this.form, async () => {
            const {oldPassword, newPassword} = this.model();
            const result = await this.profile.changePassword(oldPassword, newPassword);
            this.report(result);

            if (result.status === 'success') {
                await this.router.navigateByUrl('/account');
            }
        });
    }

    private report(result: ChangePasswordResult): void {
        switch (result.status) {
            case 'success': {
                this.notify.success(result.message);
                break;
            }
            case 'reported': {
                // the error interceptor has already shown the message
                break;
            }
            case 'wrong_password':
            case 'too_many_requests':
            case 'timeout': {
                this.notify.warn(result.message);
                break;
            }
            default: {
                this.notify.error(result.message);
            }
        }
    }

}