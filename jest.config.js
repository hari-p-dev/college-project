module.exports = {
    preset: 'ts-jest',
    testEnvironment: 'node',
    testMatch: ['**/src/modules/**/*.test.ts'],
    globalSetup: './src/tests/globalSetup.ts',
    globalTeardown: './src/tests/globalTeardown.ts',
    setupFiles: ['./src/tests/setupEnv.ts'],
    moduleNameMapper: {
        '^uuid$': '<rootDir>/src/tests/__mocks__/uuid.ts',
    },
};
