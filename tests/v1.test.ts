import { describe, it, expect } from 'bun:test';
import { ContentListParser, parseBlock, type Block } from '../v1.ts';

/* ── Mock data builders ────────────────────────────────────── */

function textBlock(text: string, level?: number, page = 0): Block {
  return {
    type: 'text',
    text,
    text_level: level,
    bbox: [0, 0, 100, 20],
    page_idx: page,
  } as Block;
}

function imageBlock(path: string, caption: string[] = [], page = 0): Block {
  return {
    type: 'image',
    img_path: path,
    image_caption: caption,
    image_footnote: [],
    bbox: [0, 0, 100, 100],
    page_idx: page,
  } as Block;
}

function headerBlock(text: string, page = 0): Block {
  return {
    type: 'header',
    text,
    bbox: [0, 0, 100, 20],
    page_idx: page,
  } as Block;
}

function pageNumberBlock(text: string, page = 0): Block {
  return {
    type: 'page_number',
    text,
    bbox: [0, 0, 50, 20],
    page_idx: page,
  } as Block;
}

function tableBlock(html: string, caption: string[] = [], footnote: string[] = [], page = 0): Block {
  return {
    type: 'table',
    img_path: 'images/table.jpg',
    table_caption: caption,
    table_footnote: footnote,
    table_body: html,
    bbox: [0, 0, 200, 100],
    page_idx: page,
  } as Block;
}

function footerBlock(text: string, page = 0): Block {
  return {
    type: 'footer',
    text,
    bbox: [0, 0, 100, 20],
    page_idx: page,
  } as Block;
}

function chartBlock(path: string, content = '', caption: string[] = [], footnote: string[] = [], page = 0): Block {
  return {
    type: 'chart',
    img_path: path,
    content,
    chart_caption: caption,
    chart_footnote: footnote,
    bbox: [0, 0, 200, 200],
    page_idx: page,
  } as Block;
}

/* ── Tests ─────────────────────────────────────────────────── */

