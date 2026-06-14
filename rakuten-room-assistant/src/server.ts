import express from 'express';
import path from 'path';
import { productsRouter } from './routes/products';
import { exportRouter } from './routes/export';
import { closeBrowser } from './scraper/rakutenScraper';

const app = express();
const PORT = process.env.PORT ? parseInt(process.env.PORT, 10) : 3000;

// ミドルウェア
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true }));

// 静的ファイル配信
app.use(express.static(path.resolve(__dirname, '..', 'public')));

// APIルート
app.use('/api/products', productsRouter);
app.use('/api/export', exportRouter);

// フォールバック: すべてのGETはindex.htmlへ
app.get('*', (_req, res) => {
  res.sendFile(path.resolve(__dirname, '..', 'public', 'index.html'));
});

const server = app.listen(PORT, () => {
  console.log('');
  console.log('========================================');
  console.log('  楽天ROOM投稿アシスタント 起動しました ');
  console.log('========================================');
  console.log(`  ブラウザで以下のURLを開いてください:`);
  console.log(`  http://localhost:${PORT}`);
  console.log('========================================');
  console.log('');
});

// 終了時にブラウザを閉じる
process.on('SIGINT', async () => {
  console.log('\nサーバーを停止しています...');
  await closeBrowser();
  server.close(() => {
    console.log('停止しました。');
    process.exit(0);
  });
});

process.on('SIGTERM', async () => {
  await closeBrowser();
  server.close(() => process.exit(0));
});
