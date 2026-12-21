import type { Config } from 'tailwindcss';

const config: Config = {
  content: ['./app/**/*.{ts,tsx}', './components/**/*.{ts,tsx}', './lib/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        background: '#09090f',
        surface: '#11111b',
        elevated: '#181827',
        border: '#29283a',
        muted: '#9291a6',
        accent: '#7c3aed',
        'accent-light': '#a78bfa'
      },
      boxShadow: {
        glow: '0 0 70px rgba(124, 58, 237, 0.18)',
        panel: '0 18px 55px rgba(0, 0, 0, 0.24)'
      },
      backgroundImage: {
        'hero-grid': 'linear-gradient(rgba(167,139,250,.05) 1px, transparent 1px), linear-gradient(90deg, rgba(167,139,250,.05) 1px, transparent 1px)'
      },
      keyframes: {
        float: { '0%, 100%': { transform: 'translateY(0)' }, '50%': { transform: 'translateY(-8px)' } },
        shimmer: { '100%': { backgroundPosition: '200% center' } }
      },
      animation: { float: 'float 7s ease-in-out infinite', shimmer: 'shimmer 4s linear infinite' }
    }
  },
  plugins: []
};

export default config;
