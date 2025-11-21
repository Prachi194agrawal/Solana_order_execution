module.exports = {
  preset: 'ts-jest',
  testEnvironment: 'node',
  roots: ['<rootDir>/tests'],
  testMatch: ['**/*.test.ts'],
  collectCoverageFrom: [
    'src/**/*.ts',
    '!src/**/*.types.ts',
    '!src/app.ts'
  ],
  coverageDirectory: 'coverage',
  testTimeout: 10000,
  clearMocks: true,
  verbose: false,
  moduleNameMapper: {
    '^uuid$': require.resolve('uuid')
  }
};
