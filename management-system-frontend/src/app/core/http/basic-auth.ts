/**
 * Builds the value of an `Authorization: Basic ...` header.
 * The text is converted to UTF-8 first, because btoa() alone fails on characters outside Latin-1.
 * Basic auth is only encoded, not encrypted, so it must travel over HTTPS.
 */
export function basicAuthHeader(username: string, secret: string): string {
    const bytes = new TextEncoder().encode(`${username}:${secret}`);
    let binary = '';

    for (const byte of bytes) {
        binary += String.fromCharCode(byte);
    }

    return `Basic ${btoa(binary)}`;
}
