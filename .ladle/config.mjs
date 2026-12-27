export default {
  stories: 'stories/**/*.stories.tsx',
  outDir: 'ladle-build',
  viteConfig: '.ladle/vite.config.mjs',
  addons: {
    theme: {
      enabled: true,
      defaultState: 'light'
    }
  }
}
