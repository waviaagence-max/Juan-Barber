/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        ink: { DEFAULT: '#0A0A0B', 900: '#0A0A0B', 800: '#121214', 700: '#1A1A1D', 600: '#26262B', 500: '#3A3A41' },
        gold: { DEFAULT: '#F4B41A', 300: "#FFD467", 400: '#EBC155', 500: '#E3B23C', 600: '#C4942A', 700: '#9A7220' },
        barber: { red: '#C8102E', blue: '#1F4EA8' },
        bone: '#F5F1E8'
      },
      fontFamily: {
        display: ['"Bebas Neue"', 'Impact', 'sans-serif'],
        script: ['"Kaushan Script"', 'cursive'],
        serif: ['"Playfair Display"', 'Georgia', 'serif'],
        sans: ['Manrope', 'system-ui', '-apple-system', 'sans-serif']
      },
      boxShadow: {
        gold: '0 10px 40px -10px rgba(227,178,60,0.45)'
      }
    }
  },
  plugins: []
}
