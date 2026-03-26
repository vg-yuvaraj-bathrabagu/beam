module.exports = {
  displayName: 'integration',
  testEnvironment: 'node',
  roots: ['<rootDir>/test/integration'],
  testRegex: '.*\\.spec\\.ts$',
  transform: {
    '^.+\\.ts$': 'ts-jest',
  },
  moduleNameMapper: {
    '^src/(.*)$': '<rootDir>/src/$1',
  },
  globalSetup: '<rootDir>/test/integration/jest.globalSetup.ts',
  globalTeardown: '<rootDir>/test/integration/jest.globalTeardown.ts',
  testTimeout: 30000,
};
