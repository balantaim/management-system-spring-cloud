import {computed, inject, Service, signal} from '@angular/core';
import {UiItem, UiSize} from "../models/ui-config";
import {form, maxLength, minLength, pattern, required, submit} from "@angular/forms/signals";
import {TextField} from "../../shared/text-field/text-field";
import {SubmitButton} from "../../shared/submit-button/submit-button";
import {ProfileResult} from "../models/profile";
import {AuthService} from "../services/auth.service";
import {ProfileService} from "../services/profile.service";
import {NotificationService} from "../services/notification.service";
import {FULL_NAME_MAX_LENGTH, FULL_NAME_MIN_LENGTH, FULL_NAME_PATTERN} from "../validation/auth-rules";

// 'small' | 'large' | undefined (default)
const FIELD_SIZE: UiSize = undefined;
// 'small' | 'large' | undefined (default)
const BUTTON_SIZE: UiSize = undefined;

@Service()
export class AccountController {

    private readonly auth = inject(AuthService);
    private readonly profile = inject(ProfileService);
    private readonly notify = inject(NotificationService);

    readonly user = this.auth.user;
    readonly editing = signal(false);

    private readonly model = signal({ fullName: '' });

    readonly form = form(this.model, (path) => {
        required(path.fullName, { message: 'Full name is required' });
        minLength(path.fullName, FULL_NAME_MIN_LENGTH, { message: `At least ${FULL_NAME_MIN_LENGTH} characters` });
        maxLength(path.fullName, FULL_NAME_MAX_LENGTH, { message: `At most ${FULL_NAME_MAX_LENGTH} characters` });
        pattern(path.fullName, FULL_NAME_PATTERN, {
            message: 'Only letters, spaces, hyphens and apostrophes are allowed',
        });
    });

    readonly fields: UiItem[] = [
        {
            id: 'fullName',
            component: TextField,
            inputs: {
                field: this.form.fullName,
                id: 'fullName',
                label: 'Full name',
                icon: 'pi pi-user',
                autocomplete: 'name',
                size: FIELD_SIZE,
            },
        },
    ];

    /** Saving makes no sense when nothing changed */
    private readonly hasChanges = computed(
        () => this.model().fullName.trim() !== (this.auth.user()?.fullName ?? ''),
    );

    /** Disabled until the name is valid and different; the spinner shows while the request runs */
    readonly saveButton = computed<UiItem>(() => ({
        id: 'save',
        component: SubmitButton,
        inputs: {
            label: 'Save',
            loading: this.form().submitting(),
            disabled: this.form().invalid() || !this.hasChanges(),
            fluid: false,
            size: BUTTON_SIZE,
        },
    }));

    startEdit(): void {
        this.model.set({ fullName: this.auth.user()?.fullName ?? '' });
        this.editing.set(true);
    }

    cancelEdit(): void {
        this.editing.set(false);
    }

    async onSubmit(): Promise<void> {
        if (this.form().submitting() || !this.hasChanges()) {
            return;
        }

        await submit(this.form, async () => {
            const result = await this.profile.updateFullName(this.model().fullName);
            this.report(result);

            if (result.status === 'success') {
                this.editing.set(false);
            }
        });
    }

    private report(result: ProfileResult): void {
        switch (result.status) {
            case 'success': {
                this.notify.success(result.message);
                break;
            }
            case 'reported': {
                // the error interceptor has already shown the message
                break;
            }
            case 'failed': {
                this.notify.error(result.message);
                break;
            }
            default: {
                this.notify.warn(result.message);
            }
        }
    }

}
