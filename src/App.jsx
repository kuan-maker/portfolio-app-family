import { useState, useRef, useEffect } from "react";
import { PieChart, Pie, Cell, Tooltip, ResponsiveContainer } from "recharts";

// ── 台股初始資料 ─────────────────────────────────────────
const INIT_TW_COST  = 0;
const INIT_TW_ACCS  = { cathay: 0, ctbc: 0 };
const INIT_TW_ACC_LABELS = { cathay:"帳戶一", ctbc:"帳戶二" };
const TW_ACC_KEYS   = ["cathay","ctbc"];
const INIT_TW_HOLD  = [];

// ── 美股初始資料 ─────────────────────────────────────────
const INIT_US_COST  = 0;
const INIT_US_ACCS  = { ib: 0, schwab: 0 };
const INIT_US_ACC_LABELS = { ib:"帳戶一", schwab:"帳戶二" };
const US_ACC_KEYS   = ["ib","schwab"];
const INIT_US_HOLD  = [];

// ── 工具函式 ─────────────────────────────────────────────
const fmt    = n  => Math.round(n).toLocaleString("zh-TW");
const fmtUS  = n  => n.toLocaleString("en-US", { minimumFractionDigits:2, maximumFractionDigits:2 });
const fmtF   = (n, d=2) => Number(n).toFixed(d);
const fmtP   = n  => (n >= 0 ? "+" : "") + fmtF(n) + "%";
const fmtD   = n  => (n >= 0 ? "+" : "") + fmt(n);
const fmtDUS = n  => (n >= 0 ? "+" : "") + fmtUS(Math.abs(n));
const todayStr = () => new Date().toLocaleDateString("zh-TW");
const UP = "#E24B4A", DN = "#1D9E75", NEU = "#888";

const STORAGE_KEY = "portfolio-data";
const storage = {
  get:    ()  => { try { return JSON.parse(localStorage.getItem(STORAGE_KEY)); } catch { return null; } },
  set:    (d) => { try { localStorage.setItem(STORAGE_KEY, JSON.stringify(d)); return true; } catch { return false; } },
  delete: ()  => { try { localStorage.removeItem(STORAGE_KEY); return true; } catch { return false; } },
};

const TW_CAT_COLORS = { "主動型ETF":"#D85A30","市值型ETF":"#D4537E","高股息ETF":"#1D9E75","AI半導體":"#378ADD","其他個股":"#888780","基金":"#7F77DD" };
const US_CAT_COLORS = { "科技股":"#378ADD","ETF":"#1D9E75","成長股":"#D4537E","價值股":"#D85A30","債券ETF":"#7F77DD","其他":"#888780" };

function CatBadge({ cat, color }) {
  return <span style={{ display:"inline-block", fontSize:10, padding:"1px 6px", borderRadius:4, fontWeight:500, background:color+"22", color }}>{cat}</span>;
}

// ── 共用：帳戶現金卡 ─────────────────────────────────────
function AccountCard({ accounts, accLabels, accKeys, onConfirm, summary, currency }) {
  const [editing, setEditing]       = useState(false);
  const [editVals, setEditVals]     = useState({});
  const [editLabels, setEditLabels] = useState({});
  const total = accKeys.reduce((s,k)=>s+(accounts[k]||0), 0);
  const isUSD = currency === "USD";

  const startEdit = () => {
    setEditVals(Object.fromEntries(accKeys.map(k=>[k, String(accounts[k]||0)])));
    setEditLabels(Object.fromEntries(accKeys.map(k=>[k, accLabels[k]||k])));
    setEditing(true);
  };
  const confirm = () => {
    const nextBal = {}, nextLbl = {};
    for (const k of accKeys) {
      const n = parseFloat((editVals[k]||"0").replace(/,/g,""));
      if (isNaN(n)) return;
      nextBal[k] = n;
      nextLbl[k] = (editLabels[k]||k).trim() || k;
    }
    onConfirm(nextBal, nextLbl);
    setEditing(false);
  };

  const editTotal = accKeys.reduce((s,k)=>s+(parseFloat(editVals[k]||0)||0), 0);

  return (
    <div style={{ background:"rgba(0,0,0,0.04)", borderRadius:8, padding:".75rem 1rem" }}>
      <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", marginBottom:6 }}>
        <span style={{ fontSize:12, color:NEU }}>現金帳戶（{isUSD?"USD":"TWD"}）</span>
        {!editing
          ? <button onClick={startEdit} style={{ fontSize:10, padding:"1px 7px" }}>編輯</button>
          : <button onClick={confirm} style={{ fontSize:10, padding:"1px 7px", background:"#1D9E7518", color:DN, border:`0.5px solid ${DN}` }}>確認</button>}
      </div>

      {!editing ? (
        accKeys.map(k => (
          <div key={k} style={{ display:"flex", justifyContent:"space-between", fontSize:12.5, marginBottom:3 }}>
            <span style={{ color:NEU }}>{accLabels[k]||k}</span>
            <span style={{ fontWeight:500 }}>
              {isUSD ? "$"+fmtUS(accounts[k]||0) : "$"+fmt(accounts[k]||0)+" TWD"}
            </span>
          </div>
        ))
      ) : (
        <div style={{ display:"flex", flexDirection:"column", gap:6 }}>
          {accKeys.map(k => (
            <div key={k} style={{ display:"flex", flexDirection:"column", gap:3,
              borderBottom:"0.5px solid rgba(0,0,0,0.06)", paddingBottom:6 }}>
              <div style={{ display:"flex", alignItems:"center", gap:6 }}>
                <span style={{ fontSize:10, color:NEU, minWidth:30 }}>名稱</span>
                <input value={editLabels[k]||""} onChange={e=>setEditLabels(v=>({...v,[k]:e.target.value}))}
                  placeholder="帳戶名稱"
                  style={{ flex:1, fontSize:12.5, padding:"2px 6px", border:"0.5px solid rgba(0,0,0,0.2)",
                    borderRadius:5, background:"transparent", color:"inherit", outline:"none" }}/>
              </div>
              <div style={{ display:"flex", alignItems:"center", gap:6 }}>
                <span style={{ fontSize:10, color:NEU, minWidth:30 }}>餘額</span>
                <input type="number" value={editVals[k]||""} onChange={e=>setEditVals(v=>({...v,[k]:e.target.value}))}
                  style={{ flex:1, fontSize:12.5, padding:"2px 6px", textAlign:"right",
                    border:"0.5px solid rgba(0,0,0,0.2)", borderRadius:5, background:"transparent", color:"inherit", outline:"none" }}/>
              </div>
            </div>
          ))}
        </div>
      )}

      <div style={{ borderTop:"0.5px solid rgba(0,0,0,0.1)", marginTop:4, paddingTop:4,
        display:"flex", justifyContent:"space-between", fontSize:13, fontWeight:500 }}>
        <span>合計</span>
        <span>{isUSD ? "$"+fmtUS(editing?editTotal:total) : "$"+fmt(editing?editTotal:total)+" TWD"}</span>
      </div>
      {summary && !editing && <div style={{ fontSize:11, color:NEU, marginTop:2 }}>佔比 {summary.cashPct}%</div>}
    </div>
  );
}

