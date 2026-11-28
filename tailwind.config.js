/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        ink: { DEFAULT: '#111215', 900: '#111215', 800: '#1A1B1F', 700: '#232429', 600: '#2E3036', 500: '#3E4048' },
        accent: { DEFAULT: '#2F7CF6', 300: '#7FB0FA', 400: '#4C8EF8', 500: '#2F7CF6', 600: '#1F66DB', 700: '#1A52AE' },
        brand: { gold: '#F4B41A', red: '#C8102E', blue: '#1F4EA8' },
        barber: { red: '#C8102E', blue: '#1F4EA8' },
        bone: '#F2F3F5'
      },
      fontFamily: {
        sans: ['-apple-system', 'BlinkMacSystemFont', '"SF Pro Text"', 'Inter', '"Segoe UI"', 'Roboto', 'system-ui', 'sans-serif'],
        display: ['-apple-system', 'BlinkMacSystemFont', '"SF Pro Display"', 'Inter', '"Segoe UI"', 'Roboto', 'system-ui', 'sans-serif'],
        script: ['"Kaushan Script"', 'cursive']
      },
      boxShadow: {
        accent: '0 8px 24px -8px rgba(47,124,246,0.55)'
      }
    }
  },
  plugins: []
}
