const path = require('path');

/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    path.join(__dirname, 'apps/customer/index.html'),
    path.join(__dirname, 'apps/customer/src/**/*.{ts,tsx}'),
    path.join(__dirname, 'apps/admin/index.html'),
    path.join(__dirname, 'apps/admin/src/**/*.{ts,tsx}'),
  ],
  theme: {
    extend: {
      colors: {
        leaf: '#7ED957',
        saffron: '#F28C0F',
        chilli: '#D83437',
      },
      borderRadius: { brand: '12px' },
    },
  },
  plugins: [],
};
