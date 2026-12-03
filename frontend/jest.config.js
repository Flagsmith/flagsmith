/** @type {import('jest').Config} */
module.exports = {
  clearMocks: true,
  collectCoverageFrom: [
    'common/**/*.{ts,tsx}',
    'web/**/*.{ts,tsx}',
    '!**/*.d.ts',
    '!**/node_modules/**',
  ],
  coverageDirectory: 'coverage',
  moduleFileExtensions: ['ts', 'tsx', 'js', 'jsx', 'json'],
  moduleNameMapper: {
    '\\.(css|scss)$': '<rootDir>/jest/styleStub.js',
    '^common/(.*)$': '<rootDir>/common/$1',
    '^components/(.*)$': '<rootDir>/web/components/$1',
    '^project/(.*)$': '<rootDir>/web/project/$1',
    // webpack resolves this one too; without it jest cannot follow the app.
    '^web/(.*)$': '<rootDir>/web/$1',
  },
  preset: 'ts-jest',
  roots: ['<rootDir>'],
  testEnvironment: 'node',
  testMatch: ['**/__tests__/**/*.test.ts', '**/*.test.ts'],
  transform: {
    // node_modules stays untransformed, hence the ignore pattern below.
    '^.+\\.(js|jsx|ts|tsx)$': [
      'ts-jest',
      {
        tsconfig: 'tsconfig.jest.json',
      },
    ],
  },
  transformIgnorePatterns: ['/node_modules/'],
  verbose: true,
}
