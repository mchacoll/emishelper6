// (v8.71) فحص يمنع أخطاء الخطافات (hooks) التي تُغلق التطبيق عند التشغيل
import tsp from '@typescript-eslint/parser';
import hooks from 'eslint-plugin-react-hooks';

export default [
  { ignores: ['node_modules/**', 'android/**', 'ios/**', 'scripts/**', 'userscript/**', 'src/userscript.generated.ts'] },
  {
    files: ['**/*.ts', '**/*.tsx'],
    linterOptions: { reportUnusedDisableDirectives: 'off' },
    languageOptions: { parser: tsp, parserOptions: { ecmaFeatures: { jsx: true } } },
    plugins: { 'react-hooks': hooks },
    rules: { 'react-hooks/rules-of-hooks': 'error' },
  },
];
