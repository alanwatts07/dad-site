// Shared helpers for the pages Google reads (blog posts, blog index, sitemap).
// The site is a single-page React app, so without these Google first sees an empty page
// titled "New Energy Initiative" for every post. These functions put the real title,
// description and article text into the first response; React then takes over as usual.

export const SITE_URL = 'https://www.newenergyinitiative.com'
const SANITY = 'https://y1pdy8w6.apicdn.sanity.io/v2025-01-01/data/query/production'

export async function sanity(query, params = {}) {
    const url = new URL(SANITY)
    url.searchParams.set('query', query)
    for (const [k, v] of Object.entries(params)) url.searchParams.set(`$${k}`, JSON.stringify(v))
    const r = await fetch(url)
    if (!r.ok) throw new Error(`Sanity ${r.status}`)
    return (await r.json()).result
}

export const esc = (s = '') =>
    String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')

// image-<id>-<w>x<h>-<fmt>  ->  https://cdn.sanity.io/images/y1pdy8w6/production/<id>-<w>x<h>.<fmt>
export function imageUrl(ref, width = 1200) {
    const m = /^image-([a-zA-Z0-9]+)-(\d+x\d+)-(\w+)$/.exec(ref || '')
    return m ? `https://cdn.sanity.io/images/y1pdy8w6/production/${m[1]}-${m[2]}.${m[3]}?w=${width}&auto=format` : ''
}

// The same Portable Text rules as src/pages/BlogPost.jsx, as an HTML string
function span(s, defs = []) {
    let html = esc(s.text)
    for (const mark of s.marks || []) {
        if (mark === 'strong') html = `<strong>${html}</strong>`
        else if (mark === 'em') html = `<em>${html}</em>`
        else {
            const def = defs.find((d) => d._key === mark)
            if (def && def._type === 'link') html = `<a href="${esc(def.href)}" target="_blank" rel="noopener noreferrer">${html}</a>`
        }
    }
    return html
}

function block(b) {
    if (b._type === 'image') {
        const src = imageUrl(b.asset?._ref, 800)
        return src ? `<figure class="post-inline-image"><img src="${src}" alt="${esc(b.alt || '')}">${b.alt ? `<figcaption>${esc(b.alt)}</figcaption>` : ''}</figure>` : ''
    }
    if (b._type === 'table') {
        const head = b.headers ? `<thead><tr>${b.headers.map((h) => `<th>${esc(h)}</th>`).join('')}</tr></thead>` : ''
        const rows = (b.rows || []).map((r) => `<tr>${(r.cells || []).map((c) => `<td>${esc(c)}</td>`).join('')}</tr>`).join('')
        return `<div class="post-table-wrapper"><table class="post-table">${head}<tbody>${rows}</tbody></table></div>`
    }
    if (b._type !== 'block') return ''
    const inner = (b.children || []).map((s) => span(s, b.markDefs)).join('')
    if (b.listItem) return `<li>${inner}</li>`
    const tag = { h1: 'h2', h2: 'h2', h3: 'h3', h4: 'h4', blockquote: 'blockquote' }[b.style] || 'p'
    return `<${tag}>${inner}</${tag}>`
}

export function bodyHtml(body = []) {
    let out = ''
    for (let i = 0; i < body.length; ) {
        const b = body[i]
        if (b._type === 'block' && b.listItem) {
            const tag = b.listItem === 'number' ? 'ol' : 'ul'
            let items = ''
            while (i < body.length && body[i]._type === 'block' && body[i].listItem === b.listItem) items += block(body[i++])
            out += `<${tag}>${items}</${tag}>`
        } else {
            out += block(b)
            i++
        }
    }
    return out
}

// the built index.html, fetched once per warm function and reused
let shell = null
async function getShell(host) {
    if (shell) return shell
    const r = await fetch(`https://${host}/index.html`)
    shell = await r.text()
    return shell
}

// Fill the page shell: replace the head tags, and put readable content inside #root.
// data-rh lets react-helmet-async replace these tags cleanly once the app loads.
export async function renderPage(req, { title, description, path, image, type = 'website', schema, content }) {
    const host = req.headers['x-forwarded-host'] || req.headers.host || 'www.newenergyinitiative.com'
    let html = await getShell(host)
    const url = `${SITE_URL}${path}`
    const tags = [
        `<title>${esc(title)}</title>`,
        `<meta data-rh="true" name="description" content="${esc(description)}">`,
        `<link data-rh="true" rel="canonical" href="${esc(url)}">`,
        `<meta data-rh="true" property="og:type" content="${type}">`,
        `<meta data-rh="true" property="og:title" content="${esc(title)}">`,
        `<meta data-rh="true" property="og:description" content="${esc(description)}">`,
        `<meta data-rh="true" property="og:url" content="${esc(url)}">`,
        `<meta data-rh="true" property="og:site_name" content="New Energy Initiative">`,
        image ? `<meta data-rh="true" property="og:image" content="${esc(image)}">` : '',
        `<meta data-rh="true" name="twitter:card" content="summary_large_image">`,
        schema ? `<script type="application/ld+json">${JSON.stringify(schema).replace(/</g, '\\u003c')}</script>` : '',
    ].join('\n    ')
    html = html.replace(/<title>[^<]*<\/title>/, tags)
    html = html.replace('<div id="root"></div>', `<div id="root">${content}</div>`)
    return html
}

export function send(res, status, html) {
    res.setHeader('Content-Type', 'text/html; charset=utf-8')
    res.setHeader('Cache-Control', 'public, s-maxage=600, stale-while-revalidate=86400')
    res.status(status).send(html)
}
