/**
 * Extract h2 headings from a markdown string.
 * Returns array of { text, slug } objects.
 */
export function extractHeadings(markdown) {
  if (!markdown) return []
  const lines = markdown.split('\n')
  const headings = []

  for (const line of lines) {
    const match = line.match(/^##\s+(.+)$/)
    if (match) {
      const text = match[1].trim()
      const slug = slugify(text)
      headings.push({ text, slug })
    }
  }

  return headings
}

export function slugify(text) {
  return text
    .toLowerCase()
    .replace(/[^\w\s-]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .trim()
}

/**
 * Parse resource entries from the Resources section of the markdown.
 * Looks for lines like: - **Title**: URL — description
 */
export function parseResources(markdown) {
  if (!markdown) return []
  const resourcesMatch = markdown.match(/## 📚 RESOURCES[\s\S]*$/)
  if (!resourcesMatch) return []

  const section = resourcesMatch[0]
  const resources = []
  const lines = section.split('\n')

  for (const line of lines) {
    // Match: - **Title**: description — or variations
    const linkMatch = line.match(/\[([^\]]+)\]\(([^)]+)\)/)
    if (linkMatch) {
      const title = linkMatch[1]
      const url = linkMatch[2]
      // Get text after the link as description
      const afterLink = line.slice(line.indexOf(linkMatch[0]) + linkMatch[0].length)
      const description = afterLink.replace(/^[\s:—–-]+/, '').trim()
      if (title && url) {
        resources.push({ title, url, description })
      }
    }
  }

  return resources
}