// ── 共用：持倉列 ─────────────────────────────────────────
function HoldingRow({ h, price, onPriceChange, onCatChange, catOptions, isUSD, usdRate, pnlMode, divTotal }) {
  const [editingCat, setEditingCat] = useState(false);

  const cost  = h.avgCost * h.shares;
  const div   = divTotal || 0;
  const p     = parseFloat(price);
  const has   = !isNaN(p) && p > 0;
  const mkt   = has ? p * h.shares : null;
  const pnl   = has ? mkt - cost : null;
  const pnlP  = has ? (pnl / cost) * 100 : null;
  const pnlD  = has ? pnl + div : null;          // 含息損益
  const pnlDP = has ? (pnlD / cost) * 100 : null; // 含息報酬率
  const chg   = has ? p - h.avgCost : null;
  const cc  = chg===null?NEU:chg>0?UP:chg<0?DN:NEU;
  const pc  = pnl===null?NEU:pnl>0?UP:pnl<0?DN:NEU;
  const pdc = pnlD===null?NEU:pnlD>0?UP:pnlD<0?DN:NEU;

  const fmtVal = v => isUSD ? "$"+fmtUS(v) : "$"+fmt(v);
  const fmtPnl = (v, pct) => {
    const base = (v>=0?"+":"")+fmtVal(Math.abs(v))+" ("+fmtP(pct)+")";
    if (pnlMode === "usd" || !isUSD) return base;
    return base + " / "+(v*usdRate>=0?"+":" ")+fmt(v*usdRate)+"TWD";
  };

  const tdS = { padding:"5px 6px", textAlign:"right", borderBottom:"0.5px solid rgba(0,0,0,0.07)", whiteSpace:"nowrap", fontSize:12.5 };
  const tdL = { ...tdS, textAlign:"left", fontWeight:500 };
  const inputSt = { width:90, fontSize:12.5, padding:"3px 6px", textAlign:"right", border:"0.5px solid rgba(0,0,0,0.2)", borderRadius:6, background:"transparent", color:"inherit", outline:"none" };

  return (
    <tr>
      <td style={tdL}>{h.id}</td>
      <td style={{ ...tdS, textAlign:"left" }}>
        {editingCat ? (
          <select autoFocus value={h.cat}
            onChange={e=>{ onCatChange(h.id, e.target.value); setEditingCat(false); }}
            onBlur={()=>setEditingCat(false)}
            style={{ fontSize:11, padding:"2px 4px", border:"0.5px solid rgba(0,0,0,0.25)", borderRadius:4, background:"transparent", color:"inherit", outline:"none", maxWidth:100 }}>
            {catOptions.map(c=><option key={c} value={c}>{c}</option>)}
          </select>
        ) : (
          <span title="點擊修改類別" onClick={()=>setEditingCat(true)} style={{ cursor:"pointer" }}>
            <CatBadge cat={h.cat} color={h.catColor}/>
            <span style={{ fontSize:9, color:NEU, marginLeft:2, opacity:0.5 }}>✎</span>
          </span>
        )}
      </td>
      <td style={tdS}>{h.shares.toLocaleString()}</td>
      <td style={tdS}>{isUSD ? fmtUS(h.avgCost) : h.avgCost.toLocaleString()}</td>
      <td style={tdS}><input type="number" step="0.01" min="0" value={price} onChange={e=>onPriceChange(e.target.value)} placeholder="輸入" style={inputSt}/></td>
      <td style={{ ...tdS, color:cc }}>{chg!==null?(chg>=0?"+":"")+fmtF(chg):"—"}</td>
      <td style={tdS}>{isUSD?"$"+fmtUS(cost):"$"+fmt(cost)}</td>
      <td style={tdS}>{mkt!==null?fmtVal(mkt):"—"}</td>
      <td style={{ ...tdS, color:pc }}>{pnl!==null?fmtPnl(pnl,pnlP):"—"}</td>
      <td style={{ ...tdS, color:"#F5A623", fontWeight: div>0?500:400 }}>
        {div>0 ? (isUSD?"$"+fmtUS(div):"$"+fmt(div)) : "—"}
      </td>
      <td style={{ ...tdS, color:pdc }}>
        {pnlD!==null ? fmtPnl(pnlD, pnlDP) : "—"}
      </td>
    </tr>
  );
}

