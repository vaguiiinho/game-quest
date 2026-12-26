// @ts-check
import eslint from '@eslint/js';
import { defineConfig } from 'eslint/config';
import globals from 'globals';
import tseslint from 'typescript-eslint';

export default defineConfig(
  { ignores: ['dist/**', 'coverage/**', 'src/generated/**', 'eslint.config.mjs'] },
  eslint.configs.recommended,
  ...tseslint.configs.recommendedTypeChecked,
  {
    languageOptions: {
      globals: { ...globals.node, ...globals.jest },
      parserOptions: {
        projectService: true,
        tsconfigRootDir: import.meta.dirname,
      },
    },
    rules: {
      '@typescript-eslint/no-floating-promises': 'error',
      '@typescript-eslint/no-deprecated': 'error',
      '@typescript-eslint/no-explicit-any': 'error',
      '@typescript-eslint/no-unused-vars': ['error', { argsIgnorePattern: '^_' }],
    },
  },
  {
    // Fronteira arquitetural: domain/ e application/ nao importam frameworks nem infraestrutura.
    files: ['src/**/domain/**/*.ts', 'src/**/application/**/*.ts'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              group: [
                '@nestjs/*',
                '@prisma/*',
                '**/generated/**',
                'express',
                'socket.io',
                'bullmq',
                '@aws-sdk/*',
                '**/infrastructure/**',
                '**/presentation/**',
              ],
              message: 'domain/ e application/ devem ser livres de frameworks e de infraestrutura (ver CLAUDE.md).',
            },
          ],
        },
      ],
    },
  },
  {
    files: ['src/**/*.spec.ts', 'test/**/*.ts'],
    rules: {
      '@typescript-eslint/unbound-method': 'off',
      // asymmetric matchers (expect.objectContaining) retornam any
      '@typescript-eslint/no-unsafe-argument': 'off',
    },
  },
  {
    // specs de use cases usam repositorios em memoria da infraestrutura
    files: ['src/**/*.spec.ts'],
    rules: { 'no-restricted-imports': 'off' },
  },
  {
    // supertest tipa `res.body` como any
    files: ['test/**/*.ts'],
    rules: {
      '@typescript-eslint/no-unsafe-member-access': 'off',
      '@typescript-eslint/no-unsafe-assignment': 'off',
      '@typescript-eslint/no-unsafe-call': 'off',
      '@typescript-eslint/no-unsafe-argument': 'off',
    },
  },
);
