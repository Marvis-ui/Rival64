import {copyFileSync,readFileSync,writeFileSync,mkdirSync} from 'node:fs';
writeFileSync('lib/rules.mjs',readFileSync('public/chess.js','utf8')+'\nexport {Chess};\n');
mkdirSync('public/engine',{recursive:true});
copyFileSync('node_modules/stockfish.js/stockfish.js','public/engine/stockfish.js');
copyFileSync('node_modules/stockfish.js/Copying.txt','public/engine/COPYING.txt');

import './render-audio.mjs';
