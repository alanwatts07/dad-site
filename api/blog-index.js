// /blog for Google: a real list of every post with links, so each one can be found and crawled.
import { sanity, esc, renderPage, send } from './_seo.js'

export default async function handler(req, res) {
    try {
        const posts = await sanity(`*[_type == "post" && defined(slug.current)] | order(publishedAt desc){title, excerpt, "slug": slug.current}`)
        const items = posts
            .map((p) => `<li><a href="/blog/${esc(p.slug)}">${esc(p.title)}</a>${p.excerpt ? `<p>${esc(p.excerpt)}</p>` : ''}</li>`)
            .join('\n')
        const html = await renderPage(req, {
            title: 'Blog | New Energy Initiative',
            description: 'Straight answers on solar, batteries, heat pumps, energy efficiency and lowering your energy bills, from New Energy Initiative.',
            path: '/blog',
            content: `<main class="page-content"><section class="section"><div class="container"><h1>New Energy Initiative Journal</h1><ul>${items}</ul></div></section></main>`,
        })
        send(res, 200, html)
    } catch (e) {
        console.error(e)
        res.setHeader('Cache-Control', 'no-store')
        res.redirect(307, '/index.html')
    }
}
