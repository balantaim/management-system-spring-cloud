export const environment = {
    production: false,
    language: 'en',
    apiUrl: 'http://localhost:5000',
    clientPlatformId: '1000',
    logLevel: 'debug',
    messageDuration: 3000,
    // 'small' | 'large' | undefined (the default size)
    fieldSize: undefined,
    // 'small' | 'large' | undefined (the default size)
    buttonSize: undefined,
    basePageSize: 24,
    maxPageSize: 60,
    maxImageSizeMb: 10,
    // Between 0.1 and 1
    cropSelectionCoverage: 1,
    // the starting value of the quality slider (1 to 100)
    defaultImageQuality: 100,
};
