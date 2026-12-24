/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: ['./src/renderer/index.html', './src/renderer/src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'Segoe UI', 'sans-serif'],
        display: ['"Bricolage Grotesque"', 'Inter', 'system-ui', 'sans-serif'],
        mono: ['"JetBrains Mono"', 'ui-monospace', 'SFMono-Regular', 'Consolas', 'monospace']
      },
      colors: {
        // Semantik Cloud IDE yüzey ve metin tokenları (DESIGN.md ile birebir eşleşir)
        canvas: 'var(--bg-canvas)',
        chrome: 'var(--bg-chrome)',
        surface: 'var(--bg-surface)',
        elevated: 'var(--bg-elevated)',
        inset: 'var(--bg-inset)',
        hover: 'var(--bg-hover)',
        hairline: 'var(--border-hairline)',
        strong: 'var(--border-strong)',
        ink: {
          DEFAULT: 'var(--text-primary)',
          secondary: 'var(--text-secondary)',
          muted: 'var(--text-muted)'
        },
        // Geriye dönük uyumluluk takma adları
        panel: {
          DEFAULT: 'var(--bg-canvas)',
          light: 'var(--bg-surface)',
          border: 'var(--border-hairline)'
        },
        accent: {
          DEFAULT: 'var(--accent)',
          hover: 'var(--accent-hover)',
          text: 'var(--accent-text)',
          soft: 'var(--accent-soft)',
          border: 'var(--accent-border)'
        },
        status: {
          ok: 'var(--status-success)',
          'ok-soft': 'var(--status-success-soft)',
          warn: 'var(--status-warn)',
          'warn-soft': 'var(--status-warn-soft)',
          'warn-border': 'var(--status-warn-border)',
          err: 'var(--status-error)',
          'err-soft': 'var(--status-error-soft)',
          'err-border': 'var(--status-error-border)'
        },
        codeblock: 'var(--code-block-bg)'
      },
      borderRadius: {
        control: '6px',
        panel: '8px',
        modal: '12px'
      },
      boxShadow: {
        popover: 'var(--shadow-popover)',
        modal: 'var(--shadow-modal)',
        keycap: 'var(--shadow-keycap)'
      }
    }
  },
  plugins: []
}
