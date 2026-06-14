/**
 * 楽天ROOM投稿アシスタント - フロントエンド
 */

// 取得した商品データを保持
let products = [];

// DOM要素
const fetchBtn = document.getElementById('fetchBtn');
const csvBtn = document.getElementById('csvBtn');
const jsonBtn = document.getElementById('jsonBtn');
const exportButtons = document.getElementById('exportButtons');
const productGrid = document.getElementById('productGrid');
const loadingSpinner = document.getElementById('loadingSpinner');
const statusMessage = document.getElementById('statusMessage');
const toastContainer = document.getElementById('toastContainer');

// =====================
// 初期化
// =====================
fetchBtn.addEventListener('click', fetchProducts);
csvBtn.addEventListener('click', exportCsv);
jsonBtn.addEventListener('click', exportJson);

// =====================
// 商品取得
// =====================
async function fetchProducts() {
  setLoading(true);
  clearStatus();
  productGrid.innerHTML = '';
  exportButtons.style.display = 'none';

  try {
    const res = await fetch('/api/products/fetch');
    const data = await res.json();

    if (!data.success) {
      showStatus('error', `⚠️ ${data.error ?? '商品取得に失敗しました'}`);
      return;
    }

    products = data.products;
    renderProducts(products);
    exportButtons.style.display = 'flex';
    showStatus('success', `✅ ${products.length}件の商品を取得しました！`);
  } catch (err) {
    showStatus('error', `⚠️ ネットワークエラーが発生しました。サーバーが起動しているか確認してください。\n詳細: ${err.message}`);
  } finally {
    setLoading(false);
  }
}

// =====================
// 商品カードのレンダリング
// =====================
function renderProducts(productList) {
  productGrid.innerHTML = '';

  productList.forEach((product, idx) => {
    const card = createProductCard(product, idx);
    productGrid.appendChild(card);
  });
}

function createProductCard(product, idx) {
  const card = document.createElement('div');
  card.className = 'product-card';
  card.dataset.idx = idx;

  const imageUrl = product.imageUrl || 'https://via.placeholder.com/300x200?text=No+Image';
  const hashtagsHtml = product.hashtags
    .map((tag) => `<span class="hashtag">${escapeHtml(tag)}</span>`)
    .join('');

  card.innerHTML = `
    <div class="card-image-wrapper">
      <img
        class="card-image"
        src="${escapeHtml(imageUrl)}"
        alt="${escapeHtml(product.title)}"
        loading="lazy"
        onerror="this.src='https://via.placeholder.com/300x200?text=No+Image'"
      />
      <span class="card-rank-badge">🏆 ${product.rank}位</span>
      <span class="card-genre-badge">${escapeHtml(product.genreLabel)}</span>
    </div>
    <div class="card-body">
      <h2 class="card-title">${escapeHtml(product.title)}</h2>
      <div class="post-text-box" id="postText-${idx}">${escapeHtml(product.postText)}</div>
      <div class="hashtags-box" id="hashtags-${idx}">${hashtagsHtml}</div>
    </div>
    <div class="card-actions">
      <button class="btn btn-sm btn-copy" onclick="copyPost(${idx}, this)">
        📋 投稿文をコピー
      </button>
      <button class="btn btn-sm btn-open" onclick="openProduct('${escapeHtml(product.url)}')">
        🛒 楽天市場を開く
      </button>
      <button class="btn btn-sm btn-regen" onclick="regeneratePost(${idx}, this)">
        🔄 投稿文を再生成
      </button>
    </div>
  `;

  return card;
}

// =====================
// クリップボードコピー
// =====================
async function copyPost(idx, btn) {
  const postTextEl = document.getElementById(`postText-${idx}`);
  const hashtagsEl = document.getElementById(`hashtags-${idx}`);

  const postText = postTextEl.textContent.trim();
  const hashtags = Array.from(hashtagsEl.querySelectorAll('.hashtag'))
    .map((el) => el.textContent.trim())
    .join(' ');

  const fullText = `${postText}\n\n${hashtags}`;

  try {
    await navigator.clipboard.writeText(fullText);
    btn.textContent = '✅ コピーしました';
    btn.classList.add('copied');
    showToast('コピーしました！', 'success');
    setTimeout(() => {
      btn.textContent = '📋 投稿文をコピー';
      btn.classList.remove('copied');
    }, 2500);
  } catch {
    // フォールバック
    const ta = document.createElement('textarea');
    ta.value = fullText;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    document.execCommand('copy');
    document.body.removeChild(ta);

    btn.textContent = '✅ コピーしました';
    btn.classList.add('copied');
    showToast('コピーしました！', 'success');
    setTimeout(() => {
      btn.textContent = '📋 投稿文をコピー';
      btn.classList.remove('copied');
    }, 2500);
  }
}

