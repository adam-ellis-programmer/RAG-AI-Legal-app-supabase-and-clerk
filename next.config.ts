import type { NextConfig } from 'next'

const nextConfig: NextConfig = {
  /* config options here */
  //  devIndicators: false, // ← add this: hides the "N" button in development

  /** Tell Next to leave this package alone when bundling. It runs better as a normal Node package on the server: */
  serverExternalPackages: ['@react-pdf/renderer'],
}

export default nextConfig
