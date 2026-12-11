/** LTDD — Tailwind CSS preset v1.1. Thème sombre par défaut ; thème clair via [data-theme="light"] et les variables de tokens.css. */
module.exports = {
  theme: {
    screens: { sm: '480px', md: '768px', lg: '1024px', xl: '1280px', '2xl': '1536px' },
    extend: {
      colors: {
        ltdd: {
          noir: '#0B0B0C', graphite: '#141416', ardoise: '#1E1E22', bordure: '#2E2E33',
          blanc: '#F5F3EE', acier: '#A3A3AD', fer: '#6B6B74',
          jaune: { DEFAULT: '#FCD116', hover: '#FFE04D', active: '#E0B800' },
          vert: { DEFAULT: '#1DB97E', hover: '#2FD392', drapeau: '#007A5E' },
          rouge: { DEFAULT: '#D7193A', clair: '#FF5468', drapeau: '#CE1126' },
          or: { DEFAULT: '#D4A63A', profond: '#B7842B' },
          swatch: { noir: '#111111', blanc: '#F7F7F5', vert: '#0E6B2E', rouge: '#D6192B', bleu: '#1F4FD8', jaune: '#F6C915', orange: '#EE7A1C', rose: '#F3A6C8', gris: '#B9BBBF' },
        },
      },
      fontFamily: {
        display: ['Anton', 'Impact', 'Arial Narrow', 'sans-serif'],
        heading: ['Montserrat', 'Arial Black', 'Arial', 'sans-serif'],
        body: ['Inter', 'system-ui', '-apple-system', 'Segoe UI', 'sans-serif'],
      },
      fontSize: {
        'display-xl': ['clamp(3.5rem, 8vw, 7.5rem)', { lineHeight: '0.95' }],
        'display-l': ['clamp(2.75rem, 5.5vw, 4.5rem)', { lineHeight: '1' }],
        caption: ['0.75rem', { lineHeight: '1.4', letterSpacing: '0.12em' }],
      },
      borderRadius: { s: '2px', m: '6px' },
      maxWidth: { container: '1320px' },
      boxShadow: {
        1: '0 1px 0 rgba(255,255,255,0.04) inset, 0 1px 2px rgba(0,0,0,0.6)',
        2: '0 8px 24px rgba(0,0,0,0.55)',
        3: '0 24px 64px rgba(0,0,0,0.7)',
        focus: '0 0 0 3px rgba(252,209,22,0.35)',
      },
      backgroundImage: {
        tricolore: 'linear-gradient(90deg,#007A5E 0 33.333%,#D7193A 33.333% 66.666%,#FCD116 66.666% 100%)',
      },
      transitionTimingFunction: { ltdd: 'cubic-bezier(0.2, 0.8, 0.2, 1)' },
    },
  },
};
