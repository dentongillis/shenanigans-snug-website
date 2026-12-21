export default function sitemap() {
  return ['', '/menu', '/order', '/events', '/reservations', '/private-parties', '/our-story', '/gallery', '/visit'].map(p => ({ url: `https://www.shenaniganssnug.com${p}` }));
}
