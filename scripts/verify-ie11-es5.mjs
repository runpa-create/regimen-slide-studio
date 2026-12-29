import fs from 'node:fs';
import path from 'node:path';
import * as acorn from 'acorn';

const mode = process.argv[2] || 'standalone';

function assert(condition, message) {
  if (!condition) {
    throw new Error(`[IE11 Verify FAILED] ${message}`);
  }
}

function parseStrictEs5(code, label) {
  try {
    acorn.parse(code, {
      ecmaVersion: 5,
      sourceType: 'script',
    });
  } catch (err) {
    const pos = err && typeof err.pos === 'number' ? err.pos : -1;
    const excerpt =
      pos >= 0
        ? code.slice(Math.max(0, pos - 80), Math.min(code.length, pos + 80))
        : '';
    throw new Error(
      `[IE11 Verify FAILED] ${label} is NOT valid ES5: ${err.message}\nContext: ${excerpt}`
    );
  }
}

function verifyStandaloneHtml(filePath) {
  const html = fs.readFileSync(filePath, 'utf8');
  assert(
    html.includes('saved from url=(0014)about:internet'),
    `${filePath}: missing Mark of the Web (MOTW) comment`
  );
  const xuaIdx = html.indexOf('http-equiv="X-UA-Compatible"');
  const charsetIdx = html.indexOf('charset="UTF-8"');
  assert(
    xuaIdx !== -1 && html.includes('http-equiv="X-UA-Compatible" content="IE=edge"'),
    `${filePath}: missing X-UA-Compatible IE=edge meta tag`
  );
  assert(
    charsetIdx === -1 || xuaIdx < charsetIdx,
    `${filePath}: X-UA-Compatible meta tag must appear BEFORE <meta charset> so IE11 Trident does not fall back to documentMode=7`
  );
  assert(
    !/<script[^>]+type=["']module["']/i.test(html),
    `${filePath}: contains <script type="module">, which IE11 ignores`
  );
  assert(
    !html.includes('fonts.googleapis.com'),
    `${filePath}: contains external Google Fonts link (blocks offline IE11)`
  );

  const rootIdx = html.indexOf('<div id="root">');
  const scriptMatch = html.match(/<script>([\s\S]*?)<\/script>/);
  assert(rootIdx !== -1, `${filePath}: missing #root container`);
  assert(scriptMatch && scriptMatch[1], `${filePath}: missing inline classic <script>`);
  assert(
    html.indexOf('<script>') > rootIdx,
    `${filePath}: classic <script> must appear after <div id="root">`
  );

  const scriptCode = scriptMatch[1];
  parseStrictEs5(scriptCode, filePath);

  const styleMatch = html.match(/<style>([\s\S]*?)<\/style>/);
  assert(styleMatch && styleMatch[1], `${filePath}: missing inline <style>`);
  const css = styleMatch[1];
  assert(
    !/[^a-z-]inset\s*:/i.test(css),
    `${filePath}: CSS still contains unsupported 'inset:' shorthand`
  );
  assert(
    css.includes('is-ie11'),
    `${filePath}: CSS missing IE11 fallback rules`
  );
  assert(
    css.includes('color:#0f172a') || css.includes('color: #0f172a'),
    `${filePath}: PostCSS static custom-property fallback missing`
  );

  console.log(
    `[OK] ${path.basename(filePath)}: valid ES5 (${(scriptCode.length / 1024).toFixed(
      1
    )} KB JS, ${(html.length / 1024).toFixed(1)} KB total), MOTW + IE=edge + CSS fallbacks verified.`
  );
}

function verifyLegacyDist(distDir) {
  const indexHtml = fs.readFileSync(path.join(distDir, 'index.html'), 'utf8');
  const xuaIdx = indexHtml.indexOf('http-equiv="X-UA-Compatible"');
  const charsetIdx = indexHtml.indexOf('charset="UTF-8"');
  assert(
    xuaIdx !== -1 && indexHtml.includes('http-equiv="X-UA-Compatible" content="IE=edge"'),
    'dist/index.html: missing X-UA-Compatible IE=edge meta tag'
  );
  assert(
    charsetIdx === -1 || xuaIdx < charsetIdx,
    'dist/index.html: X-UA-Compatible meta tag must appear BEFORE <meta charset>'
  );
  assert(
    indexHtml.includes('nomodule'),
    'dist/index.html: missing nomodule legacy script tags for IE11'
  );

  const assetsDir = path.join(distDir, 'assets');
  const legacyFiles = fs
    .readdirSync(assetsDir)
    .filter((f) => f.includes('-legacy') && f.endsWith('.js'));
  assert(legacyFiles.length > 0, 'dist/assets: no legacy JS chunks found');

  for (const file of legacyFiles) {
    const code = fs.readFileSync(path.join(assetsDir, file), 'utf8');
    parseStrictEs5(code, `dist/assets/${file}`);
  }
  console.log(
    `[OK] dist/ legacy build: ${legacyFiles.length} ES5 legacy chunks verified with acorn (ecmaVersion: 5).`
  );
}

if (mode === 'standalone') {
  verifyStandaloneHtml(path.resolve('dist/index.html'));
  verifyStandaloneHtml(path.resolve('RegimenSlideStudio.html'));
} else if (mode === 'dist') {
  verifyLegacyDist(path.resolve('dist'));
} else {
  throw new Error(`Unknown verify mode: ${mode}`);
}
