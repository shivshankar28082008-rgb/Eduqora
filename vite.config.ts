import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import path from 'path';
import fs from 'fs';
import { defineConfig, type Plugin } from 'vite';

function copyHostingerFilesPlugin(): Plugin {
  return {
    name: 'copy-hostinger-files',
    closeBundle() {
      const distDir = path.resolve(__dirname, 'dist');
      const indexPath = path.join(distDir, 'index.html');
      const notFoundPath = path.join(distDir, '404.html');
      const htaccessSource = path.resolve(__dirname, 'public/.htaccess');
      const htaccessDest = path.join(distDir, '.htaccess');
      try {
        if (fs.existsSync(indexPath)) {
          fs.copyFileSync(indexPath, notFoundPath);
        }
        if (fs.existsSync(htaccessSource)) {
          fs.copyFileSync(htaccessSource, htaccessDest);
        }
      } catch (e) {
        console.warn('Could not copy Hostinger fallback files:', e);
      }
    },
  };
}

function fixAlasqlBrowserRequirePlugin(): Plugin {
  const requireMainPattern =
    /typeof\s+module\s*(?:!==?\s*['"]undefined['"]|<\s*['"]u['"])\s*&&\s*require\.main\s*===\s*module/g;
  return {
    name: 'fix-alasql-browser-require',
    enforce: 'pre',
    transform(code, id) {
      if (id.includes('alasql') && code.includes('require.main')) {
        return {
          code: code.replace(requireMainPattern, 'false'),
          map: null,
        };
      }
      return null;
    },
  };
}

export default defineConfig(({ mode }) => {
  // GitHub Pages serves this project from /Eduqora/, not from the domain root.
  // Keep this deterministic so assets always resolve to the correct project path,
  // including manual workflow runs where custom environment variables may be absent.
  const githubPagesBase = '/Eduqora/';
  const hostingBase = process.env.VITE_BASE_PATH || '/';

  return {
    base: mode === 'github-pages' ? githubPagesBase : hostingBase,
    plugins: [fixAlasqlBrowserRequirePlugin(), react(), tailwindcss(), copyHostingerFilesPlugin()],
    optimizeDeps: {
      esbuildOptions: {
        plugins: [
          {
            name: 'fix-alasql-dev-require',
            setup(build) {
              build.onLoad({ filter: /alasql[\\/]dist[\\/]alasql(\.min)?\.js$/ }, async (args) => {
                const raw = await fs.promises.readFile(args.path, 'utf8');
                const patched = raw.replace(
                  /typeof\s+module\s*(?:!==?\s*['"]undefined['"]|<\s*['"]u['"])\s*&&\s*require\.main\s*===\s*module/g,
                  'false'
                );
                return { contents: patched, loader: 'js' };
              });
            },
          },
        ],
      },
    },
    resolve: {
      alias: {
        '@': path.resolve(__dirname, '.'),
      },
    },
    server: {
      hmr: process.env.DISABLE_HMR !== 'true',
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
