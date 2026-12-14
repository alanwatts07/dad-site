// /blog/:slug for Google: the post's real title, description and text in the first response.
import { sanity, esc, imageUrl, bodyHtml, renderPage, send, SITE_URL } from './_seo.js'

export default async function handler(req, res) {
    const slug = String(req.query.slug || '')
    try {
        const post = await sanity(
            `*[_type == "post" && slug.current == $slug][0]{title, excerpt, metaDescription, publishedAt, _updatedAt, author, body, "img": mainImage.asset._ref}`,
            { slug },
        )
        if (!post) {
            const html = await renderPage(req, {
                title: 'Post not found | New Energy Initiative',
                description: 'This post could not be found.',
                path: `/blog/${slug}`,
                content: '<main class="page-content"><h1>Post not found</h1><p><a href="/blog">Back to the blog</a></p></main>',
            })
            return send(res, 404, html.replace('<meta charset', '<meta name="robots" content="noindex"><meta charset'))
        }
        const description = post.metaDescription || post.excerpt || `Read ${post.title} on the New Energy Initiative Journal.`
        const image = imageUrl(post.img)
        const date = post.publishedAt ? new Date(post.publishedAt) : null
        const html = await renderPage(req, {
            title: `${post.title} | New Energy Initiative`,
            description,
            path: `/blog/${slug}`,
            image,
            type: 'article',
            schema: {
                '@context': 'https://schema.org',
                '@type': 'BlogPosting',
                headline: post.title,
                description,
                image: image || undefined,
                datePublished: post.publishedAt,
                dateModified: post._updatedAt || post.publishedAt,
                author: { '@type': 'Organization', name: post.author || 'New Energy Initiative' },
                publisher: { '@type': 'Organization', name: 'New Energy Initiative', url: SITE_URL },
                mainEntityOfPage: `${SITE_URL}/blog/${slug}`,
            },
            content: `<main class="page-content"><article class="section blog-post"><div class="container">
<p><a href="/blog">New Energy Initiative Journal</a></p>
<h1>${esc(post.title)}</h1>
${date ? `<p class="post-meta"><time datetime="${post.publishedAt}">${date.toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' })}</time></p>` : ''}
${image ? `<img src="${image}" alt="">` : ''}
<div class="post-body">${bodyHtml(post.body)}</div>
</div></article></main>`,
        })
        send(res, 200, html)
    } catch (e) {
        console.error(e)
        // fall back to the plain app so visitors still get the page
        res.setHeader('Cache-Control', 'no-store')
        res.redirect(307, `/index.html`)
    }
}
