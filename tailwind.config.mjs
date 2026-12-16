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
          canvas: '#F3F2EE',
          surface: '#FFFFFF',
          border: '#DFDDD6',
          sidebar: '#142127',
          brand: '#0F5C55',
          brandDeep: '#0B4640',
          brandSoft: '#EEF6F4',
          ink: '#1C1917',
          crimson: '#B91C1C',
          amber: '#A16207',
        },
      },
      boxShadow: {
        'card': '0 1px 2px rgba(28, 25, 23, 0.05), 0 6px 18px -4px rgba(28, 25, 23, 0.06)',
        'card-hover': '0 3px 8px rgba(28, 25, 23, 0.08), 0 12px 26px -6px rgba(15, 92, 85, 0.12)',
        'drawer': '-10px 0 36px rgba(20, 33, 39, 0.18)',
      },
      animation: {
        'fade-up': 'fadeUp 0.24s cubic-bezier(0.16, 1, 0.3, 1) forwards',
        'spotlight': 'clauseSpotlight 1.8s ease-out',
      },
      keyframes: {
        fadeUp: {
          '0%': { opacity: '0', transform: 'translateY(6px)' },
          '100%': { opacity: '1', transform: 'translateY(0)' },
        },
        clauseSpotlight: {
          '0%': { backgroundColor: 'rgba(217, 119, 6, 0.26)', boxShadow: '0 0 0 3px rgba(180, 83, 9, 0.25)' },
          '60%': { backgroundColor: 'rgba(254, 243, 199, 0.9)', boxShadow: '0 0 0 2px rgba(180, 83, 9, 0.18)' },
          '100%': { backgroundColor: 'rgba(255, 251, 235, 0.95)', boxShadow: '0 0 0 1px rgba(180, 83, 9, 0.32)' },
        },
      },
    },
  },
  plugins: [],
};
