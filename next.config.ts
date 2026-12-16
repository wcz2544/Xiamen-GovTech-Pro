import type { NextConfig } from 'next';

const isGithubPages = process.env.GITHUB_PAGES === 'true';

const config: NextConfig = {
  serverExternalPackages: ['pdfjs-dist'],
  ...(isGithubPages
    ? {
        output: 'export',
        basePath: '/Xiamen-GovTech-Pro',
        assetPrefix: '/Xiamen-GovTech-Pro/',
        trailingSlash: true,
        images: { unoptimized: true },
      }
    : {}),
};

export default config;
