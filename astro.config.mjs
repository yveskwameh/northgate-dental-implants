import { defineConfig } from 'astro/config';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  site: 'https://northgate-dental-sample.vercel.app',
  vite: { plugins: [tailwindcss()] },
  build: { inlineStylesheets: 'always' },
});
