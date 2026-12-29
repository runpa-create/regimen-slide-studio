import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import * as babel from '@babel/core';
import { minify as terserMinify } from 'terser';

const require = createRequire(import.meta.url);

function escapeInlineScript(code) {
  // Prevent premature </script> closing inside inline HTML script tags
  return code.replace(/<\/script/gi, '<\\/script');
}

async function transpileToEs5(code, filename) {
  const transformed = babel.transformSync(code, {
    filename,
    babelrc: false,
    configFile: false,
    compact: true,
    sourceType: 'script',
    presets: [
      [
        '@babel/preset-env',
        {
          targets: { ie: '11' },
          modules: false,
        },
      ],
    ],
  });

  if (!transformed || typeof transformed.code !== 'string') {
    throw new Error(`[standalone-ie11] Babel failed to transform ${filename}`);
  }

  const minified = await terserMinify(transformed.code, {
    ecma: 5,
    ie8: false,
    safari10: true,
    compress: {
      arrows: false,
      ecma: 5,
    },
    format: {
      ecma: 5,
      ascii_only: true,
      comments: false,
    },
  });

  if (!minified || typeof minified.code !== 'string') {
    throw new Error(`[standalone-ie11] Terser failed to minify ${filename}`);
  }
  return minified.code;
}

async function buildPolyfillBundle() {
  const coreJsPath = require.resolve('core-js-bundle/minified.js');
  const regeneratorPath = require.resolve('regenerator-runtime/runtime.js');
  const fetchPath = require.resolve('whatwg-fetch/dist/fetch.umd.js');

  const coreJsCode = fs.readFileSync(coreJsPath, 'utf8');
  const regeneratorCode = await transpileToEs5(
    fs.readFileSync(regeneratorPath, 'utf8'),
    'regenerator-runtime.js'
  );
  const fetchCode = await transpileToEs5(
    fs.readFileSync(fetchPath, 'utf8'),
    'whatwg-fetch.js'
  );

  return `${coreJsCode}\n;${regeneratorCode}\n;${fetchCode}`;
}

/**
 * Vite plugin for `vite build --mode standalone` that outputs a single,
 * 100% offline, IE11-compatible HTML file:
 *  - Mark of the Web (MOTW) so IE11 allows scripts on local file:// double-click
 *  - <meta http-equiv="X-UA-Compatible" content="IE=edge" />
 *  - No external Google Fonts network requests (instant offline hospital intranet load)
 *  - Inline CSS (already processed by PostCSS custom-properties + autoprefixer)
 *  - Classic <script> (no type="module") placed after <div id="root"></div>
 *  - Full ES5 transpilation (Babel IE11 + Terser ES5) + core-js/regenerator/fetch polyfills
 */
export function standaloneIe11Plugin(options = {}) {
  const { copyToRootFile = null } = options;

  return {
    name: 'vite-standalone-ie11',
    enforce: 'post',
    async generateBundle(_outputOptions, bundle) {
      let jsChunkKey = null;
      let jsCode = '';
      const cssParts = [];
      let htmlAssetKey = null;

      for (const [key, item] of Object.entries(bundle)) {
        if (item.type === 'chunk' && item.isEntry) {
          jsChunkKey = key;
          jsCode = item.code;
        } else if (item.type === 'asset' && key.endsWith('.css')) {
          cssParts.push(
            typeof item.source === 'string'
              ? item.source
              : Buffer.from(item.source).toString('utf8')
          );
          delete bundle[key];
        } else if (item.type === 'asset' && key.endsWith('.html')) {
          htmlAssetKey = key;
        }
      }

      if (!jsChunkKey) {
        throw new Error('[standalone-ie11] Entry JS chunk not found in bundle');
      }

      const [polyfillsEs5, appEs5] = await Promise.all([
        buildPolyfillBundle(),
        transpileToEs5(jsCode, jsChunkKey),
      ]);

      const ie11QueueMicrotaskShim =
        '(function(){if(typeof document!=="undefined"&&document.documentMode&&typeof window.queueMicrotask!=="function"){var q=[],sched=false;var trig=typeof window.setImmediate==="function"?function(f){window.setImmediate(f);}:function(f){window.setTimeout(f,0);};function flush(){sched=false;while(q.length){var fn=q.shift();try{fn();}catch(err){if(q.length&&!sched){sched=true;trig(flush);}window.setTimeout(function(){throw err;},0);return;}}}window.queueMicrotask=function(cb){if(typeof cb!=="function")return;q.push(cb);if(!sched){sched=true;trig(flush);}};}})();';

      const combinedScript = escapeInlineScript(
        `${ie11QueueMicrotaskShim}\n;${polyfillsEs5}\n;${appEs5}`
      );
      const combinedCss = cssParts.join('\n');

      const finalHtml = [
        '<!doctype html>',
        '<!-- saved from url=(0014)about:internet -->',
        '<html lang="ja">',
        '  <head>',
        '    <meta http-equiv="X-UA-Compatible" content="IE=edge" />',
        '    <meta charset="UTF-8" />',
        '    <meta name="viewport" content="width=device-width, initial-scale=1.0" />',
        '    <meta name="google" content="notranslate" />',
        '    <title>Regimen Slide Studio — 抗がん剤プロトコールスライド作成ツール</title>',
        `    <style>${combinedCss}</style>`,
        '  </head>',
        '  <body>',
        '    <div id="root"></div>',
        `    <script>${combinedScript}</script>`,
        '  </body>',
        '</html>',
        '',
      ].join('\n');

      delete bundle[jsChunkKey];

      if (htmlAssetKey && bundle[htmlAssetKey]) {
        bundle[htmlAssetKey].source = finalHtml;
      } else {
        this.emitFile({
          type: 'asset',
          fileName: 'index.html',
          source: finalHtml,
        });
      }

      if (copyToRootFile) {
        const outPath = path.resolve(process.cwd(), copyToRootFile);
        fs.writeFileSync(outPath, finalHtml, 'utf8');
      }
    },
  };
}
