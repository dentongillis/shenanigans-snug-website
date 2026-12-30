export default function sitemap() {
  return ['', '/menu', '/order', '/events', '/booking', '/our-spaces', '/our-story', '/contact', '/jobs', '/privacy', '/terms'].map(p => ({ url: `https://www.shenaniganssnug.com${p}` }));
}
