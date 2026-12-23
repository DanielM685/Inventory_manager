/** @type {import('tailwindcss').Config} */
export default {
  content: ['./src/**/*.{js,jsx}', './src/index.html'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['"Kumbh Sans"', '"Segoe UI"', 'system-ui', 'sans-serif']
      },
      colors: {
        // Oro de C'MINE: solo trazos, seccion activa y medidores. Nunca texto (2,46:1 en blanco).
        gold: { DEFAULT: '#C9A02C', pale: '#E9DFC6' },
        // Neutros calidos: 100 es el hueso de la marca y 900 la tinta.
        ink: {
          50: '#FAF8F5',
          100: '#F3EFE9',
          200: '#E6DED3',
          300: '#CFC4B5',
          400: '#7F7160',
          500: '#6B5B49',
          600: '#574939',
          700: '#43372A',
          800: '#2F261C',
          900: '#211A13'
        },
        // Acciones
        brown: {
          50: '#F8F1E7',
          100: '#EFE0CB',
          500: '#8A4B08',
          600: '#6B3F12',
          700: '#52300D'
        },
        // Entradas y exito
        moss: {
          50: '#EDF4F1',
          200: '#C2D9D0',
          500: '#3F8571',
          600: '#2F6B5A',
          700: '#285B4D',
          800: '#204A3F'
        },
        // Salidas
        sienna: {
          50: '#FBF1E8',
          200: '#EBCFB2',
          500: '#A9601A',
          600: '#8A4B08',
          700: '#753F06'
        },
        // Errores, agotado y acciones destructivas
        brick: {
          50: '#FCF0ED',
          100: '#F8DDD7',
          200: '#EFC0B7',
          300: '#E39D90',
          400: '#D26A58',
          500: '#C4412F',
          600: '#A8321F',
          700: '#8E2817',
          800: '#6F1F12'
        },
        // Avisos y stock bajo
        ochre: {
          50: '#FBF5E3',
          100: '#F5E8C0',
          200: '#E9D390',
          500: '#B5860F',
          600: '#8A6508',
          700: '#735306',
          800: '#573F05'
        }
      }
    }
  },
  plugins: []
}