// ── 共用：新增交易區塊 ──────────────────────────────────
function TradePanel({ holdings, accounts, accKeys, accLabels, catColors, catOptions, onTrade, currency }) {
  const [txId,      setTxId]      = useState("");
  const [txType,    setTxType]    = useState("buy");
  const [txShares,  setTxShares]  = useState("");
  const [txPrice,   setTxPrice]   = useState("");
  const [txDate,    setTxDate]    = useState(todayStr());
  const [txMsg,     setTxMsg]     = useState("");
  const [isNewId,   setIsNewId]   = useState(false);
  const [txNewId,   setTxNewId]   = useState("");
  const [txCat,     setTxCat]     = useState(Object.keys(catColors)[0]);
  const [txAccount, setTxAccount] = useState(accKeys[0]);
  const isUSD = currency === "USD";

  const inputSt = { fontSize:12.5, padding:"3px 6px", border:"0.5px solid rgba(0,0,0,0.2)", borderRadius:6, background:"transparent", color:"inherit", outline:"none" };

  const exec = () => {
    const shares   = parseFloat(txShares);
    const price    = parseFloat(txPrice);
    const activeId = isNewId ? txNewId.trim() : txId;
    if (!activeId || isNaN(shares)||shares<=0||isNaN(price)||price<=0) { setTxMsg("請填寫完整交易資訊"); return; }
    const existing = holdings.find(h=>h.id===activeId);
    if (!existing && txType==="sell") { setTxMsg("此標的不在持倉中，無法賣出"); return; }
    onTrade({ type:txType, id:activeId, shares, price, date:txDate, account:txAccount,
      cat:txCat, catColor:catColors[txCat]||"#888780", isNew:!existing });
    setTxId(""); setTxNewId(""); setTxShares(""); setTxPrice("");
    setIsNewId(false);
    setTxMsg("✓ 交易已記錄，持倉已更新");
  };

  const activeId = isNewId ? txNewId.trim() : txId;
  const existing = holdings.find(h=>h.id===activeId);

  return (
    <div style={{ background:"rgba(0,0,0,0.03)", borderRadius:8, padding:"1rem", display:"flex", flexDirection:"column", gap:10 }}>
      <div style={{ display:"grid", gridTemplateColumns:"repeat(auto-fit,minmax(115px,1fr))", gap:8, alignItems:"end" }}>

        {/* 帳戶 */}
        <div style={{ display:"flex", flexDirection:"column", gap:4 }}>
          <label style={{ fontSize:11, color:NEU }}>{txType==="buy"?"扣款帳戶":"進帳帳戶"}</label>
          <div style={{ display:"flex", gap:6 }}>
            {accKeys.map(k=>(
              <button key={k} onClick={()=>setTxAccount(k)} style={{ flex:1, fontSize:11, fontWeight:txAccount===k?500:400,
                background:txAccount===k?"#7F77DD22":"transparent", color:txAccount===k?"#7F77DD":"inherit",
                border:`0.5px solid ${txAccount===k?"#7F77DD":"rgba(0,0,0,0.2)"}`, borderRadius:6, padding:"4px 0" }}>
                {accLabels[k]||k}
              </button>
            ))}
          </div>
          <div style={{ fontSize:11, color:NEU }}>
            餘額：{isUSD?"$"+fmtUS(accounts[txAccount]):fmt(accounts[txAccount])+" TWD"}
            {txType==="buy" && txShares && txPrice && !isNaN(parseFloat(txShares)) && !isNaN(parseFloat(txPrice)) && (()=>{
              const remain = accounts[txAccount] - parseFloat(txShares)*parseFloat(txPrice);
              return <span style={{ marginLeft:6, color:remain<0?UP:NEU }}>→ {isUSD?"$"+fmtUS(remain):fmt(remain)+" TWD"}</span>;
            })()}
          </div>
        </div>

        {/* 日期 */}
        <div style={{ display:"flex", flexDirection:"column", gap:4 }}>
          <label style={{ fontSize:11, color:NEU }}>日期</label>
          <input type="date" value={txDate} onChange={e=>setTxDate(e.target.value)} style={{ ...inputSt, textAlign:"left", padding:"5px 8px" }}/>
        </div>

        {/* 買賣 */}
        <div style={{ display:"flex", flexDirection:"column", gap:4 }}>
          <label style={{ fontSize:11, color:NEU }}>買賣</label>
          <div style={{ display:"flex", gap:6 }}>
            {["buy","sell"].map(t=>(
              <button key={t} onClick={()=>setTxType(t)} style={{ flex:1, fontSize:13, fontWeight:txType===t?500:400,
                background:txType===t?(t==="buy"?"#E24B4A22":"#1D9E7522"):"transparent",
                color:txType===t?(t==="buy"?UP:DN):"inherit",
                border:`0.5px solid ${txType===t?(t==="buy"?UP:DN):"rgba(0,0,0,0.2)"}`, borderRadius:6, padding:"5px 0" }}>
                {t==="buy"?"買入":"賣出"}
              </button>
            ))}
          </div>
        </div>

        {/* 標的 */}
        <div style={{ display:"flex", flexDirection:"column", gap:4 }}>
          <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center" }}>
            <label style={{ fontSize:11, color:NEU }}>標的</label>
            <button onClick={()=>{ setIsNewId(!isNewId); setTxId(""); setTxNewId(""); setTxMsg(""); }}
              style={{ fontSize:10, padding:"1px 7px", borderRadius:4, background:isNewId?"#378ADD22":"transparent",
                color:isNewId?"#378ADD":NEU, border:`0.5px solid ${isNewId?"#378ADD":"rgba(0,0,0,0.2)"}` }}>
              {isNewId?"新標的":"+ 新標的"}
            </button>
          </div>
          {!isNewId
            ? <select value={txId} onChange={e=>{setTxId(e.target.value);setTxMsg("");}} style={{ ...inputSt, textAlign:"left", padding:"5px 8px" }}>
                <option value="">請選擇</option>
                {holdings.map(h=><option key={h.id} value={h.id}>{h.id}</option>)}
              </select>
            : <input value={txNewId} onChange={e=>{setTxNewId(e.target.value);setTxMsg("");}} placeholder="輸入代號" style={{ ...inputSt, textAlign:"left", padding:"5px 8px" }}/>
          }
        </div>

        {/* 新標的類別 */}
        {isNewId && (
          <div style={{ display:"flex", flexDirection:"column", gap:4 }}>
            <label style={{ fontSize:11, color:NEU }}>類別</label>
            <select value={txCat} onChange={e=>setTxCat(e.target.value)} style={{ ...inputSt, textAlign:"left", padding:"5px 8px" }}>
              {catOptions.map(c=><option key={c} value={c}>{c}</option>)}
            </select>
          </div>
        )}

        {/* 股數 */}
        <div style={{ display:"flex", flexDirection:"column", gap:4 }}>
          <label style={{ fontSize:11, color:NEU }}>股數</label>
          <input type="number" min="0.0001" step="any" value={txShares} onChange={e=>setTxShares(e.target.value)}
            placeholder={isUSD?"e.g. 10":"e.g. 1000"} style={{ ...inputSt, textAlign:"left", padding:"5px 8px" }}/>
        </div>

        {/* 價格 */}
        <div style={{ display:"flex", flexDirection:"column", gap:4 }}>
          <label style={{ fontSize:11, color:NEU }}>成交價（{isUSD?"USD":"TWD"}）</label>
          <input type="number" min="0" step="0.01" value={txPrice} onChange={e=>setTxPrice(e.target.value)}
            placeholder={isUSD?"e.g. 220.5":"e.g. 980"} style={{ ...inputSt, textAlign:"left", padding:"5px 8px" }}/>
        </div>

        {/* 確認 */}
        <div style={{ display:"flex", flexDirection:"column", gap:4 }}>
          <label style={{ fontSize:11, color:"transparent" }}>-</label>
          <button onClick={exec} style={{ padding:"5px 0", fontWeight:500,
            background:txType==="buy"?"#E24B4A18":"#1D9E7518", color:txType==="buy"?UP:DN,
            border:`0.5px solid ${txType==="buy"?UP:DN}`, borderRadius:6 }}>
            確認{txType==="buy"?"買入":"賣出"}
          </button>
        </div>
      </div>

      {txMsg && <div style={{ fontSize:12, color:txMsg.startsWith("✓")?DN:UP }}>{txMsg}</div>}

      {existing && (
        <div style={{ fontSize:12, color:NEU }}>
          目前持有：{existing.shares.toLocaleString()} 股　均價：{isUSD?fmtUS(existing.avgCost):existing.avgCost.toLocaleString()}
          {txType==="sell" && txShares && txPrice && !isNaN(parseFloat(txShares)) && !isNaN(parseFloat(txPrice)) && (()=>{
            const r = (parseFloat(txPrice)-existing.avgCost)*parseFloat(txShares);
            return <span style={{ marginLeft:12, color:r>=0?UP:DN }}>預計實現損益：{r>=0?"+":" "}{isUSD?fmtUS(r):fmt(r)}</span>;
          })()}
        </div>
      )}
      {isNewId && txNewId.trim() && !existing && (
        <div style={{ fontSize:12, color:NEU }}>新標的：將以 <strong>{txCat}</strong> 類別新增至持倉</div>
      )}
    </div>
  );
}

