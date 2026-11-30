import { defineConfig } from 'astro/config';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  site: 'https://northgate-dental-implants.vercel.app',
  vite: { plugins: [tailwindcss()] },
  build: { inlineStylesheets: 'always' },
});
