// Colours point at CSS variables in src/styles/theme.css, so one class works in both themes.
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        primary: 'var(--color-brand)',
        'on-primary': 'var(--color-on)',
        accent: 'var(--color-accent)',
        canvas: 'var(--color-canvas)',
        surface: 'var(--color-surface)',
        ink: 'var(--color-ink)',
        muted: 'var(--color-muted)',
        line: 'var(--color-line)',
        success: 'var(--color-ok)',
        warning: 'var(--color-warn)',
        danger: 'var(--color-bad)',
      },
    },
  },
};
