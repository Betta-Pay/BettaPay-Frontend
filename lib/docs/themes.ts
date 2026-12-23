/**
 * Shiki themes shared by every code surface (`/docs`, server-rendered, and
 * `/developers`, highlighted on the client) so both render the same colors.
 *
 * With `defaultColor: false` Shiki emits both palettes as CSS variables; the
 * `.docs-code` rules in `app/globals.css` pick one from the `.dark` class.
 */
export const CODE_THEMES = {
  light: 'github-light',
  dark: 'github-dark-default',
} as const;
