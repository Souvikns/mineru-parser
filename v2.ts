/* ── Types ─────────────────────────────────────────────────── */

export interface BaseBlock {
  type: string;
  bbox: [number, number, number, number];
}

export interface TextItem {
  type: 'text';
  content: string;
}

export interface EquationInlineItem {
  type: 'equation_inline';
  content: string;
}

export type InlineItem = TextItem | EquationInlineItem;

/* ── Block types ───────────────────────────────────────────── */

export interface TitleBlock extends BaseBlock {
  type: 'title';
  content: {
    title_content: InlineItem[];
    level: number;
  };
}

export interface ParagraphBlock extends BaseBlock {
  type: 'paragraph';
  content: {
    paragraph_content: InlineItem[];
  };
}

export interface ImageBlock extends BaseBlock {
  type: 'image';
  content: {
    image_source: { path: string };
    image_caption: string[];
    image_footnote: string[];
  };
}

export interface PageHeaderBlock extends BaseBlock {
  type: 'page_header';
  content: {
    page_header_content: InlineItem[];
  };
}

export interface PageNumberBlock extends BaseBlock {
  type: 'page_number';
  content: {
    page_number_content: InlineItem[];
  };
}

export interface PageFooterBlock extends BaseBlock {
  type: 'page_footer';
  content: {
    page_footer_content: InlineItem[];
  };
}

export interface TableBlock extends BaseBlock {
  type: 'table';
  content: {
    image_source: { path: string };
    table_caption: string[];
    table_footnote: string[];
    html: string;
  };
}

export interface ChartBlock extends BaseBlock {
  type: 'chart';
  content: {
    image_source: { path: string };
    content: string;
    chart_caption: string[];
    chart_footnote: string[];
  };
}

export interface IndexItem {
  item_type: string;
  item_content: InlineItem[];
}

export interface IndexBlock extends BaseBlock {
  type: 'index';
  content: {
    list_type: string;
    list_items: IndexItem[];
  };
}

export interface ListItem {
  item_type: string;
  item_content: InlineItem[];
}

export interface ListBlock extends BaseBlock {
  type: 'list';
  content: {
    list_type: string;
    attribute: string;
    list_items: ListItem[];
  };
}

export type Block =
  | TitleBlock
  | ParagraphBlock
  | ImageBlock
  | PageHeaderBlock
  | PageNumberBlock
  | PageFooterBlock
  | TableBlock
  | ChartBlock
  | IndexBlock
  | ListBlock;

/* ── Parser ────────────────────────────────────────────────── */

export type PageFilter = number | number[] | { start: number; end: number };

export class ContentListParserV2 {
  private pages: Block[][];

  constructor(pages: Block[][]) {
    if (!Array.isArray(pages)) {
      throw new TypeError(
        `ContentListParserV2 constructor expected an array, received ${typeof pages}`
      );
    }
    this.pages = pages;
  }

  /**
   * Parses the entire document into a single Markdown string.
   */
  parse(): string {
    return this.pages
      .flatMap((pageBlocks) =>
        pageBlocks.map((block) => this.parseBlock(block))
      )
      .filter((md) => md.length > 0)
      .join('\n\n');
  }

  /**
   * Parses only the blocks that belong to the specified page(s).
   * Accepts a single 1-based page number, an array of 1-based page numbers,
   * or an inclusive 1-based range `{ start, end }`.
   * Returns an empty string if no matching blocks are found.
   */
  parsePages(filter: PageFilter): string {
    this.validatePageFilter(filter);
    const allowedPages = this.toPageIndexSet(filter);

    const results: string[] = [];
    for (let i = 0; i < this.pages.length; i++) {
      if (!allowedPages.has(i)) continue;
      for (const block of this.pages[i]!) {
        const md = this.parseBlock(block);
        if (md.length > 0) results.push(md);
      }
    }
    return results.join('\n\n');
  }

  /**
   * Parses a single block into its Markdown representation.
   */
  parseBlock(block: Block): string {
    switch (block.type) {
      case 'title':
        return this.parseTitleBlock(block);
      case 'paragraph':
        return this.parseParagraphBlock(block);
      case 'image':
        return this.parseImageBlock(block);
      case 'page_header':
        return this.parsePageHeaderBlock(block);
      case 'page_number':
        return this.parsePageNumberBlock(block);
      case 'page_footer':
        return this.parsePageFooterBlock(block);
      case 'table':
        return this.parseTableBlock(block);
      case 'chart':
        return this.parseChartBlock(block);
      case 'index':
        return this.parseIndexBlock(block);
      case 'list':
        return this.parseListBlock(block);
      default:
        return '';
    }
  }

  /* ── validation helpers ───────────────────────────────────── */

  private validatePageFilter(filter: PageFilter): void {
    const isInvalid = (n: number) =>
      !Number.isFinite(n) || !Number.isInteger(n) || n < 1;

    if (typeof filter === 'number') {
      if (isInvalid(filter)) {
        throw new RangeError(
          `Page number must be a positive integer, received ${filter}`
        );
      }
      return;
    }

    if (Array.isArray(filter)) {
      const bad = filter.find(isInvalid);
      if (bad !== undefined) {
        throw new RangeError(
          `All page numbers must be positive integers, received ${bad}`
        );
      }
      return;
    }

    if (
      typeof filter !== 'object' ||
      filter === null ||
      !('start' in filter) ||
      !('end' in filter)
    ) {
      throw new TypeError(
        `Page filter must be a number, number[], or { start, end } object`
      );
    }

    if (isInvalid(filter.start) || isInvalid(filter.end)) {
      throw new RangeError(
        `Page range bounds must be positive integers, received ${filter.start}–${filter.end}`
      );
    }
  }

