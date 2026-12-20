import react from '@astrojs/react';
import { defineConfig } from 'astro/config';

import { sampleApi } from './sample/server.ts';

const isSample = process.env.SAMPLE === '1';

// 開発中だけの中継。bot の webhook までは届かないよう、状態のパスだけを通す
const toBot = (name, port) => ({
  [`^/api/${name}/status(/events)?$`]: {
    target: `http://127.0.0.1:${port}`,
    rewrite: path => path.replace(`/api/${name}`, ''),
  },
});

export default defineConfig({
  integrations: [react()],
  vite: {
    plugins: isSample
      ? [{ name: 'sample-api', configureServer: server => void server.middlewares.use(sampleApi) }]
      : [],
    server: {
      proxy: isSample ? undefined : { ...toBot('reviewbot', 8080), ...toBot('fixbot', 8081) },
    },
  },
});
