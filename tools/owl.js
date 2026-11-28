// =============================================================================
// HYGE — embute a coruja do logo no script
//
// Lê assets/owl_128.png e grava src/30_kit/11_owl.lua com o PNG em base64
// (V8.Brand.OwlPng64). No jogo, o painel decodifica, grava em HYGE/owl.png e
// mostra pelo getcustomasset do executor — sem precisar subir a imagem no
// Roblox. Para trocar a coruja: troque assets/owl_128.png (PNG com fundo
// transparente, ~128 px) e rode:
//
//   npm run owl        (depois: npm run build)
//
// assets/owl.png (512 px) é a mesma coruja maior, para subir como Decal e
// usar em CONFIG.MascotId onde não há getcustomasset (Studio, LocalScript).
// =============================================================================
'use strict';
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const SRC = path.join(ROOT, 'assets', 'owl_128.png');
const OUT = path.join(ROOT, 'src', '30_kit', '11_owl.lua');
const MAX_BYTES = 64 * 1024;   // vai inteiro no main.lua: coruja pequena

function generate(png) {
  if (png.length > MAX_BYTES) {
    throw new Error(`assets/owl_128.png tem ${png.length} bytes (máx. ${MAX_BYTES}): diminua a imagem`);
  }
  if (png.slice(0, 8).toString('hex') !== '89504e470d0a1a0a') {
    throw new Error('assets/owl_128.png não é PNG');
  }
  const b64 = png.toString('base64').match(/.{1,100}/g).join('\n');
  return [
    '--------------------------------------------------------------------------------',
    '-- v9.4 — A CORUJA DO LOGO (assets/owl_128.png em base64)',
    '-- ARQUIVO GERADO por tools/owl.js: para trocar a coruja, troque',
    '-- assets/owl_128.png e rode npm run owl (depois npm run build).',
    '-- O painel grava este PNG em HYGE/owl.png e mostra pelo getcustomasset do',
    '-- executor (V8.Brand.OwlImage). Sem essa função: CONFIG.MascotId.',
    '--------------------------------------------------------------------------------',
    'do',
    '    V8.Brand.OwlPng64 = [[',
    b64 + ']]',
    'end',
    '',
  ].join('\n');
}

module.exports = { generate, SRC, OUT };

if (require.main === module) {
  const png = fs.readFileSync(SRC);
  fs.writeFileSync(OUT, generate(png));
  console.log(`src/30_kit/11_owl.lua gravado (${png.length} bytes de PNG)`);
}
