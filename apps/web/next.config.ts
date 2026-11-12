import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  // Hosts usados no acesso local e no encaminhamento de portas do Codespaces.
  allowedDevOrigins: ['127.0.0.1', 'localhost', '*.app.github.dev'],
};

export default nextConfig;
