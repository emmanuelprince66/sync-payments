/**
 * Keeps only simple formatting from rich text (paragraphs, bold, italics, lists, line breaks) and drops
 * everything else, including attributes, so text typed into the product editor can't run scripts when shown.
 */
const ALLOWED = new Set(['P', 'B', 'STRONG', 'I', 'EM', 'UL', 'OL', 'LI', 'BR', 'DIV'])

export function safeHtml(html: string): string {
  if (typeof DOMParser === 'undefined') return ''
  const doc = new DOMParser().parseFromString(`<div>${html}</div>`, 'text/html')
  const clean = (node: Node): string => {
    if (node.nodeType === Node.TEXT_NODE) {
      const span = doc.createElement('span')
      span.textContent = node.textContent ?? ''
      return span.innerHTML
    }
    if (node.nodeType !== Node.ELEMENT_NODE) return ''
    const element = node as Element
    const inner = Array.from(element.childNodes).map(clean).join('')
    if (!ALLOWED.has(element.tagName)) return inner
    const tag = element.tagName === 'DIV' ? 'p' : element.tagName.toLowerCase()
    return tag === 'br' ? '<br>' : `<${tag}>${inner}</${tag}>`
  }
  return Array.from(doc.body.firstChild?.childNodes ?? []).map(clean).join('')
}

/**
 * A product's long description, ready for the "About" section: empty lines from the editor are dropped, a short
 * first paragraph becomes the headline, and long copy is set in two columns on wide screens.
 */
export function aboutCopy(source: string): { html: string; className: string; hasLead: boolean } | null {
  const html = safeHtml(source).replace(/<(p|div)>(?:\s|&nbsp;|<br>)*<\/\1>/g, '')
  const text = html.replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').trim()
  if (!text) return null
  const first = /^<p>(.*?)<\/p>(.+)/s.exec(html)
  const lead = first ? first[1].replace(/<[^>]+>/g, '').length <= 160 : false
  return { html, hasLead: lead, className: `rich-copy about-copy${lead ? ' has-lead' : ''}${text.length > 600 ? ' in-columns' : ''}` }
}
