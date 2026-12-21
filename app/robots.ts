export default function robots() {
  return { rules: { userAgent: '*', allow: '/', disallow: ['/staff', '/api/', '/confirmation/'] }, sitemap: 'https://www.shenaniganssnug.com/sitemap.xml' };
}