  /* ── page filter helper ───────────────────────────────────── */

  private toPageIndexSet(filter: PageFilter): Set<number> {
    if (typeof filter === 'number') {
      return new Set([filter - 1]);
    }

    if (Array.isArray(filter)) {
      return new Set(filter.map((p) => p - 1));
    }

    let start = filter.start;
    let end = filter.end;

    if (start > end) {
      [start, end] = [end, start];
    }

    const pages = new Set<number>();
    for (let p = start; p <= end; p++) {
      pages.add(p - 1);
    }
    return pages;
  }

  /* ── inline content helper ────────────────────────────────── */

  private parseInlineItems(items: InlineItem[]): string {
    return items
      .map((item) => {
        if (item.type === 'text') return item.content;
        if (item.type === 'equation_inline') return `$${item.content}$`;
        return '';
      })
      .join('');
  }

  /* ── individual block parsers ─────────────────────────────── */

  private parseTitleBlock(block: TitleBlock): string {
    const text = this.parseInlineItems(block.content.title_content).trim();
    if (!text) return '';

    const level = block.content.level;
    const prefix =
      level === 1 ? '# ' : level === 2 ? '## ' : level === 3 ? '### ' : '';

    return prefix + text.replace(/\n/g, '  \n');
  }

  private parseParagraphBlock(block: ParagraphBlock): string {
    return this.parseInlineItems(block.content.paragraph_content)
      .trim()
      .replace(/\n/g, '  \n');
  }

  private parseImageBlock(block: ImageBlock): string {
    const caption = block.content.image_caption.join(' ').trim();
    return `![${caption}](${block.content.image_source.path})`;
  }

  private parsePageHeaderBlock(block: PageHeaderBlock): string {
    return `### ${this.parseInlineItems(block.content.page_header_content).trim()}`;
  }

  private parsePageNumberBlock(block: PageNumberBlock): string {
    const text = this.parseInlineItems(block.content.page_number_content).trim();
    return `<!-- page ${text} -->`;
  }

  private parsePageFooterBlock(block: PageFooterBlock): string {
    const text = this.parseInlineItems(block.content.page_footer_content).trim();
    return `<!-- footer: ${text} -->`;
  }

  private parseTableBlock(block: TableBlock): string {
    let md = this.htmlTableToMarkdown(block.content.html);

    const caption = block.content.table_caption.join(' ').trim();
    if (caption) {
      md = `**${caption}**\n\n${md}`;
    }

    const footnote = block.content.table_footnote.join(' ').trim();
    if (footnote) {
      md += `\n\n*${footnote}*`;
    }

    return md;
  }

  private parseChartBlock(block: ChartBlock): string {
    const caption = block.content.chart_caption.join(' ').trim();
    let md = `![${caption}](${block.content.image_source.path})`;

    if (block.content.content.trim()) {
      md += `\n\n${block.content.content.trim()}`;
    }

    const footnote = block.content.chart_footnote.join(' ').trim();
    if (footnote) {
      md += `\n\n*${footnote}*`;
    }

    return md;
  }

  private parseIndexBlock(block: IndexBlock): string {
    const items = block.content.list_items
      .map((item) => `- ${this.parseInlineItems(item.item_content).trim()}`)
      .filter((line) => line.length > '- '.length);
    return items.join('\n');
  }

  private parseListBlock(block: ListBlock): string {
    const isOrdered = block.content.attribute === 'ordered';
    const items = block.content.list_items.map((item, idx) => {
      const text = this.parseInlineItems(item.item_content).trim();
      const prefix = isOrdered ? `${idx + 1}. ` : '- ';
      return prefix + text;
    });
    return items.join('\n');
  }

  /* ── HTML table → Markdown ────────────────────────────────── */

  private htmlTableToMarkdown(html: string): string {
    const rowMatches = html.match(/<tr[\s\S]*?<\/tr>/gi) ?? [];

    const rows: string[][] = [];

    for (const rowHtml of rowMatches) {
      const cellMatches = rowHtml.match(/<t[dh][^>]*>[\s\S]*?<\/t[dh]>/gi) ?? [];
      const cells = cellMatches.map((cell) => {
        let content = cell.replace(/<t[dh][^>]*>/i, '');
        content = content.replace(/<\/t[dh]>/i, '');
        content = content.replace(/<[^>]+>/g, '');
        return content.replace(/\s+/g, ' ').trim();
      });
      rows.push(cells);
    }

    if (rows.length === 0) return '';

    const maxCols = Math.max(...rows.map((r) => r.length));

    const paddedRows = rows.map((cells) => {
      while (cells.length < maxCols) cells.push('');
      return cells;
    });

    const lines: string[] = [];
    lines.push('| ' + paddedRows[0]!.join(' | ') + ' |');
    lines.push('|' + ' --- |'.repeat(maxCols));

    for (let i = 1; i < paddedRows.length; i++) {
      lines.push('| ' + paddedRows[i]!.join(' | ') + ' |');
    }

    return lines.join('\n');
  }
}

/**
 * Stand-alone helper that parses a single block without instantiating the class.
 */
export function parseBlock(block: Block): string {
  const parser = new ContentListParserV2([]);
  return parser.parseBlock(block);
}