describe('ContentListParser (v1)', () => {
  describe('constructor', () => {
    it('accepts a valid block array', () => {
      const parser = new ContentListParser([]);
      expect(parser).toBeDefined();
    });

    it('throws TypeError when given a non-array', () => {
      expect(() => new ContentListParser(null as any)).toThrow(TypeError);
      expect(() => new ContentListParser(undefined as any)).toThrow(TypeError);
      expect(() => new ContentListParser('string' as any)).toThrow(TypeError);
      expect(() => new ContentListParser(123 as any)).toThrow(TypeError);
      expect(() => new ContentListParser({} as any)).toThrow(TypeError);
    });

    it('includes the type name in the error message', () => {
      expect(() => new ContentListParser(42 as any)).toThrow(/received number/);
    });
  });

  describe('parse()', () => {
    it('returns empty string for empty input', () => {
      const parser = new ContentListParser([]);
      expect(parser.parse()).toBe('');
    });

    it('parses a single text block', () => {
      const parser = new ContentListParser([textBlock('Hello world')]);
      expect(parser.parse()).toBe('Hello world');
    });

    it('joins multiple blocks with double newline', () => {
      const parser = new ContentListParser([
        textBlock('First'),
        textBlock('Second'),
      ]);
      expect(parser.parse()).toBe('First\n\nSecond');
    });

    it('filters out empty blocks', () => {
      const parser = new ContentListParser([
        textBlock('First'),
        textBlock(''),          // empty text
        textBlock('Second'),
      ]);
      expect(parser.parse()).toBe('First\n\nSecond');
    });

    it('parses a full mixed document', () => {
      const parser = new ContentListParser([
        textBlock('Title', 1),
        textBlock('Subtitle', 2),
        textBlock('Body paragraph'),
        imageBlock('img/test.jpg', ['Figure 1']),
        headerBlock('Section Header'),
        pageNumberBlock('1'),
        footerBlock('Footer text'),
      ]);
      const md = parser.parse();
      expect(md).toContain('# Title');
      expect(md).toContain('## Subtitle');
      expect(md).toContain('Body paragraph');
      expect(md).toContain('![Figure 1](img/test.jpg)');
      expect(md).toContain('### Section Header');
      expect(md).toContain('<!-- page 1 -->');
      expect(md).toContain('<!-- footer: Footer text -->');
    });
  });

  describe('parseBlock()', () => {
    it('parses plain text', () => {
      expect(parseBlock(textBlock('Hello'))).toBe('Hello');
    });

    it('parses level-1 heading', () => {
      expect(parseBlock(textBlock('Title', 1))).toBe('# Title');
    });

    it('parses level-2 heading', () => {
      expect(parseBlock(textBlock('Subtitle', 2))).toBe('## Subtitle');
    });

    it('parses level-3 heading', () => {
      expect(parseBlock(textBlock('Sub-subtitle', 3))).toBe('### Sub-subtitle');
    });

    it('ignores unknown text levels', () => {
      expect(parseBlock(textBlock('Normal', 99))).toBe('Normal');
    });

    it('returns empty for empty text', () => {
      expect(parseBlock(textBlock(''))).toBe('');
    });

    it('trims whitespace from text', () => {
      expect(parseBlock(textBlock('  padded  '))).toBe('padded');
    });

    it('preserves line breaks', () => {
      expect(parseBlock(textBlock('Line 1\nLine 2'))).toBe('Line 1  \nLine 2');
    });

    it('parses image block', () => {
      const md = parseBlock(imageBlock('img/photo.jpg', ['A photo']));
      expect(md).toBe('![A photo](img/photo.jpg)');
    });

    it('parses image with empty caption', () => {
      const md = parseBlock(imageBlock('img/photo.jpg'));
      expect(md).toBe('![](img/photo.jpg)');
    });

    it('parses header block', () => {
      expect(parseBlock(headerBlock('Intro'))).toBe('### Intro');
    });

    it('parses page number block', () => {
      expect(parseBlock(pageNumberBlock('42'))).toBe('<!-- page 42 -->');
    });

    it('parses footer block', () => {
      expect(parseBlock(footerBlock('doc-id'))).toBe('<!-- footer: doc-id -->');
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

    it('handles malformed table HTML gracefully', () => {
      const md = parseBlock(tableBlock('not-html'));
      expect(md).toBe('');
    });

    it('handles empty table', () => {
      const md = parseBlock(tableBlock('<table></table>'));
      expect(md).toBe('');
    });
  });

  describe('parsePages()', () => {
    const blocks: Block[] = [
      textBlock('Page 0 text', undefined, 0),
      textBlock('Page 1 text', undefined, 1),
      textBlock('Page 2 text', undefined, 2),
      textBlock('Page 3 text', undefined, 3),
    ];

    it('returns empty string when no blocks match', () => {
      const parser = new ContentListParser([]);
      expect(parser.parsePages(1)).toBe('');
    });

    it('filters by single page number (1-based)', () => {
      const parser = new ContentListParser(blocks);
      expect(parser.parsePages(1)).toBe('Page 0 text');
      expect(parser.parsePages(2)).toBe('Page 1 text');
      expect(parser.parsePages(4)).toBe('Page 3 text');
    });

    it('filters by array of pages', () => {
      const parser = new ContentListParser(blocks);
      expect(parser.parsePages([1, 3])).toBe('Page 0 text\n\nPage 2 text');
    });

    it('filters by inclusive range', () => {
      const parser = new ContentListParser(blocks);
      expect(parser.parsePages({ start: 2, end: 3 })).toBe(
        'Page 1 text\n\nPage 2 text'
      );
    });

    it('auto-swaps reversed range', () => {
      const parser = new ContentListParser(blocks);
      expect(parser.parsePages({ start: 4, end: 2 })).toBe(
        'Page 1 text\n\nPage 2 text\n\nPage 3 text'
      );
    });

    it('handles single-page range', () => {
      const parser = new ContentListParser(blocks);
      expect(parser.parsePages({ start: 2, end: 2 })).toBe('Page 1 text');
    });
  });

  describe('parsePages() validation', () => {
    it('throws RangeError for page 0', () => {
      const parser = new ContentListParser([]);
      expect(() => parser.parsePages(0)).toThrow(RangeError);
    });

    it('throws RangeError for negative page', () => {
      const parser = new ContentListParser([]);
      expect(() => parser.parsePages(-1)).toThrow(RangeError);
    });

    it('throws RangeError for NaN', () => {
      const parser = new ContentListParser([]);
      expect(() => parser.parsePages(NaN)).toThrow(RangeError);
    });

    it('throws RangeError for non-integer', () => {
      const parser = new ContentListParser([]);
      expect(() => parser.parsePages(1.5)).toThrow(RangeError);
    });

    it('throws RangeError for Infinity', () => {
      const parser = new ContentListParser([]);
      expect(() => parser.parsePages(Infinity)).toThrow(RangeError);
    });

    it('throws for invalid array element', () => {
      const parser = new ContentListParser([]);
      expect(() => parser.parsePages([1, 0])).toThrow(RangeError);
    });

    it('throws for invalid range start', () => {
      const parser = new ContentListParser([]);
      expect(() => parser.parsePages({ start: 0, end: 5 })).toThrow(RangeError);
    });

    it('throws for invalid range end', () => {
      const parser = new ContentListParser([]);
      expect(() => parser.parsePages({ start: 1, end: -1 })).toThrow(RangeError);
    });

    it('throws TypeError for completely invalid filter', () => {
      const parser = new ContentListParser([]);
      expect(() => parser.parsePages('bad' as any)).toThrow(TypeError);
    });
  });
});
