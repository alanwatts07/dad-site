// /sitemap.xml: the site's pages plus every blog post, rebuilt from Sanity so new posts appear on their own.
import { sanity, SITE_URL } from './_seo.js'

const pages = [
    ['/', 'weekly', '1.0'],
    ['/about', 'monthly', '0.7'],
    ['/360-approach', 'monthly', '0.7'],
    ['/products', 'monthly', '0.8'],
    ['/learning', 'monthly', '0.7'],
    ['/water', 'monthly', '0.8'],
    ['/revise', 'monthly', '0.6'],
    ['/blog', 'daily', '0.8'],
    ['/book', 'monthly', '0.8'],
    ['/contact', 'monthly', '0.6'],
]

export default async function handler(req, res) {
    let posts = []
    try {
        posts = await sanity(`*[_type == "post" && defined(slug.current)] | order(publishedAt desc){"slug": slug.current, _updatedAt, publishedAt}`)
    } catch (e) {
        console.error(e)
    }
    const x = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;')
    const urls = [
        ...pages.map(([p, f, pr]) => `<url><loc>${SITE_URL}${p}</loc><changefreq>${f}</changefreq><priority>${pr}</priority></url>`),
        ...posts.map((p) => `<url><loc>${SITE_URL}/blog/${x(p.slug)}</loc><lastmod>${(p._updatedAt || p.publishedAt || '').slice(0, 10)}</lastmod></url>`),
    ]
    res.setHeader('Content-Type', 'application/xml; charset=utf-8')
    res.setHeader('Cache-Control', 'public, s-maxage=3600, stale-while-revalidate=86400')
    res.status(200).send(`<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join('\n')}\n</urlset>\n`)
}
