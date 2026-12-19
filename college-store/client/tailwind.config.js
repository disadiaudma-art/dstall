/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        paper: '#FAF8F5',
        cream: '#F2EDE4',
        sun: '#FFD21F',
        ink: '#2D3A3A',
        coral: '#E07A5F',
        pine: '#2F6F5E',
        ochre: '#C97A2B',
        sage: '#6B8A7A',
        brick: '#B55D47',
        mist: '#D8E2DC'
      },
      fontFamily: {
        display: ['Fraunces', 'Georgia', 'serif'],
        sans: ['"DM Sans"', 'system-ui', 'sans-serif'],
        mono: ['"DM Mono"', 'ui-monospace', 'monospace']
      },
      boxShadow: {
        card: '0 1px 0 rgba(45,58,58,.06), 0 12px 28px -12px rgba(45,58,58,.28)',
        lift: '0 2px 0 rgba(45,58,58,.06), 0 28px 44px -16px rgba(45,58,58,.38)'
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
