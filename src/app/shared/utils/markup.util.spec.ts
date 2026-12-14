import { stripTags } from './markup.util';

describe('stripTags', () => {
  it('removes inline HTML tags without adding spaces', () => {
    expect(stripTags('Detection of H<sub>2</sub>O in <i>vivo</i>')).toBe('Detection of H2O in vivo');
  });

  it('removes tags with attributes and self-closing tags', () => {
    expect(stripTags('<span class="x">Deep</span> learning<br/>models')).toBe('Deep learning models');
  });

  it('turns block-level JATS tags into word breaks', () => {
    expect(stripTags('<jats:title>Abstract</jats:title><jats:p>Large models</jats:p>')).toBe(
      'Abstract Large models',
    );
  });

  it('removes inline JATS tags', () => {
    expect(stripTags('the <jats:italic>in vitro</jats:italic> case')).toBe('the in vitro case');
  });

  it('decodes common entities', () => {
    expect(stripTags('Q&amp;A &lt;3 &quot;RAG&quot; &#39;x&#39; &#x2014; end')).toBe(`Q&A <3 "RAG" 'x' — end`);
  });

  it('keeps text that only looks like a comparison', () => {
    expect(stripTags('p < 0.05 and a<b')).toBe('p < 0.05 and a<b');
  });

  it('returns an empty string for empty input', () => {
    expect(stripTags(null)).toBe('');
    expect(stripTags(undefined)).toBe('');
    expect(stripTags('')).toBe('');
  });
});
