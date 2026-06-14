import fs from 'fs';
import path from 'path';
import { Product, ExportItem } from '../types';

// Node.js の path モジュールでクロスプラットフォーム対応
const EXPORTS_DIR = path.resolve(process.cwd(), 'exports');

function ensureExportsDir(): void {
  if (!fs.existsSync(EXPORTS_DIR)) {
    fs.mkdirSync(EXPORTS_DIR, { recursive: true });
  }
}

function getTimestamp(): string {
  const now = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  return (
    `${now.getFullYear()}${pad(now.getMonth() + 1)}${pad(now.getDate())}` +
    `_${pad(now.getHours())}${pad(now.getMinutes())}${pad(now.getSeconds())}`
  );
}

export function exportToCsv(products: Product[]): string {
  ensureExportsDir();

  const filename = `rakuten_room_${getTimestamp()}.csv`;
  const filepath = path.join(EXPORTS_DIR, filename);

  // BOM付きUTF-8でExcelでも文字化けしないように
  const BOM = '﻿';
  const header = '商品名,URL,投稿文,ハッシュタグ\n';
  const rows = products
    .map((p) => {
      const escape = (s: string) => `"${s.replace(/"/g, '""')}"`;
      return [
        escape(p.title),
        escape(p.url),
        escape(p.postText),
        escape(p.hashtags.join(' ')),
      ].join(',');
    })
    .join('\n');

  fs.writeFileSync(filepath, BOM + header + rows, 'utf8');
  return filepath;
}

export function exportToJson(products: Product[]): string {
  ensureExportsDir();

  const filename = `rakuten_room_${getTimestamp()}.json`;
  const filepath = path.join(EXPORTS_DIR, filename);

  const data: ExportItem[] = products.map((p) => ({
    title: p.title,
    url: p.url,
    postText: p.postText,
    hashtags: p.hashtags,
  }));

  fs.writeFileSync(filepath, JSON.stringify(data, null, 2), 'utf8');
  return filepath;
}
