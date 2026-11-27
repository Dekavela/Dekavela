// astro.config.mjs
import { defineConfig } from 'astro/config';

// GitHub Pages "project site" settings.
// site = the origin; base = the repo subpath.
// If you later add a custom domain, change site to it and set base to '/'.
export default defineConfig({
  site: 'https://dekavela.github.io',
  base: '/Dekavela',
  trailingSlash: 'always',   // /events/ not /events — consistent with GitHub Pages
  build: { format: 'directory' },
});