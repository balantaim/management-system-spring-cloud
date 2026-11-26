# Management System - Web Frontend

## Description

The Management System Web Frontend is responsible for providing a user-friendly interface to interact with the API Gateway. It allows users to perform various operations such as authentication, data retrieval, and management.

## Software and Requirements

**Requirements:** Node.js v24.16.0 or higher, any browser

**Tools/libraries:** Angular, TypeScript, Vitest, Tailwind, lightGallery, Optimus UI

## Set up the project

- Build:

    ```bash
    ng build
    ```

- Start the server:

    ```bash
    ng serve
    ```

- Test via preferred browser: http://localhost:4200

> [!NOTE]
> The application uses prefix for languages like `/en`, `/bg` etc. Consider using subdomain instead of prefix for production website.

### Improvements for production

Add CSP browser policy as meta tag inside `index.html` and replace `https://api-backend.com` with real URL

```html
     <meta http-equiv="Content-Security-Policy"
              content="style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self'; connect-src 'self' https://api-backend.com; object-src 'none'; base-uri 'self'; form-action 'self'; trusted-types angular angular#bundler; require-trusted-types-for 'script'">

```



### Useful information

- Angular docs: [Angular](https://angular.dev/overview)
- Tailwind css docs: [Tailwind](https://tailwindcss.com/docs/installation/framework-guides/angular)
- Optimus UI docs: [Optimus UI](https://optimus.openng.org/)
- lightGallery docs: [lightGallery](https://www.lightgalleryjs.com/)
- Vitest docs: [Vitest](https://vitest.dev/guide/)
