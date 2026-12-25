/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['Inter', 'ui-sans-serif', 'system-ui', '-apple-system', 'Segoe UI', 'Roboto', 'sans-serif']
      },
      colors: {
        forest: {
          50: '#ECFDF3',
          100: '#D1FAE5',
          200: '#A7F3D0',
          300: '#6EE7B7',
          400: '#34D399',
          500: '#10B981',
          600: '#059669',
          700: '#166534',
          800: '#14532D',
          900: '#0F3D21',
          950: '#0A2916'
        },
        surface: {
          DEFAULT: '#F4F6F5',
          card: '#FFFFFF',
          muted: '#F8FAFC',
          border: '#E2E8F0'
        },
        navy: {
          DEFAULT: '#0F172A',
          muted: '#475569',
          subtle: '#64748B'
        }
      },
      boxShadow: {
        card: '0 1px 2px 0 rgba(15, 23, 42, 0.04), 0 1px 3px 0 rgba(15, 23, 42, 0.06)',
        dropdown: '0 10px 25px -5px rgba(15, 23, 42, 0.12), 0 4px 10px -4px rgba(15, 23, 42, 0.06)'
      }
    }
  },
  plugins: []
};
