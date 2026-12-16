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
          canvas: '#F4F6FA',
          surface: '#FFFFFF',
          border: '#E2E8F0',
          brand: '#1D4ED8',
          brandDeep: '#1E3A8A',
          brandSoft: '#EFF6FF',
          teal: '#0F766E',
          tealSoft: '#F0FDFA',
          crimson: '#B91C1C',
        },
      },
      boxShadow: {
        'card': '0 1px 2px rgba(15, 23, 42, 0.04), 0 6px 20px -4px rgba(15, 23, 42, 0.05)',
        'card-hover': '0 2px 6px rgba(15, 23, 42, 0.06), 0 12px 28px -6px rgba(29, 78, 216, 0.10)',
        'drawer': '-8px 0 32px rgba(15, 23, 42, 0.10)',
      },
      animation: {
        'fade-up': 'fadeUp 0.28s cubic-bezier(0.16, 1, 0.3, 1) forwards',
        'spotlight': 'clauseSpotlight 1.8s ease-out',
      },
      keyframes: {
        fadeUp: {
          '0%': { opacity: '0', transform: 'translateY(8px)' },
          '100%': { opacity: '1', transform: 'translateY(0)' },
        },
        clauseSpotlight: {
          '0%': { backgroundColor: 'rgba(251, 191, 36, 0.36)', boxShadow: '0 0 0 3px rgba(245, 158, 11, 0.28)' },
          '60%': { backgroundColor: 'rgba(254, 243, 199, 0.85)', boxShadow: '0 0 0 2px rgba(245, 158, 11, 0.18)' },
          '100%': { backgroundColor: 'rgba(255, 251, 235, 0.9)', boxShadow: '0 0 0 1px rgba(245, 158, 11, 0.3)' },
        },
      },
    },
  },
  plugins: [],
};
