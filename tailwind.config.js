/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        ink: { DEFAULT: '#000000', 900: '#000000', 800: '#1C1C1E', 700: '#2C2C2E', 600: '#3A3A3C', 500: '#48484A' },
        accent: { DEFAULT: '#FF6A00', 300: '#FFB37A', 400: '#FF8A2A', 500: '#FF6A00', 600: '#E85D00', 700: '#B84700' },
        gold: { DEFAULT: '#E3B045', 300: '#F6DC9A', 400: '#EBC165', 500: '#E3B045', 600: '#C9962C', 700: '#9E7520' },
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
        accent: '0 8px 24px -8px rgba(255,106,0,0.5)'
      }
    }
  },
  plugins: []
}
