/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        crema: '#FFFDF9',
        'crema-soft': '#FFF7F2',
        noche: {
          bg: '#17131B',
          card: '#221C28',
          soft: '#2B2332',
          border: '#382E42'
        },
        ciruela: {
          DEFAULT: '#5B2E7A',
          light: '#E1C7C6'
        },
        rosa: {
          50: '#FDF2F8',
          100: '#FCE7F3',
          200: '#FBCFE8',
          300: '#F9A8D4',
          400: '#F472B6',
          500: '#EC4899',
          600: '#DB2777'
        },
        durazno: {
          50: '#FFFBEB',
          100: '#FEF3C7',
          200: '#FDE68A',
          400: '#FBBF24',
          500: '#F59E0B',
          600: '#D97706'
        },
        tinta: '#1F2937'
      },
      fontFamily: {
        sans: ['"Plus Jakarta Sans"', 'system-ui', '-apple-system', 'BlinkMacSystemFont', '"Segoe UI"', 'sans-serif'],
        display: ['"Fraunces"', 'Georgia', 'serif']
      },
      boxShadow: {
        soft: '0 4px 20px -4px rgba(244, 114, 182, 0.12), 0 2px 6px -2px rgba(31, 41, 55, 0.04)',
        card: '0 2px 10px -2px rgba(31, 41, 55, 0.05)'
      }
    }
  },
  plugins: []
};
