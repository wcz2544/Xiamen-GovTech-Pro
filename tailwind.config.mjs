/** @type {import('tailwindcss').Config} */
export default {
  content: ['./src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: [
          'Inter',
          '"PingFang SC"',
          '"HarmonyOS Sans SC"',
          '"Microsoft YaHei UI"',
          'system-ui',
          '-apple-system',
          'sans-serif',
        ],
        mono: ['"JetBrains Mono"', 'ui-monospace', 'SFMono-Regular', 'Menlo', 'monospace'],
        serif: ['"Noto Serif SC"', '"Songti SC"', '"SimSun"', 'Georgia', 'serif'],
      },
      colors: {
        gov: {
          canvas: '#F4F2EC',
          surface: '#FFFFFF',
          paper: '#FDFCFA',
          border: '#DFDDD6',
          sidebar: '#101C22',
          brand: '#0E5A53',
          brandDeep: '#09403B',
          brandSoft: '#EEF6F4',
          bronze: '#A67C37',
          bronzeSoft: '#F7F1E3',
          ink: '#1C1917',
          crimson: '#A82424',
          amber: '#A16207',
        },
      },
      boxShadow: {
        card: 'inset 0 1px 0 rgba(255, 255, 255, 0.9), 0 1px 2px rgba(28, 25, 23, 0.045), 0 8px 22px -6px rgba(28, 25, 23, 0.065)',
        'card-hover':
          'inset 0 1px 0 rgba(255, 255, 255, 0.95), 0 4px 12px rgba(28, 25, 23, 0.07), 0 14px 28px -8px rgba(14, 90, 83, 0.14)',
        drawer: '-14px 0 44px rgba(16, 28, 34, 0.22)',
        modal: '0 24px 64px -12px rgba(16, 28, 34, 0.28), 0 0 0 1px rgba(223, 221, 214, 0.85)',
      },
      transitionTimingFunction: {
        enter: 'var(--ease-enter)',
        move: 'var(--ease-move)',
        exit: 'var(--ease-exit)',
      },
      animation: {
        'fade-up': 'fadeUp var(--motion-panel) var(--ease-enter) both',
      },
      keyframes: {
        fadeUp: {
          '0%': { opacity: '0', transform: 'translateY(8px)' },
          '100%': { opacity: '1', transform: 'translateY(0)' },
        },
      },
    },
  },
  plugins: [],
};
