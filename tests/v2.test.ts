import { describe, it, expect } from 'bun:test';
import { ContentListParserV2, parseBlock, type Block } from '../v2.ts';

/* ── Mock data builders ────────────────────────────────────── */

function titleBlock(text: string, level = 1): Block {
  return {
    type: 'title',
    content: {
      title_content: [{ type: 'text', content: text }],
      level,
    },
    bbox: [0, 0, 100, 20],
  } as Block;
}

function paragraphBlock(text: string): Block {
  return {
    type: 'paragraph',
    content: {
      paragraph_content: [{ type: 'text', content: text }],
    },
    bbox: [0, 0, 100, 20],
  } as Block;
}

function imageBlock(path: string, caption: string[] = []): Block {
  return {
    type: 'image',
    content: {
      image_source: { path },
      image_caption: caption,
      image_footnote: [],
    },
    bbox: [0, 0, 100, 100],
  } as Block;
}

function pageHeaderBlock(text: string): Block {
  return {
    type: 'page_header',
    content: {
      page_header_content: [{ type: 'text', content: text }],
    },
    bbox: [0, 0, 100, 20],
  } as Block;
}

function pageNumberBlock(text: string): Block {
  return {
    type: 'page_number',
    content: {
      page_number_content: [{ type: 'text', content: text }],
    },
    bbox: [0, 0, 50, 20],
  } as Block;
}

function pageFooterBlock(text: string): Block {
  return {
    type: 'page_footer',
    content: {
      page_footer_content: [{ type: 'text', content: text }],
    },
    bbox: [0, 0, 100, 20],
  } as Block;
}

function tableBlock(html: string, caption: string[] = [], footnote: string[] = []): Block {
  return {
    type: 'table',
    content: {
      image_source: { path: 'images/table.jpg' },
      table_caption: caption,
      table_footnote: footnote,
      html,
    },
    bbox: [0, 0, 200, 100],
  } as Block;
}

function chartBlock(path: string, content = '', caption: string[] = [], footnote: string[] = []): Block {
  return {
    type: 'chart',
    content: {
      image_source: { path },
      content,
      chart_caption: caption,
      chart_footnote: footnote,
    },
    bbox: [0, 0, 200, 200],
  } as Block;
}

function indexBlock(items: string[]): Block {
  return {
    type: 'index',
    content: {
      list_type: 'text_list',
      list_items: items.map((text) => ({
        item_type: 'text',
        item_content: [{ type: 'text', content: text }],
      })),
    },
    bbox: [0, 0, 100, 50],
  } as Block;
}

function listBlock(items: string[], ordered = false): Block {
  return {
    type: 'list',
    content: {
      list_type: 'text_list',
      attribute: ordered ? 'ordered' : 'unordered',
      list_items: items.map((text) => ({
        item_type: 'text',
        item_content: [{ type: 'text', content: text }],
      })),
    },
    bbox: [0, 0, 100, 50],
  } as Block;
}

function equationInlineBlock(latex: string): Block {
  return {
    type: 'paragraph',
    content: {
      paragraph_content: [{ type: 'equation_inline', content: latex }],
    },
    bbox: [0, 0, 100, 20],
  } as Block;
}

function mixedInlineBlock(): Block {
  return {
    type: 'paragraph',
    content: {
      paragraph_content: [
        { type: 'text', content: 'The value is ' },
        { type: 'equation_inline', content: 'x^2' },
        { type: 'text', content: ' and more.' },
      ],
    },
    bbox: [0, 0, 100, 20],
  } as Block;
}

/* ── Tests ─────────────────────────────────────────────────── */

