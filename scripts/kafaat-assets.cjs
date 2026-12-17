// Build the native browser modules alongside Raed. Keep the cascade, @font-face weight
// ranges and scoped :where() rules unchanged, adapting only Vite's image paths.
const path = require('node:path');
const fs = require('node:fs');
const esbuild = require('esbuild');
const layers = [
  'kafaat-shell', 'kafaat-banners','kafaat-media','kafaat-featured', 'uoctc/base', 'uoctc/prototype', 'uoctc/integration', 'uoctc/pages',
  'uoctc/network', 'uoctc/english', 'kafaat-commerce', 'uoctc/cards','uoctc/salla', 'kafaat-layout',
];
module.exports = class KafaatAssets {
  apply(compiler) {
    const { RawSource } = compiler.webpack.sources;
    compiler.hooks.thisCompilation.tap('KafaatAssets', compilation => {
      compilation.hooks.processAssets.tapPromise({
        name: 'KafaatAssets',
        stage: compiler.webpack.Compilation.PROCESS_ASSETS_STAGE_REPORT
      }, async () => {
        const result = await esbuild.build({
          entryPoints: ['src/assets/js/kafaat/index.ts'], write:false, bundle:true,
          format:'iife', target:'es2020', charset:'utf8', metafile:true,
          minify: compiler.options.mode === 'production'
        });
        for (const filename of Object.keys(result.metafile.inputs)) compilation.fileDependencies.add(path.resolve(filename));
        compilation.emitAsset('kafaat.js', new RawSource(result.outputFiles[0].text));
        const css = layers.map(layer => {
          const file = path.resolve('src/assets/styles', layer + '.css');
          compilation.fileDependencies.add(file);
          return fs.readFileSync(file, 'utf8').replaceAll('../../assets/uoctc/', 'images/uoctc/');
        });
        compilation.emitAsset('kafaat.css', new RawSource(css.join('\n')));
      });
    });
  }
};
