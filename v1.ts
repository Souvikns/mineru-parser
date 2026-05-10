/* ── Types ─────────────────────────────────────────────────── */

export interface BaseBlock {
  type: string;
  bbox: [number, number, number, number];
  page_idx: number;
}

export interface TextBlock extends BaseBlock {
  type: 'text';
  text: string;
  text_level?: number;
}

export interface ImageBlock extends BaseBlock {
  type: 'image';
  img_path: string;
  image_caption: string[];
  image_footnote: string[];
}

export interface HeaderBlock extends BaseBlock {
  type: 'header';
  text: string;
}

export interface PageNumberBlock extends BaseBlock {
  type: 'page_number';
  text: string;
}

export interface TableBlock extends BaseBlock {
  type: 'table';
  img_path: string;
  table_caption: string[];
  table_footnote: string[];
  table_body: string;
}

export interface FooterBlock extends BaseBlock {
  type: 'footer';
  text: string;
}

export interface ChartBlock extends BaseBlock {
  type: 'chart';
  img_path: string;
  content: string;
  chart_caption: string[];
  chart_footnote: string[];
}

export type Block =
  | TextBlock
  | ImageBlock
  | HeaderBlock
  | PageNumberBlock
  | TableBlock
  | FooterBlock
  | ChartBlock;

/* ── Parser ────────────────────────────────────────────────── */

export type PageFilter = number | number[] | { start: number; end: number };

export class ContentListParser {
  private contentList: Block[];

  constructor(contentList: Block[]) {
    if (!Array.isArray(contentList)) {
      throw new TypeError(
        `ContentListParser constructor expected an array, received ${typeof contentList}`
      );
    }
    this.contentList = contentList;
  }

  /**
   * Parses the entire content list into a single Markdown string.
   */
  parse(): string {
    return this.contentList
      .map((block) => this.parseBlock(block))
      .filter((md) => md.length > 0)
      .join('\n\n');
  }

  /**
   * Parses only the blocks that belong to the specified page(s).
   * Accepts a single 1-based page number, an array of 1-based page numbers,
   * or an inclusive 1-based range `{ start, end }`.
   * Invalid page numbers are silently ignored.
   * Returns an empty string if no matching blocks are found.
   */
  parsePages(filter: PageFilter): string {
    this.validatePageFilter(filter);
    const allowedPages = this.toPageIndexSet(filter);

    return this.contentList
      .filter((block) => allowedPages.has(block.page_idx))
      .map((block) => this.parseBlock(block))
      .filter((md) => md.length > 0)
      .join('\n\n');
  }

  /**
   * Parses a single block into its Markdown representation.
   */
  parseBlock(block: Block): string {
    switch (block.type) {
      case 'text':
        return this.parseTextBlock(block);
      case 'image':
        return this.parseImageBlock(block);
      case 'header':
        return this.parseHeaderBlock(block);
      case 'page_number':
        return this.parsePageNumberBlock(block);
      case 'table':
        return this.parseTableBlock(block);
      case 'footer':
        return this.parseFooterBlock(block);
      case 'chart':
        return this.parseChartBlock(block);
      default:
        console.warn(
          `[ContentListParser] Unknown block type: ${(block as any).type}`
        );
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

  /* ── individual block parsers ─────────────────────────────── */

  private parseTextBlock(block: TextBlock): string {
    if (typeof block.text !== 'string') {
      console.warn('[ContentListParser] TextBlock missing "text" property');
      return '';
    }

    const text = block.text.trim();
    if (!text) return '';

    const level = block.text_level;
    const prefix =
      level === 1 ? '# ' : level === 2 ? '## ' : level === 3 ? '### ' : '';

    // Preserve explicit line breaks in the text as markdown line breaks
    return prefix + text.replace(/\n/g, '  \n');
  }

  private parseImageBlock(block: ImageBlock): string {
    const caption = block.image_caption.join(' ').trim();
    return `![${caption}](${block.img_path})`;
  }

  private parseHeaderBlock(block: HeaderBlock): string {
    return `### ${block.text.trim()}`;
  }

  private parsePageNumberBlock(block: PageNumberBlock): string {
    // Page numbers are usually layout metadata; emit as an HTML comment
    return `<!-- page ${block.text.trim()} -->`;
  }

  private parseTableBlock(block: TableBlock): string {
    if (typeof block.table_body !== 'string') {
      console.warn('[ContentListParser] TableBlock missing "table_body" property');
      return '';
    }

    let md: string;
    try {
      md = this.htmlTableToMarkdown(block.table_body);
    } catch (err) {
      console.warn('[ContentListParser] Failed to parse table HTML:', err);
      return '';
    }

    const caption = block.table_caption.join(' ').trim();
    if (caption) {
      md = `**${caption}**\n\n${md}`;
    }

    const footnote = block.table_footnote.join(' ').trim();
    if (footnote) {
      md += `\n\n*${footnote}*`;
    }

    return md;
  }

  private parseFooterBlock(block: FooterBlock): string {
    return `<!-- footer: ${block.text.trim()} -->`;
  }

  private parseChartBlock(block: ChartBlock): string {
    const caption = block.chart_caption.join(' ').trim();
    let md = `![${caption}](${block.img_path})`;

    if (block.content.trim()) {
      md += `\n\n${block.content.trim()}`;
    }

    const footnote = block.chart_footnote.join(' ').trim();
    if (footnote) {
      md += `\n\n*${footnote}*`;
    }

    return md;
  }

  /* ── HTML table → Markdown ────────────────────────────────── */

  private htmlTableToMarkdown(html: string): string {
    const rowMatches = html.match(/<tr[\s\S]*?<\/tr>/gi) ?? [];

    const rows: string[][] = [];

    for (const rowHtml of rowMatches) {
      const cellMatches = rowHtml.match(/<t[dh][^>]*>[\s\S]*?<\/t[dh]>/gi) ?? [];
      const cells = cellMatches.map((cell) => {
        // Strip opening tag
        let content = cell.replace(/<t[dh][^>]*>/i, '');
        // Strip closing tag
        content = content.replace(/<\/t[dh]>/i, '');
        // Remove any nested HTML tags (e.g. <b>, <i>, <span>)
        content = content.replace(/<[^>]+>/g, '');
        // Collapse whitespace
        return content.replace(/\s+/g, ' ').trim();
      });
      rows.push(cells);
    }

    if (rows.length === 0) return '';

    // Determine the max number of columns so we can pad short rows
    const maxCols = Math.max(...rows.map((r) => r.length));

    const paddedRows = rows.map((cells) => {
      while (cells.length < maxCols) cells.push('');
      return cells;
    });

    const lines: string[] = [];

    // Header row
    lines.push('| ' + paddedRows[0]!.join(' | ') + ' |');

    // Separator
    lines.push('|' + ' --- |'.repeat(maxCols));

    // Body rows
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
  const parser = new ContentListParser([]);
  return parser.parseBlock(block);
}
