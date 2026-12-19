/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        paper: '#FFFBF2',
        cream: '#FFF1C9',
        ink: '#3A1416',
        coral: '#E4202A',
        sun: '#FFD21F',
        pine: '#2E7D4F',
        ochre: '#A56F00',
        sage: '#8A6F6A',
        brick: '#B50F18',
        mist: '#FFE7A0'
      },
      fontFamily: {
        display: ['Fraunces', 'Georgia', 'serif'],
        sans: ['"DM Sans"', 'system-ui', 'sans-serif'],
        mono: ['"DM Mono"', 'ui-monospace', 'monospace']
      },
      boxShadow: {
        card: '0 1px 0 rgba(58, 20, 22,.06), 0 12px 28px -12px rgba(58, 20, 22,.28)',
        lift: '0 2px 0 rgba(58, 20, 22,.06), 0 28px 44px -16px rgba(58, 20, 22,.38)'
      },
      keyframes: {
        shimmer: { '100%': { transform: 'translateX(100%)' } },
        flicker: { '0%,100%': { opacity: 1 }, '45%': { opacity: 0.35 }, '55%': { opacity: 0.9 } }
      },
      animation: { shimmer: 'shimmer 1.4s infinite', flicker: 'flicker 2.4s infinite' }
    }
  },
  plugins: []
};
