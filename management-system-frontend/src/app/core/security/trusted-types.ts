import DOMPurify from 'dompurify';
import {environment} from "../../../environments/environment";

/** The part of the Trusted Types API that is used here */
interface PolicyFactory {
    createPolicy(name: string, rules: { createHTML?: (input: string) => string }): unknown;
}

function sanitize(input: string): string {
    const clean = DOMPurify.sanitize(input, {
        // the policy must return a plain string, not a TrustedHTML object
        RETURN_TRUSTED_TYPE: false,
        // keeps a <style> element at the very start of a template; Cropper.js shadow DOM templates start with one
        FORCE_BODY: true,
        CUSTOM_ELEMENT_HANDLING: {
            // only Cropper.js's own elements: <cropper-canvas>, <cropper-image>, <cropper-selection> ...
            tagNameCheck: /^cropper-[a-z]+$/,
            // any plain attribute name on those elements, but never event handlers such as onclick
            attributeNameCheck: /^(?!on)[a-z][a-z0-9-]*$/i,
            allowCustomizedBuiltInElements: false,
        },
    });

    // development only: shows what the sanitizer took out, so a library that loses a feature can be fixed
    if (!environment.production && DOMPurify.removed.length > 0) {
        console.warn('[trusted-types] The sanitizer removed parts of an HTML string:',
            DOMPurify.removed, 'Start of the string:', input.slice(0, 200));
    }
    return clean;
}

export function installTrustedTypesPolicy(): void {
    const factory = (globalThis as unknown as { trustedTypes?: PolicyFactory }).trustedTypes;

    if (factory === undefined) {
        // this browser has no Trusted Types, so there is nothing to enforce
        return;
    }

    // DOMPurify creates its own "dompurify" policy the first time it runs.
    // Doing that now, before the default policy exists, avoids DOMPurify triggering the default policy while parsing.
    DOMPurify.sanitize('');

    try {
        factory.createPolicy('default', { createHTML: (input) => sanitize(input) });
    } catch (error) {
        console.error('[trusted-types] The default policy could not be created. Is "default" in the CSP trusted-types list?', error);
    }
}

// runs as soon as the file is imported, which must happen before any library renders
installTrustedTypesPolicy();
