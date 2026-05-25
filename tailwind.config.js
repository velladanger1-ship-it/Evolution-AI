/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        page: '#0d0d0f',
        surface: '#111115',
        card: '#18181c',
        accent: '#7c6aff',
        'accent-hover': '#a78bfa',
        'accent-tint': 'rgba(124,106,255,0.12)',
        text: '#e2e2e8',
        'text-muted': 'rgba(255,255,255,0.55)',
        'text-placeholder': 'rgba(255,255,255,0.25)',
        border: 'rgba(255,255,255,0.08)'
      },
      fontFamily: {
        sans: ['Inter', 'sans-serif']
      },
      borderRadius: {
        DEFAULT: '8px',
        card: '12px'
      }
    }
  },
  plugins: []
}
