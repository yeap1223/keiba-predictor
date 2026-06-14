import { Router, Request, Response } from 'express';
import { exportToCsv, exportToJson } from '../utils/fileExporter';
import { Product } from '../types';

export const exportRouter = Router();

exportRouter.post('/csv', (req: Request, res: Response) => {
  const { products } = req.body as { products: Product[] };

  if (!Array.isArray(products) || products.length === 0) {
    return res.status(400).json({ success: false, error: '商品データがありません' });
  }

  try {
    const filepath = exportToCsv(products);
    console.log(`[Export] CSV保存: ${filepath}`);
    return res.json({ success: true, filepath });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'CSV保存に失敗しました';
    console.error('[Export] CSV保存エラー:', message);
    return res.status(500).json({ success: false, error: message });
  }
});

exportRouter.post('/json', (req: Request, res: Response) => {
  const { products } = req.body as { products: Product[] };

  if (!Array.isArray(products) || products.length === 0) {
    return res.status(400).json({ success: false, error: '商品データがありません' });
  }

  try {
    const filepath = exportToJson(products);
    console.log(`[Export] JSON保存: ${filepath}`);
    return res.json({ success: true, filepath });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'JSON保存に失敗しました';
    console.error('[Export] JSON保存エラー:', message);
    return res.status(500).json({ success: false, error: message });
  }
});
