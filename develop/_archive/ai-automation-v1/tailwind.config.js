/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        ink: '#05070b',
        panel: '#0b1019',
        line: 'rgba(255,255,255,0.08)',
        lime: '#c8ff3d',
        violet: '#8b7bff',
      },
      fontFamily: {
        sans: ['Manrope', 'system-ui', '-apple-system', 'Segoe UI', 'Roboto', 'Arial', 'sans-serif'],
        display: ['Unbounded', 'Manrope', 'system-ui', 'sans-serif'],
      },
      maxWidth: {
        wrap: '1180px',
      },
    },
  },
  plugins: [],
};
