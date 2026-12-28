import postcssCustomProperties from 'postcss-custom-properties';
import autoprefixer from 'autoprefixer';

export default {
  plugins: [
    postcssCustomProperties({
      preserve: true,
    }),
    autoprefixer({
      overrideBrowserslist: ['ie >= 11', 'last 2 versions', '> 0.5%', 'not dead'],
    }),
  ],
};
