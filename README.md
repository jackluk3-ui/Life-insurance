# 保費融資建議書工具

把保險公司官方保費表（截圖）轉成一份可互動、可列印的 HTML 保費融資建議書。
顧問可即時切換貸款比例（85% / 87.5%）同利息，圖表與逐年回報自動重算。

純前端：開檔案就用，免安裝、免 server。圖表由 Chart.js（CDN）繪製，需連線。

## 檔案結構

```
proposal-template.html     空白模板（複製來做每位客戶）
lib/proposal.js            計算 + 渲染引擎（共用，勿改數據）
lib/proposal.css           樣式（含列印版面）
customers/<name>.html      每位客戶一份，只有 PROPOSAL_DATA 不同
```

## 使用方法

1. 用瀏覽器（Chrome / Edge）開 `customers/` 內的客戶檔案。
2. 上方「融資參數」選貸款比例、輸入每年利息 → 摘要、圖表、明細即時更新。
3. 按「列印 / 儲存 PDF」→ 列印對話框選「另存為 PDF」。參數列與按鈕不會列印。

## 計算邏輯

- 貸款額 `L = 首日退保價值 × 貸款比例`
- 首期自付 `首期 = 第一年累計保費 − L`
- 每年：退保價值/身故賠償 = 保證 + 非保證；還款後 = 該值 − L；
  累計利息 = 每年利息 × 年度；累計自付 = 首期 + 累計利息；
  淨回報 = 還款後退保價值 − 累計自付；回報率 = 淨回報 / 首期。

## 新增一位客戶（給 Claude 的 SOP）

當用戶上傳一張新的保費表截圖：

1. 從圖中讀出 header（產品名、被保人、性別、年齡、核保類別、基本保額、首日退保價值）。
2. 逐年讀出六個數字：`yearLabel`、`cumulativePremium`、`svA`(保證退保價值)、
   `svB`(非保證退保價值)、`dbA`(保證身故賠償)、`dbB`(非保證身故賠償)。
3. 問用戶客戶英文檔名。
4. 複製 `proposal-template.html` 到 `customers/<name>.html`，
   並把路徑由 `lib/...` 改成 `../lib/...`。
5. 用實際數字替換 `window.PROPOSAL_DATA`。
6. commit 並 push 到 `claude/peaceful-darwin-5XlQw`，提醒用戶 pull。
