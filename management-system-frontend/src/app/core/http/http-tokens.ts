import {HttpContextToken} from "@angular/common/http";

/** Public requests (login, refresh): no Bearer header, no token refresh, no global error toast */
export const PUBLIC_REQUEST = new HttpContextToken<boolean>(() => false);

/** Set on the repeated request after a token refresh, so a request is retried only once */
export const IS_RETRY = new HttpContextToken<boolean>(() => false);

/** The caller explains errors to the user itself: the error interceptor only logs them (401 is still recovered) */
export const LOCAL_ERRORS = new HttpContextToken<boolean>(() => false);
