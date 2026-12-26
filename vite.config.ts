import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';
import { bugReportPlugin } from './scripts/bugReportPlugin.ts';

export default defineConfig({
  // Relative asset URLs, so dist/ works from any static host or subfolder.
  base: './',
  plugins: [react(), bugReportPlugin()],
  test: {
    projects: [
      {
        extends: true,
        test: {
          name: 'engine',
          environment: 'node',
          include: ['{src,tests}/engine/**/*.test.ts'],
        },
      },
      {
        extends: true,
        test: {
          name: 'ui',
          environment: 'jsdom',
          include: ['{src,tests}/ui/**/*.test.{ts,tsx}'],
        },
      },
    ],
  },
});
