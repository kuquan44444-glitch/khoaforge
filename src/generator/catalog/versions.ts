// Every version a generated project can contain lives here. docs/generator.md explains how to
// update it. Bump CATALOG.version on any change, because it is part of the generated README.
export const SITE = 'https://khoskill.pages.dev/'
export const CATALOG = {
  version: '2026.12.3',
  checkedAt: '2026-12-28',
  // The strictest range among the packages below (jsdom, react-router, vitest).
  node: '^22.22.2 || ^24.15.0 || >=26.0.0',
  nodeImage: 'node:24-slim',
}

// Exact versions: a generated project has no lockfile, so ranges would drift from what was tested.
export const NPM = {
  '@angular/build': '22.3.2',
  '@angular/cli': '22.3.2',
  '@angular/common': '22.3.4',
  '@angular/compiler': '22.3.4',
  '@angular/compiler-cli': '22.3.4',
  '@angular/core': '22.3.4',
  '@angular/platform-browser': '22.3.4',
  '@angular/router': '22.3.4',
  '@astrojs/check': '0.9.12',
  '@nuxt/eslint': '1.17.0',
  '@pinia/nuxt': '1.0.4',
  '@sveltejs/adapter-static': '4.0.2',
  '@sveltejs/kit': '3.7.0',
  'angular-eslint': '22.9.0',
  astro: '7.5.3',
  'eslint-plugin-astro': '3.2.3',
  nuxt: '4.7.1',
  'prettier-plugin-astro': '1.1.2',
  rxjs: '7.8.2',
  tslib: '2.9.1',
  '@eslint/js': '10.0.1',
  '@hookform/resolvers': '7.0.29',
  '@playwright/test': '1.66.1',
  '@reduxjs/toolkit': '2.17.0',
  '@sveltejs/vite-plugin-svelte': '7.4.0',
  '@tailwindcss/postcss': '4.3.5',
  '@tailwindcss/vite': '4.3.5',
  '@tanstack/react-query': '5.108.9',
  '@tanstack/svelte-query': '6.4.12',
  '@tanstack/vue-query': '5.108.9',
  '@testing-library/dom': '10.4.2',
  '@testing-library/jest-dom': '8.0.0',
  '@testing-library/react': '16.3.3',
  '@testing-library/svelte': '5.4.2',
  '@tsconfig/svelte': '5.0.9',
  '@types/node': '24.19.5',
  '@types/react': '19.3.4',
  '@types/react-dom': '19.3.0',
  '@vitejs/plugin-react': '6.4.0',
  '@vitejs/plugin-vue': '6.1.2',
  '@vue/test-utils': '2.6.0',
  '@vue/tsconfig': '0.9.1',
  axios: '1.23.0',
  eslint: '10.17.0',
  'eslint-config-next': '16.5.3',
  'eslint-plugin-react-hooks': '7.1.1',
  'eslint-plugin-react-refresh': '0.5.8',
  'eslint-plugin-svelte': '3.24.1',
  'eslint-plugin-vue': '10.14.0',
  globals: '17.15.1',
  jsdom: '31.3.0',
  motion: '15.0.3',
  'motion-v': '2.15.0',
  next: '16.5.3',
  pinia: '4.1.1',
  prettier: '3.10.3',
  'prettier-plugin-svelte': '4.2.0',
  'radix-ui': '1.9.1',
  react: '19.3.1',
  'react-dom': '19.3.1',
  'react-hook-form': '7.94.0',
  'react-redux': '9.3.3',
  'react-router': '8.5.5',
  svelte: '5.63.0',
  'svelte-check': '4.8.2',
  tailwindcss: '4.3.5',
  // typescript-eslint and eslint-config-next accept TypeScript below 6.1.
  typescript: '6.0.3',
  'typescript-eslint': '8.77.0',
  vite: '8.4.6',
  vitest: '5.1.2',
  vue: '3.5.48',
  'vue-eslint-parser': '10.5.1',
  'vue-router': '5.7.7',
  'vue-tsc': '3.4.4',
  zod: '4.6.7',
  zustand: '5.1.1',
}

// The frameworks that do not use npm.
export const DOTNET = { sdk: '11.0', packages: '11.0.1' }
export const VAADIN = { version: '25.4.1', springBoot: '4.2.1', java: '21' }
export const FLUTTER = { version: '3.50.4', dart: '^3.13.0', web: '1.1.2', material: '1.14.0', svg: '2.6.0', lints: '6.0.0' }

export const PACKAGE_MANAGERS = { npm: '11.21.3', pnpm: '12.31.0', yarn: '1.22.22' }

export const ACTIONS = {
  checkout: 'actions/checkout@v7',
  node: 'actions/setup-node@v7',
  pnpm: 'pnpm/action-setup@v6',
  dotnet: 'actions/setup-dotnet@v5',
  java: 'actions/setup-java@v5',
  flutter: 'subosito/flutter-action@v2',
  configurePages: 'actions/configure-pages@v6',
  uploadPages: 'actions/upload-pages-artifact@v5',
  deployPages: 'actions/deploy-pages@v5',
}
export const NGINX_IMAGE = 'nginx:stable-alpine'
