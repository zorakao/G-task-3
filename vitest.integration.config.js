import { defineConfig } from 'vitest/config';
import shared from './vitest.config';

export default defineConfig({
  test: {
    ...shared.test,
    include: ['tests/**/*.test.js'],
    exclude: ['tests/frontstore.test.js', 'tests/postman.test.js']
  }
});
