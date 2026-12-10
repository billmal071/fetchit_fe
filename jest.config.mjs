import nextJest from 'next/jest.js';

const createJestConfig = nextJest({
  dir: './',
});

/** @type {import('jest').Config} */
const config = {
  coverageProvider: 'v8',
  testEnvironment: 'jsdom',
  setupFilesAfterEnv: ['<rootDir>/jest.setup.ts'],
  moduleNameMapper: {
    '^@/(.*)$': '<rootDir>/src/$1',
  },
  testPathIgnorePatterns: ['<rootDir>/node_modules/', '<rootDir>/.next/', '<rootDir>/e2e/', '<rootDir>/.claude/'],
  // Keep the built standalone bundle out of the haste map (avoids a
  // package.json naming collision when tests run after a local build).
  modulePathIgnorePatterns: ['<rootDir>/.next/', '<rootDir>/.claude/'],
  collectCoverageFrom: [
    'src/**/*.{js,jsx,ts,tsx}',
    '!src/**/*.d.ts',
    '!src/**/*.stories.{js,jsx,ts,tsx}',
    '!src/app/layout.tsx',
  ],
  // Ratchet: set just under measured coverage (stmts/lines 26.9, funcs 50.6,
  // branches 72.4) so CI fails on regressions. Raise as tests are added; the
  // original 70% target was never enforced.
  coverageThreshold: {
    global: {
      branches: 70,
      functions: 48,
      lines: 25,
      statements: 25,
    },
  },
};

export default createJestConfig(config);
