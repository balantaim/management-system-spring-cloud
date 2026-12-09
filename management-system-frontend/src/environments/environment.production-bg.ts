export const environment = {
    production: true,
    language: 'bg',
    apiUrl: 'https://iu10o0kd58.execute-api.eu-north-1.amazonaws.com',
    clientPlatformId: '1000',
    logLevel: 'error',
    messageDuration: 4000,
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
