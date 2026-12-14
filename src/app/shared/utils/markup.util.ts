/** Block-level tags (HTML and JATS) that separate words, so they become a space. */
const BLOCK_TAG = /<\/?(?:[a-z][\w-]*:)?(?:p|br|div|sec|title|li|ul|ol)\b[^<>]*>/gi;

/** Any other well-formed tag, such as <i>, <sub> or <jats:italic>. Removed without a space. */
const ANY_TAG = /<\/?[a-z][\w:.-]*(?:\s[^<>]*)?\/?>/gi;

const NAMED_ENTITIES: Record<string, string> = {
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
  nbsp: ' ',
};

function decodeEntities(text: string): string {
  return text.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (match, code: string) => {
    if (code[0] === '#') {
      const value = code[1].toLowerCase() === 'x' ? parseInt(code.slice(2), 16) : parseInt(code.slice(1), 10);
      return Number.isFinite(value) && value > 0 && value <= 0x10ffff ? String.fromCodePoint(value) : match;
    }
    return NAMED_ENTITIES[code.toLowerCase()] ?? match;
  });
}

/**
 * Turns OpenAlex text that may contain inline HTML or JATS markup into plain text:
 * removes tags, decodes common entities and collapses whitespace.
 * Text such as "a < b" that is not a well-formed tag is kept.
 */
export function stripTags(text: string | null | undefined): string {
  if (!text) {
    return '';
  }
  const withoutTags = text.replace(BLOCK_TAG, ' ').replace(ANY_TAG, '');
  return decodeEntities(withoutTags).replace(/\s+/g, ' ').trim();
}