// =====================
// 楽天市場を開く
// =====================
function openProduct(url) {
  window.open(url, '_blank', 'noopener,noreferrer');
}

// =====================
// 投稿文を再生成
// =====================
async function regeneratePost(idx, btn) {
  const product = products[idx];
  if (!product) return;

  const originalText = btn.textContent;
  btn.textContent = '⏳ 生成中...';
  btn.disabled = true;

  try {
    const res = await fetch('/api/products/regenerate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        title: product.title,
        genre: product.genre,
        genreLabel: product.genreLabel,
      }),
    });

    const data = await res.json();
    if (!data.success) {
      showToast('再生成に失敗しました', 'error');
      return;
    }

    // 表示を更新
    document.getElementById(`postText-${idx}`).textContent = data.postText;
    const hashtagsEl = document.getElementById(`hashtags-${idx}`);
    hashtagsEl.innerHTML = data.hashtags
      .map((tag) => `<span class="hashtag">${escapeHtml(tag)}</span>`)
      .join('');

    // ローカルデータも更新（エクスポート用）
    products[idx].postText = data.postText;
    products[idx].hashtags = data.hashtags;

    showToast('投稿文を再生成しました✨', 'success');
  } catch (err) {
    showToast(`再生成エラー: ${err.message}`, 'error');
  } finally {
    btn.textContent = originalText;
    btn.disabled = false;
  }
}

// =====================
// CSV出力
// =====================
async function exportCsv() {
  if (products.length === 0) {
    showToast('先に商品を取得してください', 'error');
    return;
  }

  try {
    const res = await fetch('/api/export/csv', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ products }),
    });

    const data = await res.json();
    if (!data.success) {
      showToast(`CSV保存に失敗しました: ${data.error}`, 'error');
      return;
    }

    showToast(`✅ CSV保存しました！\n保存先: ${data.filepath}`, 'success');
    showStatus('success', `📄 CSVファイルを保存しました。\n保存先: ${data.filepath}`);
  } catch (err) {
    showToast(`CSV保存エラー: ${err.message}`, 'error');
  }
}

// =====================
// JSON出力
// =====================
async function exportJson() {
  if (products.length === 0) {
    showToast('先に商品を取得してください', 'error');
    return;
  }

  try {
    const res = await fetch('/api/export/json', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ products }),
    });

    const data = await res.json();
    if (!data.success) {
      showToast(`JSON保存に失敗しました: ${data.error}`, 'error');
      return;
    }

    showToast(`✅ JSON保存しました！`, 'success');
    showStatus('success', `📦 JSONファイルを保存しました。\n保存先: ${data.filepath}`);
  } catch (err) {
    showToast(`JSON保存エラー: ${err.message}`, 'error');
  }
}

// =====================
// UI ユーティリティ
// =====================
function setLoading(isLoading) {
  loadingSpinner.style.display = isLoading ? 'block' : 'none';
  fetchBtn.disabled = isLoading;
  fetchBtn.textContent = isLoading ? '⏳ 取得中...' : '🛒 人気商品を取得';
}

function showStatus(type, message) {
  statusMessage.className = `status-message ${type}`;
  statusMessage.textContent = message;
  statusMessage.style.display = 'block';
}

function clearStatus() {
  statusMessage.style.display = 'none';
  statusMessage.textContent = '';
}

function showToast(message, type = 'success') {
  const toast = document.createElement('div');
  toast.className = `toast ${type}`;
  toast.textContent = message;
  toastContainer.appendChild(toast);

  setTimeout(() => {
    toast.remove();
  }, 2600);
}

function escapeHtml(str) {
  if (!str) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}
