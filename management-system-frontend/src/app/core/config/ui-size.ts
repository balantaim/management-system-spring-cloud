import {environment} from "../../../environments/environment";
import {UiSize} from "../models/ui-config";


/** Anything other than 'small' or 'large' (including a typo) means the default size */
function toUiSize(value: string | undefined): UiSize {
    return value === 'small' || value === 'large' ? value : undefined;
}

export const FIELD_SIZE: UiSize = toUiSize(environment.fieldSize);
export const BUTTON_SIZE: UiSize = toUiSize(environment.buttonSize);