describe('ContentListParserV2', () => {
  describe('constructor', () => {
    it('accepts a valid pages array', () => {
      const parser = new ContentListParserV2([]);
      expect(parser).toBeDefined();
    });

    it('throws TypeError when given a non-array', () => {
      expect(() => new ContentListParserV2(null as any)).toThrow(TypeError);
      expect(() => new ContentListParserV2(undefined as any)).toThrow(TypeError);
      expect(() => new ContentListParserV2('string' as any)).toThrow(TypeError);
      expect(() => new ContentListParserV2(123 as any)).toThrow(TypeError);
      expect(() => new ContentListParserV2({} as any)).toThrow(TypeError);
    });
  });

  describe('parse()', () => {
    it('returns empty string for empty input', () => {
      const parser = new ContentListParserV2([]);
      expect(parser.parse()).toBe('');
    });

    it('returns empty string for empty pages', () => {
      const parser = new ContentListParserV2([[], [], []]);
      expect(parser.parse()).toBe('');
    });

    it('parses a single page with one block', () => {
      const parser = new ContentListParserV2([[paragraphBlock('Hello')]]);
      expect(parser.parse()).toBe('Hello');
    });

    it('flattens multiple pages', () => {
      const parser = new ContentListParserV2([
        [paragraphBlock('Page 1')],
        [paragraphBlock('Page 2')],
      ]);
      expect(parser.parse()).toBe('Page 1\n\nPage 2');
    });

    it('handles mixed multi-block pages', () => {
      const parser = new ContentListParserV2([
        [titleBlock('Title', 1), paragraphBlock('Body')],
        [titleBlock('Next', 2)],
      ]);
      const md = parser.parse();
      expect(md).toContain('# Title');
      expect(md).toContain('Body');
      expect(md).toContain('## Next');
    });

    it('filters out empty results', () => {
      const parser = new ContentListParserV2([
        [paragraphBlock('First'), paragraphBlock(''), paragraphBlock('Second')],
      ]);
      expect(parser.parse()).toBe('First\n\nSecond');
    });
  });

  describe('parseBlock()', () => {
    it('parses title level 1', () => {
      expect(parseBlock(titleBlock('Main Title', 1))).toBe('# Main Title');
    });

    it('parses title level 2', () => {
      expect(parseBlock(titleBlock('Subtitle', 2))).toBe('## Subtitle');
    });

    it('parses title level 3', () => {
      expect(parseBlock(titleBlock('Sub-subtitle', 3))).toBe('### Sub-subtitle');
    });

    it('ignores unknown title levels', () => {
      expect(parseBlock(titleBlock('Normal', 99))).toBe('Normal');
    });

    it('parses paragraph', () => {
      expect(parseBlock(paragraphBlock('Hello world'))).toBe('Hello world');
    });

    it('trims paragraph text', () => {
      expect(parseBlock(paragraphBlock('  padded  '))).toBe('padded');
    });

    it('preserves line breaks in paragraph', () => {
      expect(parseBlock(paragraphBlock('Line 1\nLine 2'))).toBe('Line 1  \nLine 2');
    });

    it('parses empty paragraph', () => {
      expect(parseBlock(paragraphBlock(''))).toBe('');
    });

    it('parses image block', () => {
      const md = parseBlock(imageBlock('img/photo.jpg', ['A photo']));
      expect(md).toBe('![A photo](img/photo.jpg)');
    });

    it('parses image with empty caption', () => {
      const md = parseBlock(imageBlock('img/photo.jpg'));
      expect(md).toBe('![](img/photo.jpg)');
    });

    it('parses page_header', () => {
      expect(parseBlock(pageHeaderBlock('Introduction'))).toBe('### Introduction');
    });

    it('parses page_number', () => {
      expect(parseBlock(pageNumberBlock('42'))).toBe('<!-- page 42 -->');
    });

    it('parses page_footer', () => {
      expect(parseBlock(pageFooterBlock('doc-id'))).toBe('<!-- footer: doc-id -->');
    });

    it('parses table block', () => {
      const html = '<table><tr><td>A</td><td>B</td></tr><tr><td>1</td><td>2</td></tr></table>';
      const md = parseBlock(tableBlock(html));
      expect(md).toContain('| A | B |');
      expect(md).toContain('| --- | --- |');
      expect(md).toContain('| 1 | 2 |');
    });

    it('parses table with caption and footnote', () => {
      const html = '<table><tr><td>X</td></tr></table>';
      const md = parseBlock(tableBlock(html, ['Table 1'], ['Source']));
      expect(md).toContain('**Table 1**');
      expect(md).toContain('*Source*');
    });

    it('handles empty table', () => {
      const md = parseBlock(tableBlock('<table></table>'));
      expect(md).toBe('');
    });

    it('parses chart block', () => {
      const md = parseBlock(chartBlock('img/chart.png', 'Chart data', ['Sales']));
      expect(md).toContain('![Sales](img/chart.png)');
      expect(md).toContain('Chart data');
    });

    it('parses chart without extra content', () => {
      const md = parseBlock(chartBlock('img/chart.png'));
      expect(md).toBe('![](img/chart.png)');
    });

    it('parses chart with footnote', () => {
      const md = parseBlock(chartBlock('img/chart.png', '', [], ['* Note']));
      expect(md).toContain('* Note*');
    });

    it('parses index block as bullet list', () => {
      const md = parseBlock(indexBlock(['Item A', 'Item B', 'Item C']));
      expect(md).toBe('- Item A\n- Item B\n- Item C');
    });

    it('parses unordered list', () => {
      const md = parseBlock(listBlock(['One', 'Two'], false));
      expect(md).toBe('- One\n- Two');
    });

    it('parses ordered list', () => {
      const md = parseBlock(listBlock(['First', 'Second'], true));
      expect(md).toBe('1. First\n2. Second');
    });

    it('parses equation inline', () => {
      const md = parseBlock(equationInlineBlock('x^2'));
      expect(md).toBe('$x^2$');
    });

    it('parses mixed inline items', () => {
      const md = parseBlock(mixedInlineBlock());
      expect(md).toBe('The value is $x^2$ and more.');
    });
  });

  describe('parsePages()', () => {
    const pages: Block[][] = [
      [paragraphBlock('Page 1 content')],
      [paragraphBlock('Page 2 content')],
      [paragraphBlock('Page 3 content')],
      [paragraphBlock('Page 4 content')],
    ];

    it('returns empty string when no pages match', () => {
      const parser = new ContentListParserV2([]);
      expect(parser.parsePages(1)).toBe('');
    });

    it('filters by single page number (1-based)', () => {
      const parser = new ContentListParserV2(pages);
      expect(parser.parsePages(1)).toBe('Page 1 content');
      expect(parser.parsePages(2)).toBe('Page 2 content');
      expect(parser.parsePages(4)).toBe('Page 4 content');
    });

    it('filters by array of pages', () => {
      const parser = new ContentListParserV2(pages);
      expect(parser.parsePages([1, 3])).toBe('Page 1 content\n\nPage 3 content');
    });

    it('filters by inclusive range', () => {
      const parser = new ContentListParserV2(pages);
      expect(parser.parsePages({ start: 2, end: 3 })).toBe(
        'Page 2 content\n\nPage 3 content'
      );
    });

    it('auto-swaps reversed range', () => {
      const parser = new ContentListParserV2(pages);
      expect(parser.parsePages({ start: 4, end: 2 })).toBe(
        'Page 2 content\n\nPage 3 content\n\nPage 4 content'
      );
    });

    it('handles single-page range', () => {
      const parser = new ContentListParserV2(pages);
      expect(parser.parsePages({ start: 2, end: 2 })).toBe('Page 2 content');
    });
  });

  describe('parsePages() validation', () => {
    it('throws RangeError for page 0', () => {
      const parser = new ContentListParserV2([]);
      expect(() => parser.parsePages(0)).toThrow(RangeError);
    });

    it('throws RangeError for negative page', () => {
      const parser = new ContentListParserV2([]);
      expect(() => parser.parsePages(-1)).toThrow(RangeError);
    });

    it('throws RangeError for NaN', () => {
      const parser = new ContentListParserV2([]);
      expect(() => parser.parsePages(NaN)).toThrow(RangeError);
    });

    it('throws RangeError for non-integer', () => {
      const parser = new ContentListParserV2([]);
      expect(() => parser.parsePages(1.5)).toThrow(RangeError);
    });

    it('throws RangeError for Infinity', () => {
      const parser = new ContentListParserV2([]);
      expect(() => parser.parsePages(Infinity)).toThrow(RangeError);
    });

    it('throws for invalid array element', () => {
      const parser = new ContentListParserV2([]);
      expect(() => parser.parsePages([1, 0])).toThrow(RangeError);
    });

    it('throws for invalid range start', () => {
      const parser = new ContentListParserV2([]);
      expect(() => parser.parsePages({ start: 0, end: 5 })).toThrow(RangeError);
    });

    it('throws for invalid range end', () => {
      const parser = new ContentListParserV2([]);
      expect(() => parser.parsePages({ start: 1, end: -1 })).toThrow(RangeError);
    });

    it('throws TypeError for completely invalid filter', () => {
      const parser = new ContentListParserV2([]);
      expect(() => parser.parsePages('bad' as any)).toThrow(TypeError);
    });
  });
});
