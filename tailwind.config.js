/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        navy: '#1e3a5f',
        cream: '#fafaf7',
        catA: '#16a34a',
        catB: '#65a30d',
        catC: '#ca8a04',
        catD: '#ea580c',
        catE: '#dc2626',
      },
    },
  },
  plugins: [],
}
