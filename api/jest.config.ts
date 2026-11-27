import type { Config } from 'jest';

const config: Config = {
  moduleFileExtensions: ['js', 'json', 'ts'],
  rootDir: '.',
  roots: ['<rootDir>/src'],
  testRegex: '.*\\.spec\\.ts$',
  moduleNameMapper: { '^(\\.{1,2}/.*)\\.js$': '$1' },
  transform: {
    '^.+\\.ts$': ['ts-jest', { tsconfig: '<rootDir>/tsconfig.json' }],
  },
  collectCoverageFrom: [
    'src/**/*.ts',
    '!src/**/*.spec.ts',
    '!src/generated/**',
    '!src/main.ts',
    '!src/seed.ts',
    '!src/**/*.module.ts',
    '!src/**/*.port.ts',
    '!src/**/application/ports/**',
    '!src/**/index.ts',
  ],
  coverageDirectory: './coverage',
  coverageThreshold: {
    global: {},
    './src/**/domain/**/*.ts': { lines: 90 },
    // CA14: 90% de linhas por arquivo tambem em application/ (ativo desde os primeiros use cases).
    './src/**/application/**/*.ts': { lines: 90 },
  },
  testEnvironment: 'node',
};

export default config;
