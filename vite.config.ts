import { defineConfig } from 'vite';

// GitHub Pages のプロジェクトページは /nezumi-nukemichi/ 配下。本番ビルドだけベースパスを付ける。
export default defineConfig(({ command }) => ({
  base: command === 'build' ? '/nezumi-nukemichi/' : '/',
}));
