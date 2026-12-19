import { readFileSync } from 'node:fs';
import js from '@eslint/js';
import globals from 'globals';

// The game runs from file://, where browsers refuse ES modules, so its scripts are classic scripts
// sharing one global scope. Each may use the top-level names of the others: cross-script uses sit
// inside functions, which run after every script has loaded.
const SCRIPTS = ['scenes.js', 'illustrations.js', 'game.js'];
const topLevelNames = path => Object.fromEntries(
  [...readFileSync(new URL(path, import.meta.url), 'utf8').matchAll(/^(?:function|const|let|class)\s+(\w+)/gm)]
    .map(match => [match[1], 'readonly'])
);

export default [
  { ignores: ['vendor/', 'node_modules/'] },
  js.configs.recommended,
  {
    files: ['*.js'],
    languageOptions: { sourceType: 'script', globals: { ...globals.browser, THREE: 'readonly' } }
  },
  ...SCRIPTS.map(script => ({
    files: [script],
    languageOptions: { globals: Object.assign({}, ...SCRIPTS.filter(other => other !== script).map(other => topLevelNames('./' + other))) }
  })),
  {
    files: ['eslint.config.mjs'],
    languageOptions: { globals: globals.node }
  },
  {
    // Their top-level names are used by game.js, which this rule does not see.
    files: ['scenes.js', 'illustrations.js'],
    rules: { 'no-unused-vars': ['error', { vars: 'local' }] }
  }
];
