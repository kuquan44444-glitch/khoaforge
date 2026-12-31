// Counts shown in shared chrome. Keep these as plain constants so the footer
// never pulls the whole catalog into every route just to print five numbers.
// tests/data.test.ts checks them against src/data.
export const LIBRARY_COUNTS = {
  templates: 82,
  components: 630,
  themes: 30,
  icons: 500,
  badges: 500,
} as const