// ── 主元件 ───────────────────────────────────────────────
export default function App() {
  // 台股
  const [twHoldings, setTwHoldings] = useState(INIT_TW_HOLD);
  const [twCost,     setTwCost]     = useState(INIT_TW_COST);
  const [twAccounts, setTwAccounts] = useState(INIT_TW_ACCS);
  const [twAccLabels,setTwAccLabels]= useState(INIT_TW_ACC_LABELS);
  const [twPrices,   setTwPrices]   = useState(() => Object.fromEntries(INIT_TW_HOLD.map(h=>[h.id,""])));
  const [twSummary,  setTwSummary]  = useState(null);
  const [twLastUpd,  setTwLastUpd]  = useState("");
  const [twHistory,  setTwHistory]  = useState([]);
  const [twDivs,     setTwDivs]     = useState([]); // 台股配息紀錄

  // 美股
  const [usHoldings, setUsHoldings] = useState(INIT_US_HOLD);
  const [usCost,     setUsCost]     = useState(INIT_US_COST);
  const [usAccounts, setUsAccounts] = useState(INIT_US_ACCS);
  const [usAccLabels,setUsAccLabels]= useState(INIT_US_ACC_LABELS);
  const [usPrices,   setUsPrices]   = useState({});
  const [usSummary,  setUsSummary]  = useState(null);
  const [usLastUpd,  setUsLastUpd]  = useState("");
  const [usHistory,  setUsHistory]  = useState([]);
  const [usDivs,     setUsDivs]     = useState([]); // 美股配息紀錄

  // 共用
  const [usdRate,    setUsdRate]    = useState(32);
  const [pnlMode,    setPnlMode]    = useState("usd"); // "usd" | "twd"
  const [activeTab,  setActiveTab]  = useState("tw");  // "tw" | "us"
  const [saveMsg,    setSaveMsg]    = useState("");
  const [loadDone,   setLoadDone]   = useState(false);
  const [exporting,  setExporting]  = useState(false);
  const exportRef = useRef(null);

  const twTotalCash = twAccounts.cathay + twAccounts.ctbc;
  const usTotalCash = Object.values(usAccounts).reduce((s,v)=>s+v, 0);

  // ── 存檔讀取 ──
  useEffect(() => {
    const d = storage.get();
    if (d) {
      if (d.twHoldings)  setTwHoldings(d.twHoldings);
      if (d.twCost)      setTwCost(d.twCost);
      if (d.twAccounts)  setTwAccounts(d.twAccounts);
      if (d.twAccLabels) setTwAccLabels(d.twAccLabels);
      if (d.twPrices)    setTwPrices(d.twPrices);
      if (d.twHistory)   setTwHistory(d.twHistory);
      if (d.twDivs)      setTwDivs(d.twDivs);
      if (d.twLastUpd)   setTwLastUpd(d.twLastUpd);
      if (d.usHoldings)  setUsHoldings(d.usHoldings);
      if (d.usCost)      setUsCost(d.usCost);
      if (d.usAccounts)  setUsAccounts(d.usAccounts);
      if (d.usAccLabels) setUsAccLabels(d.usAccLabels);
      if (d.usPrices)    setUsPrices(d.usPrices);
      if (d.usHistory)   setUsHistory(d.usHistory);
      if (d.usDivs)      setUsDivs(d.usDivs);
      if (d.usLastUpd)   setUsLastUpd(d.usLastUpd);
      if (d.usdRate)     setUsdRate(d.usdRate);
      setSaveMsg("✓ 已載入上次存檔（" + (d.savedAt||"") + "）");
    }
    setLoadDone(true);
  }, []);

  // ── 修改類別 ──
  const handleTwCatChange = (id, newCat) => {
    const color = TW_CAT_COLORS[newCat] || "#888780";
    setTwHoldings(prev => prev.map(h => h.id===id ? {...h, cat:newCat, catColor:color} : h));
    setTwSummary(null);
  };
  const handleUsCatChange = (id, newCat) => {
    const color = US_CAT_COLORS[newCat] || "#888780";
    setUsHoldings(prev => prev.map(h => h.id===id ? {...h, cat:newCat, catColor:color} : h));
    setUsSummary(null);
  };

  // ── 配息 handler ──
  const handleDividend = (setDivs, setAccounts, accKeys, isUSD) =>
    ({ id, perShare, total, date, account }) => {
      setDivs(prev => [{ id, perShare, total, date, account }, ...prev]);
      setAccounts(prev => ({ ...prev, [account]: prev[account] + total }));
    };

  // ── 各股累計配息計算 ──
  const twDivMap = twDivs.reduce((m, d) => { m[d.id] = (m[d.id]||0) + d.total; return m; }, {});
  const usDivMap = usDivs.reduce((m, d) => { m[d.id] = (m[d.id]||0) + d.total; return m; }, {});

  // ── 配息輸入面板 ──
  const DividendPanel = ({ holdings, accounts, accKeys, accLabels, onDividend, isUSD }) => {
    const [divId,      setDivId]      = useState("");
    const [divPer,     setDivPer]     = useState("");
    const [divDate,    setDivDate]    = useState(todayStr());
    const [divAccount, setDivAccount] = useState(accKeys[0]);
    const [divMsg,     setDivMsg]     = useState("");

    const h        = holdings.find(x => x.id === divId);
    const perShare = parseFloat(divPer);
    const total    = h && !isNaN(perShare) && perShare > 0 ? perShare * h.shares : 0;
    const inputSt  = { fontSize:12.5, padding:"3px 6px", border:"0.5px solid rgba(0,0,0,0.2)", borderRadius:6, background:"transparent", color:"inherit", outline:"none" };

    const exec = () => {
      if (!h || isNaN(perShare) || perShare <= 0) { setDivMsg("請填寫完整配息資訊"); return; }
      onDividend({ id:divId, perShare, total, date:divDate, account:divAccount });
      setDivId(""); setDivPer("");
      setDivMsg("✓ 配息已記錄，帳戶餘額已更新");
    };

    return (
      <div style={{ background:"rgba(245,166,35,0.05)", border:"0.5px solid rgba(245,166,35,0.25)", borderRadius:8, padding:"1rem", display:"flex", flexDirection:"column", gap:10 }}>
        <div style={{ display:"grid", gridTemplateColumns:"repeat(auto-fit,minmax(120px,1fr))", gap:8, alignItems:"end" }}>

          {/* 進帳帳戶 */}
          <div style={{ display:"flex", flexDirection:"column", gap:4 }}>
            <label style={{ fontSize:11, color:NEU }}>進帳帳戶</label>
            <div style={{ display:"flex", gap:6 }}>
              {accKeys.map(k => (
                <button key={k} onClick={() => setDivAccount(k)} style={{ flex:1, fontSize:11,
                  fontWeight:divAccount===k?500:400,
                  background:divAccount===k?"#F5A62322":"transparent",
                  color:divAccount===k?"#F5A623":"inherit",
                  border:`0.5px solid ${divAccount===k?"#F5A623":"rgba(0,0,0,0.2)"}`,
                  borderRadius:6, padding:"4px 0" }}>
                  {accLabels[k]||k}
                </button>
              ))}
            </div>
            <div style={{ fontSize:11, color:NEU }}>
              餘額：{isUSD ? "$"+fmtUS(accounts[divAccount]) : "$"+fmt(accounts[divAccount])+" TWD"}
            </div>
          </div>

          {/* 日期 */}
          <div style={{ display:"flex", flexDirection:"column", gap:4 }}>
            <label style={{ fontSize:11, color:NEU }}>發放日期</label>
            <input type="date" value={divDate} onChange={e=>setDivDate(e.target.value)}
              style={{ ...inputSt, textAlign:"left", padding:"5px 8px" }}/>
          </div>

          {/* 標的 */}
          <div style={{ display:"flex", flexDirection:"column", gap:4 }}>
            <label style={{ fontSize:11, color:NEU }}>配息標的</label>
            <select value={divId} onChange={e=>{ setDivId(e.target.value); setDivMsg(""); }}
              style={{ ...inputSt, textAlign:"left", padding:"5px 8px" }}>
              <option value="">請選擇</option>
              {holdings.map(h => <option key={h.id} value={h.id}>{h.id}</option>)}
            </select>
          </div>

          {/* 每股配息 */}
          <div style={{ display:"flex", flexDirection:"column", gap:4 }}>
            <label style={{ fontSize:11, color:NEU }}>每股配息（{isUSD?"USD":"TWD"}）</label>
            <input type="number" min="0" step="0.0001" value={divPer}
              onChange={e=>{ setDivPer(e.target.value); setDivMsg(""); }}
              placeholder={isUSD?"e.g. 0.52":"e.g. 2.50"}
              style={{ ...inputSt, textAlign:"left", padding:"5px 8px" }}/>
          </div>

          {/* 確認 */}
          <div style={{ display:"flex", flexDirection:"column", gap:4 }}>
            <label style={{ fontSize:11, color:"transparent" }}>-</label>
            <button onClick={exec}
              style={{ padding:"5px 0", fontWeight:500, background:"#F5A62318", color:"#F5A623",
                border:"0.5px solid #F5A623", borderRadius:6 }}>
              確認配息
            </button>
          </div>
        </div>

        {/* 預覽 */}
        {h && !isNaN(perShare) && perShare > 0 && (
          <div style={{ fontSize:12, color:NEU }}>
            {h.id} × {h.shares.toLocaleString()} 股 × {isUSD?fmtUS(perShare):perShare} =
            <strong style={{ color:"#F5A623", marginLeft:6 }}>
              {isUSD?"$"+fmtUS(total):"$"+fmt(total)+" TWD"}
            </strong>
          </div>
        )}
        {divMsg && <div style={{ fontSize:12, color:divMsg.startsWith("✓")?"#F5A623":UP }}>{divMsg}</div>}
      </div>
    );
  };

  // ── 配息紀錄表格 ──
  const DividendTable = ({ divs, isUSD }) => {
    if (!divs.length) return null;
    const total = divs.reduce((s, d) => s + d.total, 0);
    return (
      <>
        <div style={secT}>
          <span>配息紀錄</span>
          <span style={{ marginLeft:"auto", fontSize:12, fontWeight:400, color:"#F5A623" }}>
            累計總配息：{isUSD ? "$"+fmtUS(total) : "$"+fmt(total)+" TWD"}
          </span>
        </div>
        <div style={{ overflowX:"auto" }}>
          <table style={{ width:"100%", borderCollapse:"collapse" }}>
            <thead><tr>
              {["日期","標的","持股數","每股配息","配息總額"].map((h,i) => (
                <th key={h} style={i===0?thL:{...thS}}>{h}</th>
              ))}
            </tr></thead>
            <tbody>
              {divs.map((d, i) => (
                <tr key={i}>
                  <td style={tdL}>{d.date}</td>
                  <td style={{ ...tdS, fontWeight:500 }}>{d.id}</td>
                  <td style={tdS}>—</td>
                  <td style={tdS}>{isUSD ? "$"+fmtUS(d.perShare) : "$"+fmtF(d.perShare)}</td>
                  <td style={{ ...tdS, color:"#F5A623", fontWeight:500 }}>
                    {isUSD ? "+$"+fmtUS(d.total) : "+$"+fmt(d.total)+" TWD"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </>
    );
  };

  const saveData = () => {
    setSaveMsg("存檔中…");
    const savedAt = new Date().toLocaleDateString("zh-TW") + " " + new Date().toLocaleTimeString("zh-TW",{hour:"2-digit",minute:"2-digit"});
    const ok = storage.set({ twHoldings,twCost,twAccounts,twAccLabels,twPrices,twHistory,twDivs,twLastUpd, usHoldings,usCost,usAccounts,usAccLabels,usPrices,usHistory,usDivs,usLastUpd, usdRate, savedAt });
    setSaveMsg(ok ? "✓ 已存檔（"+savedAt+"）" : "✗ 存檔失敗");
  };

  const clearSave = () => {
    if (!window.confirm("確定清除所有存檔並回復預設值？")) return;
    storage.delete();
    setTwHoldings(INIT_TW_HOLD); setTwCost(INIT_TW_COST); setTwAccounts(INIT_TW_ACCS); setTwAccLabels(INIT_TW_ACC_LABELS);
    setTwPrices(Object.fromEntries(INIT_TW_HOLD.map(h=>[h.id,""]))); setTwHistory([]); setTwDivs([]); setTwSummary(null); setTwLastUpd("");
    setUsHoldings(INIT_US_HOLD); setUsCost(INIT_US_COST); setUsAccounts(INIT_US_ACCS); setUsAccLabels(INIT_US_ACC_LABELS);
    setUsPrices({}); setUsHistory([]); setUsDivs([]); setUsSummary(null); setUsLastUpd("");
    setSaveMsg("已清除存檔，回復預設值");
  };

  // ── 台股計算市值 ──
  const calcTW = () => {
    let inv=0; const catMap={};
    twHoldings.forEach(h=>{
      const p=parseFloat(twPrices[h.id]); if(isNaN(p)||p<=0) return;
      const v=p*h.shares; inv+=v;
      catMap[h.cat]=catMap[h.cat]||{val:0,color:h.catColor}; catMap[h.cat].val+=v;
    });
    if(inv===0) return;
    catMap["現金"]={val:twTotalCash,color:"#888780"};
    const total=inv+twTotalCash, pnl=inv-twCost;
    setTwSummary({ invMkt:inv, totalAsset:total, totalPnl:pnl, totalPnlP:pnl/twCost*100,
      cashPct:(twTotalCash/total*100).toFixed(1),
      pieData:Object.entries(catMap).map(([name,{val,color}])=>({name,value:val,color,pct:(val/total*100).toFixed(1)})) });
    const now=new Date(); setTwLastUpd(now.toLocaleDateString("zh-TW")+" "+now.toLocaleTimeString("zh-TW",{hour:"2-digit",minute:"2-digit"}));
  };

  // ── 美股計算市值 ──
  const calcUS = () => {
    let inv=0; const catMap={};
    usHoldings.forEach(h=>{
      const p=parseFloat(usPrices[h.id]); if(isNaN(p)||p<=0) return;
      const v=p*h.shares; inv+=v;
      catMap[h.cat]=catMap[h.cat]||{val:0,color:h.catColor}; catMap[h.cat].val+=v;
    });
    if(inv===0) return;
    catMap["現金（USD）"]={val:usTotalCash,color:"#888780"};
    const total=inv+usTotalCash, pnl=inv-usCost;
    setUsSummary({ invMkt:inv, totalAsset:total, totalPnl:pnl, totalPnlP:pnl/usCost*100,
      cashPct:(usTotalCash/total*100).toFixed(1),
      pieData:Object.entries(catMap).map(([name,{val,color}])=>({name,value:val,color,pct:(val/total*100).toFixed(1)})) });
    const now=new Date(); setUsLastUpd(now.toLocaleDateString("zh-TW")+" "+now.toLocaleTimeString("zh-TW",{hour:"2-digit",minute:"2-digit"}));
  };

  // ── 台股交易 ──
  const handleTwTrade = ({ type,id,shares,price,date,account,cat,catColor,isNew }) => {
    const existing=twHoldings.find(h=>h.id===id);
    const tradeCost=shares*price;
    let newH;
    if(isNew){
      newH=[...twHoldings,{id,cat,catColor,shares,avgCost:price}];
      setTwPrices(p=>({...p,[id]:""}));
    } else {
      newH=twHoldings.map(h=>{
        if(h.id!==id) return h;
        if(type==="buy"){ const ns=h.shares+shares; return {...h,shares:ns,avgCost:parseFloat(((h.avgCost*h.shares+price*shares)/ns).toFixed(4))}; }
        else { const ns=h.shares-shares; return ns<0?h:{...h,shares:ns}; }
      });
    }
    const newCost=type==="buy"?twCost+tradeCost:twCost-(existing?.avgCost||0)*shares;
    const newAcc={...twAccounts,[account]:type==="buy"?twAccounts[account]-tradeCost:twAccounts[account]+tradeCost};
    const realized=type==="sell"?(price-(existing?.avgCost||0))*shares:null;
    setTwHistory(p=>[{date,type,id,shares,price,total:tradeCost,realized,account},...p]);
    setTwHoldings(newH); setTwCost(parseFloat(newCost.toFixed(0))); setTwAccounts(newAcc); setTwSummary(null);
  };

  // ── 美股交易 ──
  const handleUsTrade = ({ type,id,shares,price,date,account,cat,catColor,isNew }) => {
    const existing=usHoldings.find(h=>h.id===id);
    const tradeCost=shares*price;
    let newH;
    if(isNew){
      newH=[...usHoldings,{id,cat,catColor,shares,avgCost:price}];
      setUsPrices(p=>({...p,[id]:""}));
    } else {
      newH=usHoldings.map(h=>{
        if(h.id!==id) return h;
        if(type==="buy"){ const ns=h.shares+shares; return {...h,shares:ns,avgCost:parseFloat(((h.avgCost*h.shares+price*shares)/ns).toFixed(6))}; }
        else { const ns=h.shares-shares; return ns<0?h:{...h,shares:ns}; }
      });
    }
    const newCost=type==="buy"?usCost+tradeCost:usCost-(existing?.avgCost||0)*shares;
    const newAcc={...usAccounts,[account]:type==="buy"?usAccounts[account]-tradeCost:usAccounts[account]+tradeCost};
    const realized=type==="sell"?(price-(existing?.avgCost||0))*shares:null;
    setUsHistory(p=>[{date,type,id,shares,price,total:tradeCost,realized,account},...p]);
    setUsHoldings(newH); setUsCost(parseFloat(newCost.toFixed(6))); setUsAccounts(newAcc); setUsSummary(null);
  };

  // ── 樣式 ──
  const thS = { fontSize:11, fontWeight:500, color:NEU, padding:"5px 6px", textAlign:"right", whiteSpace:"nowrap", borderBottom:"0.5px solid rgba(0,0,0,0.1)" };
  const thL = { ...thS, textAlign:"left" };
  const tdS = { padding:"5px 6px", textAlign:"right", borderBottom:"0.5px solid rgba(0,0,0,0.07)", whiteSpace:"nowrap", fontSize:12.5 };
  const tdL = { ...tdS, textAlign:"left", fontWeight:500 };
  const secT = { fontSize:13, fontWeight:500, color:NEU, padding:"6px 0", borderBottom:"0.5px solid rgba(0,0,0,0.1)", margin:"1.2rem 0 6px" };

  // 持倉分組
  const twEtfIds = new Set(["00403A","0050","0056","00919","00992A","00993A"]);
  const twETF    = twHoldings.filter(h=>twEtfIds.has(h.id)||["主動型ETF","市值型ETF","高股息ETF"].includes(h.cat));
  const twFund   = twHoldings.filter(h=>h.cat==="基金");
  const twStock  = twHoldings.filter(h=>!twEtfIds.has(h.id)&&h.cat!=="基金"&&!["主動型ETF","市值型ETF","高股息ETF"].includes(h.cat));
  const usETF    = usHoldings.filter(h=>h.cat==="ETF"||h.cat==="債券ETF");
  const usStock  = usHoldings.filter(h=>!["ETF","債券ETF"].includes(h.cat));

  const tableHdrs = ["代號","類別","股數","均價","今日收盤","漲跌","成本","市值","損益（%）","累計配息","含息損益（%）"];

  const MetricCard = ({ label, val, sub, color }) => (
    <div style={{ background:"rgba(0,0,0,0.04)", borderRadius:8, padding:".75rem 1rem" }}>
      <div style={{ fontSize:12, color:NEU, marginBottom:4 }}>{label}</div>
      <div style={{ fontSize:18, fontWeight:500, color:color||"inherit" }}>{val}</div>
      {sub && <div style={{ fontSize:12, marginTop:2, color }}>{sub}</div>}
    </div>
  );

  const PieSection = ({ summary, currency }) => {
    if (!summary) return null;
    const isUSD = currency==="USD";
    return (
      <>
        <div style={secT}>資產配置</div>
        <div style={{ display:"grid", gridTemplateColumns:"190px 1fr", gap:"1.5rem", alignItems:"center" }}>
          <ResponsiveContainer width="100%" height={180}>
            <PieChart>
              <Pie data={summary.pieData} dataKey="value" innerRadius={52} outerRadius={82} paddingAngle={2}>
                {summary.pieData.map((e,i)=><Cell key={i} fill={e.color}/>)}
              </Pie>
              <Tooltip formatter={v=>isUSD?"$"+fmtUS(v):"$"+fmt(v)}/>
            </PieChart>
          </ResponsiveContainer>
          <div style={{ display:"flex", flexDirection:"column", gap:8 }}>
            {summary.pieData.map(d=>(
              <div key={d.name} style={{ display:"flex", alignItems:"center", gap:8, fontSize:12 }}>
                <span style={{ width:10, height:10, borderRadius:2, background:d.color, flexShrink:0 }}/>
                <span style={{ flex:1 }}>{d.name}</span>
                <span style={{ fontWeight:500, minWidth:36, textAlign:"right" }}>{d.pct}%</span>
                <span style={{ color:NEU, minWidth:80, textAlign:"right" }}>{isUSD?"$"+fmtUS(d.value):"$"+fmt(d.value)}</span>
              </div>
            ))}
          </div>
        </div>
      </>
    );
  };

  const HistoryTable = ({ history, accKeys, accLabels, isUSD }) => {
    if (!history.length) return null;
    return (
      <>
        <div style={secT}>交易紀錄</div>
        <div style={{ overflowX:"auto" }}>
          <table style={{ width:"100%", borderCollapse:"collapse" }}>
            <thead><tr>{["日期","類型","標的","帳戶","股數","成交價","交易金額","實現損益"].map((h,i)=>(
              <th key={h} style={i<=1?thL:{...thS}}>{h}</th>
            ))}</tr></thead>
            <tbody>{history.map((tx,i)=>(
              <tr key={i}>
                <td style={tdL}>{tx.date}</td>
                <td style={{ ...tdS, textAlign:"left" }}>
                  <span style={{ fontSize:11, padding:"1px 7px", borderRadius:4, fontWeight:500, background:tx.type==="buy"?"#E24B4A18":"#1D9E7518", color:tx.type==="buy"?UP:DN }}>{tx.type==="buy"?"買入":"賣出"}</span>
                </td>
                <td style={{ ...tdS, fontWeight:500 }}>{tx.id}</td>
                <td style={tdS}><span style={{ fontSize:11, padding:"1px 6px", borderRadius:4, background:"#7F77DD18", color:"#7F77DD" }}>{accLabels[tx.account]||tx.account||"—"}</span></td>
                <td style={tdS}>{tx.shares.toLocaleString()}</td>
                <td style={tdS}>{isUSD?"$"+fmtUS(tx.price):"$"+fmt(tx.price)}</td>
                <td style={tdS}>{isUSD?"$"+fmtUS(tx.total):"$"+fmt(tx.total)}</td>
                <td style={{ ...tdS, color:tx.realized===null?NEU:tx.realized>=0?UP:DN }}>
                  {tx.realized!==null?(isUSD?(tx.realized>=0?"+$":"-$")+fmtUS(Math.abs(tx.realized)):(tx.realized>=0?"+":"")+fmt(tx.realized)):"—"}
                </td>
              </tr>
            ))}</tbody>
          </table>
        </div>
      </>
    );
  };

  if (!loadDone) return <div style={{ padding:"2rem", color:NEU, textAlign:"center" }}>載入存檔中…</div>;

  // ── 總覽指標（合計台幣+美股換算）──
  const twTotal = twSummary ? twSummary.totalAsset : twCost + twTotalCash;
  const usTotal = usSummary ? usSummary.totalAsset : usCost + usTotalCash;
  const grandTotal = twTotal + usTotal * usdRate;

  return (
    <div ref={exportRef} style={{ padding:"1rem 0", fontFamily:"system-ui,sans-serif", fontSize:14 }}>

      {/* ── 頂部操作列 ── */}
      <div style={{ display:"flex", alignItems:"center", gap:10, marginBottom:"1rem", flexWrap:"wrap" }}>
        <button onClick={activeTab==="tw"?calcTW:calcUS}>計算市值</button>
        <button onClick={()=>{ if(activeTab==="tw"){setTwPrices(Object.fromEntries(twHoldings.map(h=>[h.id,""])));setTwSummary(null);}else{setUsPrices(Object.fromEntries(usHoldings.map(h=>[h.id,""])));setUsSummary(null);} }}>清除價格</button>
        <button onClick={saveData} style={{ background:"#378ADD18", color:"#378ADD", border:"0.5px solid #378ADD" }}>存檔</button>
        <div style={{ marginLeft:"auto" }}>
          <button onClick={()=>setExporting(true)} style={{ fontSize:12, padding:"4px 12px" }}>匯出報表</button>
        </div>
        {saveMsg && (
          <span style={{ fontSize:11, width:"100%", color:saveMsg.startsWith("✓")?DN:saveMsg.startsWith("✗")?UP:NEU }}>
            {saveMsg}
            {saveMsg.includes("載入上次存檔") && <button onClick={clearSave} style={{ marginLeft:10, fontSize:10, padding:"1px 7px" }}>清除存檔</button>}
          </span>
        )}
      </div>

      {/* ── 總覽列（跨幣別）── */}
      <div style={{ background:"rgba(55,138,221,0.05)", border:"0.5px solid rgba(55,138,221,0.2)", borderRadius:8, padding:".75rem 1rem", marginBottom:"1rem", display:"flex", alignItems:"center", gap:16, flexWrap:"wrap" }}>
        <div style={{ fontSize:12, fontWeight:500, color:"#378ADD", minWidth:64 }}>整體總覽</div>
        <div style={{ fontSize:12, color:NEU }}>台幣總資產：<strong style={{ color:"#111" }}>${fmt(twTotal)} TWD</strong></div>
        <div style={{ fontSize:12, color:NEU }}>美元總資產：<strong style={{ color:"#111" }}>${fmtUS(usTotal)} USD</strong></div>
        <div style={{ fontSize:12, color:NEU }}>
          匯率 USD/TWD：
          <input type="number" value={usdRate} onChange={e=>setUsdRate(parseFloat(e.target.value)||32)}
            style={{ width:56, fontSize:12, padding:"1px 5px", textAlign:"center", border:"0.5px solid rgba(0,0,0,0.2)", borderRadius:4, background:"transparent", color:"inherit", outline:"none", marginLeft:4 }}/>
        </div>
        <div style={{ fontSize:12, color:NEU }}>合計（換算台幣）：<strong style={{ color:"#378ADD", fontSize:14 }}>${fmt(grandTotal)} TWD</strong></div>
      </div>

      {/* ── 分頁 Tab ── */}
      <div style={{ display:"flex", gap:0, marginBottom:"1rem", borderBottom:"0.5px solid rgba(0,0,0,0.1)" }}>
        {[{key:"tw",label:"🇹🇼 台股 / 台幣"},{key:"us",label:"🇺🇸 美股 / 美金"}].map(t=>(
          <button key={t.key} onClick={()=>setActiveTab(t.key)} style={{
            padding:"8px 20px", fontSize:13, fontWeight:activeTab===t.key?600:400, borderRadius:0,
            border:"none", borderBottom:activeTab===t.key?`2px solid #378ADD`:"2px solid transparent",
            background:"transparent", color:activeTab===t.key?"#378ADD":"inherit", cursor:"pointer" }}>
            {t.label}
          </button>
        ))}
        {/* 美股損益模式切換 */}
        {activeTab==="us" && (
          <div style={{ marginLeft:"auto", display:"flex", alignItems:"center", gap:6, paddingBottom:4 }}>
            <span style={{ fontSize:11, color:NEU }}>損益顯示：</span>
            {[{v:"usd",l:"USD"},{v:"twd",l:"USD+TWD"}].map(m=>(
              <button key={m.v} onClick={()=>setPnlMode(m.v)} style={{ fontSize:11, padding:"2px 8px", borderRadius:4,
                background:pnlMode===m.v?"#378ADD18":"transparent", color:pnlMode===m.v?"#378ADD":NEU,
                border:`0.5px solid ${pnlMode===m.v?"#378ADD":"rgba(0,0,0,0.15)"}` }}>{m.l}</button>
            ))}
          </div>
        )}
      </div>

      {/* ══════════════ 台股區塊 ══════════════ */}
      {activeTab==="tw" && (
        <>
          {/* 指標卡 */}
          <div style={{ display:"grid", gridTemplateColumns:"repeat(auto-fit,minmax(128px,1fr))", gap:10, marginBottom:"1.5rem" }}>
            <MetricCard label="台股總資產" val={twSummary?"$"+fmt(twSummary.totalAsset)+" TWD":"—"}/>
            <MetricCard label="投資市值"   val={twSummary?"$"+fmt(twSummary.invMkt)+" TWD":"—"}/>
            <MetricCard label="投資總成本" val={"$"+twCost.toLocaleString("zh-TW")+" TWD"}/>
            <MetricCard label="未實現損益"
              val={twSummary?(twSummary.totalPnl>=0?"+":"")+fmt(Math.abs(twSummary.totalPnl))+" TWD":"—"}
              sub={twSummary?fmtP(twSummary.totalPnlP):""}
              color={twSummary?(twSummary.totalPnl>0?UP:twSummary.totalPnl<0?DN:"inherit"):"inherit"}/>
            <AccountCard accounts={twAccounts} accLabels={twAccLabels} accKeys={TW_ACC_KEYS} currency="TWD" summary={twSummary} onConfirm={(bal,lbl)=>{setTwAccounts(bal);setTwAccLabels(lbl);setTwSummary(null);}}/>
          </div>
          {twLastUpd && <div style={{ fontSize:12, color:NEU, marginBottom:"1rem" }}>最後計算：{twLastUpd}</div>}

          {/* 空白引導 */}
          {twHoldings.length === 0 && (
            <div style={{ background:"rgba(55,138,221,0.05)", border:"0.5px dashed #378ADD", borderRadius:8, padding:"1.5rem", textAlign:"center", margin:"1rem 0" }}>
              <div style={{ fontSize:15, fontWeight:500, color:"#378ADD", marginBottom:8 }}>歡迎使用投資組合追蹤表 🇹🇼</div>
              <div style={{ fontSize:13, color:NEU, lineHeight:1.8 }}>
                <div>① 點擊「現金帳戶」卡片右上角「編輯」，設定帳戶名稱與餘額</div>
                <div>② 至下方「新增交易」，點「+ 新標的」輸入股票代號、股數與買入價格</div>
                <div>③ 建立完成後點頂部「存檔」保存資料</div>
              </div>
            </div>
          )}

          {/* 持倉表格 */}
          {[{label:"ETF 持倉",list:twETF},{label:"個股持倉",list:twStock},{label:"基金持倉",list:twFund}].map(({label,list})=>
            list.length>0 && (
              <div key={label}>
                <div style={secT}>{label}</div>
                <div style={{ overflowX:"auto" }}>
                  <table style={{ width:"100%", borderCollapse:"collapse" }}>
                    <thead><tr>{tableHdrs.map((h,i)=><th key={h} style={i===0?thL:thS}>{h}</th>)}</tr></thead>
                    <tbody>{list.map(h=><HoldingRow key={h.id} h={h} price={twPrices[h.id]||""} isUSD={false} usdRate={usdRate} pnlMode="twd"
                      catOptions={Object.keys(TW_CAT_COLORS)} divTotal={twDivMap[h.id]||0}
                      onCatChange={handleTwCatChange}
                      onPriceChange={v=>setTwPrices(p=>({...p,[h.id]:v}))}/>)}</tbody>
                  </table>
                </div>
              </div>
            )
          )}

          <div style={secT}>新增交易</div>
          <TradePanel holdings={twHoldings} accounts={twAccounts} accKeys={TW_ACC_KEYS} accLabels={twAccLabels}
            catColors={TW_CAT_COLORS} catOptions={Object.keys(TW_CAT_COLORS)} onTrade={handleTwTrade} currency="TWD"/>

          <div style={secT}>輸入配息</div>
          <DividendPanel holdings={twHoldings} accounts={twAccounts} accKeys={TW_ACC_KEYS} accLabels={twAccLabels}
            onDividend={handleDividend(setTwDivs, setTwAccounts, TW_ACC_KEYS, false)} isUSD={false}/>

          <PieSection summary={twSummary} currency="TWD"/>
          <HistoryTable history={twHistory} accKeys={TW_ACC_KEYS} accLabels={twAccLabels} isUSD={false}/>
          <DividendTable divs={twDivs} isUSD={false}/>
        </>
      )}

      {/* ══════════════ 美股區塊 ══════════════ */}
      {activeTab==="us" && (
        <>
          {/* 指標卡 */}
          <div style={{ display:"grid", gridTemplateColumns:"repeat(auto-fit,minmax(128px,1fr))", gap:10, marginBottom:"1.5rem" }}>
            <MetricCard label="美股總資產（USD）" val={usSummary?"$"+fmtUS(usSummary.totalAsset):"—"}
              sub={usSummary?"≈ $"+fmt(usSummary.totalAsset*usdRate)+" TWD":""} color={NEU}/>
            <MetricCard label="投資市值（USD）" val={usSummary?"$"+fmtUS(usSummary.invMkt):"—"}/>
            <MetricCard label="投資總成本（USD）" val={"$"+fmtUS(usCost)}/>
            <MetricCard label="未實現損益"
              val={usSummary?(usSummary.totalPnl>=0?"+$":"-$")+fmtUS(Math.abs(usSummary.totalPnl)):"—"}
              sub={usSummary?( fmtP(usSummary.totalPnlP) + (pnlMode==="twd"?" / "+(usSummary.totalPnl>=0?"+":"")+fmt(usSummary.totalPnl*usdRate)+" TWD":"") ):""}
              color={usSummary?(usSummary.totalPnl>0?UP:usSummary.totalPnl<0?DN:"inherit"):"inherit"}/>
            <AccountCard accounts={usAccounts} accLabels={usAccLabels} accKeys={US_ACC_KEYS} currency="USD" summary={usSummary} onConfirm={(bal,lbl)=>{setUsAccounts(bal);setUsAccLabels(lbl);setUsSummary(null);}}/>
          </div>
          {usLastUpd && <div style={{ fontSize:12, color:NEU, marginBottom:"1rem" }}>最後計算：{usLastUpd}</div>}

          {/* 持倉表格 */}
          {[{label:"美股 ETF",list:usETF},{label:"美股個股",list:usStock}].map(({label,list})=>
            list.length>0 && (
              <div key={label}>
                <div style={secT}>{label}</div>
                <div style={{ overflowX:"auto" }}>
                  <table style={{ width:"100%", borderCollapse:"collapse" }}>
                    <thead><tr>{tableHdrs.map((h,i)=><th key={h} style={i===0?thL:thS}>{h}</th>)}</tr></thead>
                    <tbody>{list.map(h=><HoldingRow key={h.id} h={h} price={usPrices[h.id]||""} isUSD={true} usdRate={usdRate} pnlMode={pnlMode}
                      catOptions={Object.keys(US_CAT_COLORS)} divTotal={usDivMap[h.id]||0}
                      onCatChange={handleUsCatChange}
                      onPriceChange={v=>setUsPrices(p=>({...p,[h.id]:v}))}/>)}</tbody>
                  </table>
                </div>
              </div>
            )
          )}

          {usHoldings.length===0 && (
            <div style={{ background:"rgba(55,138,221,0.05)", border:"0.5px dashed #378ADD", borderRadius:8, padding:"1.5rem", textAlign:"center", margin:"1rem 0" }}>
              <div style={{ fontSize:14, fontWeight:500, color:"#378ADD", marginBottom:6 }}>尚無美股持倉</div>
              <div style={{ fontSize:13, color:NEU }}>請至下方「新增交易」點「+ 新標的」建立美股持倉</div>
            </div>
          )}

          <div style={secT}>新增交易</div>
          <TradePanel holdings={usHoldings} accounts={usAccounts} accKeys={US_ACC_KEYS} accLabels={usAccLabels}
            catColors={US_CAT_COLORS} catOptions={Object.keys(US_CAT_COLORS)} onTrade={handleUsTrade} currency="USD"/>

          <div style={secT}>輸入配息</div>
          <DividendPanel holdings={usHoldings} accounts={usAccounts} accKeys={US_ACC_KEYS} accLabels={usAccLabels}
            onDividend={handleDividend(setUsDivs, setUsAccounts, US_ACC_KEYS, true)} isUSD={true}/>

          <PieSection summary={usSummary} currency="USD"/>
          <HistoryTable history={usHistory} accKeys={US_ACC_KEYS} accLabels={usAccLabels} isUSD={true}/>
          <DividendTable divs={usDivs} isUSD={true}/>
        </>
      )}

      <p style={{ fontSize:11, color:"#bbb", marginTop:"1rem" }}>
        * 台股漲跌 = 今日收盤 − 買入均價（台股慣例漲紅跌綠）。含息損益 = 未實現損益 + 累計配息。美股損益可切換顯示 TWD 換算值。
      </p>
    </div>
  );
}
