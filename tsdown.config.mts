import { defineConfig, type UserConfig } from 'tsdown';

const bundleEntries = ['src/index.ts', 'src/client/html-to-dom.ts'];

const sharedConfig = {
  entry: bundleEntries,
  failOnWarn: true,
  root: 'src',
  sourcemap: true,
  tsconfig: 'tsconfig.build.json',
  unbundle: true,
} satisfies UserConfig;

const umdOutputOptions = {
  entryFileNames: '[name].js',
};

export default defineConfig([
  // cjs
  {
    ...sharedConfig,
    dts: {
      cjsDefault: false,
    },
    format: 'cjs',
    name: 'cjs',
    outDir: 'lib',
    outputOptions: {
      exports: 'named',
    },
    deps: {
      alwaysBundle: [
        'domhandler',
        'htmlparser2',
        'domelementtype',
        'domutils',
        'entities',
        'dom-serializer',
      ],
      onlyBundle: false,
    },
    outExtensions() {
      return {
        js: '.js',
      };
    },
  },

  // esm
  {
    ...sharedConfig,
    format: 'esm',
    name: 'esm',
    outDir: 'esm',
  },

  // umd
  {
    deps: {
      alwaysBundle: ['domhandler', 'domelementtype'],
    },
    dts: false,
    entry: {
      'html-dom-parser': 'src/client/html-to-dom.ts',
    },
    failOnWarn: true,
    format: 'umd',
    globalName: 'HTMLDOMParser',
    name: 'umd',
    outputOptions: umdOutputOptions,
    platform: 'browser',
    sourcemap: true,
    tsconfig: 'tsconfig.build.json',
  },

  // umd (min)
  {
    deps: {
      alwaysBundle: ['domhandler', 'domelementtype'],
    },
    dts: false,
    entry: {
      'html-dom-parser.min': 'src/client/html-to-dom.ts',
    },
    failOnWarn: true,
    format: 'umd',
    globalName: 'HTMLDOMParser',
    minify: true,
    name: 'umd-min',
    outputOptions: umdOutputOptions,
    platform: 'browser',
    sourcemap: true,
    tsconfig: 'tsconfig.build.json',
  },
]);
