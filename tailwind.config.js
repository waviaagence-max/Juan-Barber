/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        ink: { DEFAULT: '#111215', 900: '#111215', 800: '#1A1B1F', 700: '#232429', 600: '#2E3036', 500: '#3E4048' },
        accent: { DEFAULT: '#E3B045', 300: '#F3D68E', 400: '#EBC165', 500: '#E3B045', 600: '#C9962C', 700: '#9E7520' },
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
        accent: '0 8px 24px -8px rgba(227,176,69,0.5)'
      }
    }
  },
  plugins: []
}
