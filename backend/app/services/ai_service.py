import os
import re
from datetime import datetime, timezone
import pandas as pd

DATA_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "..", "data"))

RESPONSIBLE_AI_NOTICE = (
    "Data-Grounded AI Output: All figures above are retrieved directly from live inventory and sales records. "
    "AI forecasts and reorder quantities serve as decision-support recommendations and should be verified by an inventory manager."
)


def _get_frames(products: list[dict] | None = None, sales: list[dict] | None = None) -> tuple[pd.DataFrame, pd.DataFrame]:
    df_p = pd.DataFrame(products) if products is not None else pd.read_csv(os.path.join(DATA_DIR, "cleaned_products.csv"))
    df_s = pd.DataFrame(sales) if sales is not None else pd.read_csv(os.path.join(DATA_DIR, "cleaned_sales.csv"))
    return df_p, df_s


def _optional_gemini_polish(prompt: str) -> str | None:
    api_key = os.getenv("LLM_API_KEY", "").strip()
    if not api_key or api_key.startswith("your_"):
        return None
    try:
        from google import genai
        client = genai.Client(api_key=api_key)
        resp = client.models.generate_content(model="gemini-2.5-flash", contents=prompt)
        return resp.text.strip() if resp and resp.text else None
    except Exception:
        return None


def _extract_limit(q: str, default: int = 10) -> int:
    m = re.search(r"\b(?:top|bottom|first|last|show|limit)\s+(\d+)\b", q)
    if m:
        return max(1, min(50, int(m.group(1))))
    if any(w in q for w in ("the product with", "which product has", "single ", "one ")):
        return 5
    return default


def _extract_threshold(q: str):
    m = re.search(r"(?:less than|below|under|fewer than|<=|<)\s*(\d+(?:\.\d+)?)", q)
    if m:
        return "lt", float(m.group(1))
    m = re.search(r"(?:more than|greater than|above|over|>=|>)\s*(\d+(?:\.\d+)?)", q)
    if m:
        return "gt", float(m.group(1))
    return None, None


def _match_entities(q: str, df_p: pd.DataFrame):
    matched_cats = []
    if not df_p.empty and "category" in df_p.columns:
        for cat in sorted(df_p["category"].dropna().unique()):
            if cat.lower() in q:
                matched_cats.append(cat)

    matched_prods = []
    if not df_p.empty:
        for _, r in df_p.iterrows():
            sku = str(r.get("sku", "")).lower()
            name = str(r.get("product_name", "")).lower()
            if sku and sku in q:
                matched_prods.append(r)
                continue
            words = [w for w in re.findall(r"[a-z0-9]+", name) if len(w) >= 4]
            if words and sum(1 for w in words if re.search(rf"\b{re.escape(w)}\b", q)) >= max(1, min(2, len(words))):
                matched_prods.append(r)
    return matched_cats, matched_prods


def get_prompt_engineering_examples(df_p: pd.DataFrame, df_s: pd.DataFrame) -> dict:
    low_count = int((df_p["stock_quantity"] <= df_p["min_stock_level"]).sum()) if not df_p.empty else 0
    total_rev = float(df_s["revenue"].sum()) if not df_s.empty else 0.0
    return {
        "zero_shot": {
            "technique": "Zero-Shot Prompting",
            "prompt": "Identify products whose current stock quantity is at or below minimum reorder threshold and prioritize restocking.",
            "purpose": "Direct task execution without prior examples.",
        },
        "few_shot": {
            "technique": "Few-Shot Prompting",
            "prompt": (
                "Example 1: Stock=5, Min=18 -> CRITICAL REORDER.\n"
                "Example 2: Stock=42, Min=15 -> HEALTHY.\n"
                "Now classify the lowest-stock SKU in the active dataset."
            ),
            "purpose": "Enforces consistent severity classification formatting.",
        },
        "role_based": {
            "technique": "Role-Based Prompting",
            "prompt": "Role: You are a Senior Retail Supply Chain Analyst. Analyze stock turnover, profit margins, and reorder urgency.",
            "purpose": "Aligns tone and analytical depth to retail operations.",
        },
        "context_based": {
            "technique": "Context-Based (RAG-Grounded) Prompting",
            "prompt": (
                f"Context: Live catalog has {len(df_p)} SKUs, {low_count} low-stock alerts, and \u20b9{total_rev:,.2f} cumulative sales. "
                "Answer strictly using the attached SQL/DataFrame records without inventing numbers."
            ),
            "purpose": "Prevents hallucination by grounding responses in live application data.",
        },
    }


def _detect_direction(q: str) -> str | None:
    if any(k in q for k in ("lowest", "least", "min", "minimum", "smallest", "fewest", "bottom", "worst", "slowest", "running out", "scarcest")):
        return "asc"
    if any(k in q for k in ("highest", "most", "max", "maximum", "largest", "biggest", "top", "best", "greatest", "excess", "overstock")):
        return "desc"
    return None


def run_nl_analytics(question: str, products: list[dict] | None = None, sales: list[dict] | None = None) -> dict:
    df_p, df_s = _get_frames(products, sales)
    q = question.lower().strip()
    op, thresh = _extract_threshold(q)
    limit = _extract_limit(q, default=10)
    direction = _detect_direction(q)
    matched_cats, matched_prods = _match_entities(q, df_p)

    if df_p.empty and df_s.empty:
        return {
            "question": question,
            "translated_query": "-- No active dataset records loaded",
            "explanation": "The active dataset is empty. Upload a CSV or restore the Default Dataset to run analytics.",
            "record_count": 0,
            "results": [],
            "responsible_ai_notice": RESPONSIBLE_AI_NOTICE,
        }

    is_stock_q = any(k in q for k in ("stock", "inventory", "available", "on hand", "units left", "reorder", "shortage", "restock", "out of stock", "overstock"))
    is_price_q = any(k in q for k in ("price", "cost", "expensive", "cheap", "cheapest", "costliest", "mrp"))
    is_profit_q = any(k in q for k in ("profit", "margin", "earn"))
    is_rev_q = any(k in q for k in ("revenue", "turnover", "sales value"))
    is_month_q = any(k in q for k in ("month", "monthly", "trend", "over time", "peak"))
    is_cust_q = any(k in q for k in ("customer", "buyer", "client", "account"))
    is_anom_q = any(k in q for k in ("anomal", "unusual", "spike", "outlier", "suspicious"))
    is_cat_q = any(k in q for k in ("category", "categories", "department")) or (bool(matched_cats) and not is_stock_q and not is_price_q)

    # 1. STOCK / INVENTORY QUERIES (always checked BEFORE sales volume!)
    if is_stock_q:
        res = df_p.copy()
        if matched_cats:
            res = res[res["category"].isin(matched_cats)]
        if op == "lt" and thresh is not None:
            res = res[res["stock_quantity"] < thresh].sort_values("stock_quantity", ascending=True)
            sql_equiv = f"SELECT sku, product_name, category, stock_quantity, min_stock_level FROM products WHERE stock_quantity < {int(thresh)} ORDER BY stock_quantity ASC;"
            summary = f"Found {len(res)} product(s) with fewer than {int(thresh)} units in stock."
        elif op == "gt" and thresh is not None:
            res = res[res["stock_quantity"] > thresh].sort_values("stock_quantity", ascending=False)
            sql_equiv = f"SELECT sku, product_name, category, stock_quantity, min_stock_level FROM products WHERE stock_quantity > {int(thresh)} ORDER BY stock_quantity DESC;"
            summary = f"Found {len(res)} product(s) with more than {int(thresh)} units in stock."
        elif any(k in q for k in ("out of stock", "zero stock")):
            res = res[res["stock_quantity"] == 0]
            sql_equiv = "SELECT sku, product_name, category, stock_quantity, min_stock_level FROM products WHERE stock_quantity = 0;"
            summary = f"Found {len(res)} out-of-stock product(s)."
        elif any(k in q for k in ("reorder", "shortage", "restock", "below min", "low stock alert")):
            res = res[res["stock_quantity"] <= res["min_stock_level"]].sort_values("stock_quantity", ascending=True)
            sql_equiv = "SELECT sku, product_name, category, stock_quantity, min_stock_level FROM products WHERE stock_quantity <= min_stock_level ORDER BY stock_quantity ASC;"
            summary = f"Found {len(res)} product(s) at or below their minimum reorder threshold."
        elif direction == "desc":
            res = res.sort_values("stock_quantity", ascending=False).head(limit)
            sql_equiv = f"SELECT sku, product_name, category, stock_quantity, min_stock_level FROM products ORDER BY stock_quantity DESC LIMIT {limit};"
            top_item = res.iloc[0] if not res.empty else None
            summary = (
                f"Highest stock available: {top_item['product_name']} ({top_item['sku']}) with {int(top_item['stock_quantity'])} units."
                if top_item is not None else "No products found."
            )
        else:
            res = res.sort_values("stock_quantity", ascending=True).head(limit)
            sql_equiv = f"SELECT sku, product_name, category, stock_quantity, min_stock_level FROM products ORDER BY stock_quantity ASC LIMIT {limit};"
            low_item = res.iloc[0] if not res.empty else None
            summary = (
                f"Lowest stock available: {low_item['product_name']} ({low_item['sku']}) with {int(low_item['stock_quantity'])} units."
                if low_item is not None else "No products found."
            )
        cols = ["sku", "product_name", "category", "stock_quantity", "min_stock_level", "selling_price"]
        rows = res[[c for c in cols if c in res.columns]].to_dict(orient="records")

    # 2. PRICE / COST QUERIES
    elif is_price_q:
        col = "purchase_price" if "cost" in q or "purchase" in q else "selling_price"
        res = df_p.copy()
        if matched_cats:
            res = res[res["category"].isin(matched_cats)]
        if op == "lt" and thresh is not None:
            res = res[res[col] < thresh].sort_values(col, ascending=True)
            sql_equiv = f"SELECT sku, product_name, category, {col}, stock_quantity FROM products WHERE {col} < {thresh} ORDER BY {col} ASC;"
            summary = f"Found {len(res)} product(s) with {col.replace('_', ' ')} under \u20b9{thresh:,.2f}."
        elif op == "gt" and thresh is not None:
            res = res[res[col] > thresh].sort_values(col, ascending=False)
            sql_equiv = f"SELECT sku, product_name, category, {col}, stock_quantity FROM products WHERE {col} > {thresh} ORDER BY {col} DESC;"
            summary = f"Found {len(res)} product(s) with {col.replace('_', ' ')} above \u20b9{thresh:,.2f}."
        elif direction == "asc" or "cheap" in q:
            res = res.sort_values(col, ascending=True).head(limit)
            sql_equiv = f"SELECT sku, product_name, category, {col}, stock_quantity FROM products ORDER BY {col} ASC LIMIT {limit};"
            summary = f"Lowest-priced product: {res.iloc[0]['product_name']} (\u20b9{float(res.iloc[0][col]):,.2f})." if not res.empty else "No products found."
        else:
            res = res.sort_values(col, ascending=False).head(limit)
            sql_equiv = f"SELECT sku, product_name, category, {col}, stock_quantity FROM products ORDER BY {col} DESC LIMIT {limit};"
            summary = f"Highest-priced product: {res.iloc[0]['product_name']} (\u20b9{float(res.iloc[0][col]):,.2f})." if not res.empty else "No products found."
        cols = ["sku", "product_name", "category", "purchase_price", "selling_price", "stock_quantity"]
        rows = res[[c for c in cols if c in res.columns]].to_dict(orient="records")

    # 3. SPECIFIC PRODUCT / SKU LOOKUP
    elif matched_prods:
        skus = [str(r["sku"]) for r in matched_prods[:5]]
        sub_s = df_s[df_s["sku"].isin(skus)] if not df_s.empty else pd.DataFrame()
        if not sub_s.empty:
            grouped = (
                sub_s.groupby(["sku", "product_name", "category"], as_index=False)
                .agg(orders=("transaction_id", "count"), total_units=("quantity", "sum"), total_revenue=("revenue", "sum"), total_profit=("profit", "sum"))
            )
            grouped["total_revenue"] = grouped["total_revenue"].round(2)
            grouped["total_profit"] = grouped["total_profit"].round(2)
            rows = grouped.to_dict(orient="records")
        else:
            cols = ["sku", "product_name", "category", "stock_quantity", "selling_price"]
            rows = df_p[df_p["sku"].isin(skus)][[c for c in cols if c in df_p.columns]].to_dict(orient="records")
        sku_sql = ", ".join(f"'{s}'" for s in skus)
        sql_equiv = f"SELECT sku, product_name, category, COUNT(*) AS orders, SUM(quantity) AS total_units, SUM(revenue) AS total_revenue, SUM(profit) AS total_profit FROM sales WHERE sku IN ({sku_sql}) GROUP BY sku, product_name, category;"
        summary = f"Retrieved live metrics for {len(rows)} matching product(s)."

    # 4. MONTHLY TRENDS
    elif is_month_q:
        df_tmp = df_s.copy()
        df_tmp["month"] = pd.to_datetime(df_tmp["sale_date"]).dt.strftime("%Y-%m")
        grouped = (
            df_tmp.groupby("month", as_index=False)
            .agg(orders=("transaction_id", "count"), units=("quantity", "sum"), revenue=("revenue", "sum"), profit=("profit", "sum"))
            .sort_values("month")
        )
        grouped["revenue"] = grouped["revenue"].round(2)
        grouped["profit"] = grouped["profit"].round(2)
        sql_equiv = "SELECT strftime('%Y-%m', sale_date) AS month, COUNT(*) AS orders, SUM(quantity) AS units, SUM(revenue) AS revenue, SUM(profit) AS profit FROM sales GROUP BY month ORDER BY month;"
        rows = grouped.to_dict(orient="records")
        peak = grouped.sort_values("revenue", ascending=False).iloc[0] if not grouped.empty else None
        summary = f"Monthly trend across {len(rows)} months. Peak: {peak['month']} (\u20b9{peak['revenue']:,.2f})." if peak is not None else "No sales data available."

    # 5. CUSTOMERS
    elif is_cust_q:
        grouped = (
            df_s.groupby("customer_name", as_index=False)
            .agg(orders=("transaction_id", "count"), units=("quantity", "sum"), total_revenue=("revenue", "sum"))
            .sort_values("total_revenue", ascending=(direction == "asc"))
            .head(limit)
        )
        grouped["total_revenue"] = grouped["total_revenue"].round(2)
        rows = grouped.to_dict(orient="records")
        sql_equiv = f"SELECT customer_name, COUNT(*) AS orders, SUM(quantity) AS units, SUM(revenue) AS total_revenue FROM sales GROUP BY customer_name ORDER BY total_revenue {'ASC' if direction == 'asc' else 'DESC'} LIMIT {limit};"
        summary = f"Retrieved {len(rows)} customer(s) ordered by total revenue."

    # 6. ANOMALIES
    elif is_anom_q:
        anom_df = df_s[df_s.get("is_anomaly", 0) == 1] if "is_anomaly" in df_s.columns else df_s.nlargest(limit, "quantity")
        cols = ["transaction_id", "sale_date", "sku", "product_name", "quantity", "revenue"]
        rows = anom_df[[c for c in cols if c in anom_df.columns]].head(limit).to_dict(orient="records")
        sql_equiv = f"SELECT transaction_id, sale_date, sku, product_name, quantity, revenue FROM sales WHERE is_anomaly = 1 ORDER BY quantity DESC LIMIT {limit};"
        summary = f"Retrieved {len(rows)} statistically unusual sales transaction(s)."

    # 7. CATEGORY BREAKDOWN
    elif is_cat_q:
        sub = df_s[df_s["category"].isin(matched_cats)] if matched_cats and not df_s.empty else df_s
        grouped = (
            sub.groupby("category", as_index=False)
            .agg(transactions=("transaction_id", "count"), total_units=("quantity", "sum"), total_revenue=("revenue", "sum"), total_profit=("profit", "sum"))
            .sort_values("total_revenue", ascending=(direction == "asc"))
        )
        for col in ("total_revenue", "total_profit"):
            grouped[col] = grouped[col].round(2)
        sql_equiv = f"SELECT category, COUNT(*) AS transactions, SUM(quantity) AS total_units, SUM(revenue) AS total_revenue, SUM(profit) AS total_profit FROM sales GROUP BY category ORDER BY total_revenue {'ASC' if direction == 'asc' else 'DESC'};"
        rows = grouped.to_dict(orient="records")
        summary = f"Category breakdown across {len(rows)} category row(s)."

    # 8. PROFIT / REVENUE / UNITS SOLD
    else:
        sort_col = "total_profit" if is_profit_q else ("total_revenue" if is_rev_q else "total_units")
        asc = (direction == "asc")
        grouped = (
            df_s.groupby(["sku", "product_name", "category"], as_index=False)
            .agg(total_units=("quantity", "sum"), total_revenue=("revenue", "sum"), total_profit=("profit", "sum"))
            .sort_values(sort_col, ascending=asc)
            .head(limit)
        )
        for col in ("total_revenue", "total_profit"):
            grouped[col] = grouped[col].round(2)
        sql_equiv = f"SELECT sku, product_name, category, SUM(quantity) AS total_units, SUM(revenue) AS total_revenue, SUM(profit) AS total_profit FROM sales GROUP BY sku, product_name, category ORDER BY {sort_col} {'ASC' if asc else 'DESC'} LIMIT {limit};"
        rows = grouped.to_dict(orient="records")
        order_word = "lowest" if asc else "top"
        metric_word = sort_col.replace("total_", "")
        summary = f"Retrieved {order_word} {len(rows)} product(s) by {metric_word}."

    return {
        "question": question,
        "translated_query": sql_equiv,
        "explanation": summary,
        "record_count": len(rows),
        "results": rows,
        "responsible_ai_notice": RESPONSIBLE_AI_NOTICE,
    }


def chat_with_inventory_ai(message: str, products: list[dict] | None = None, sales: list[dict] | None = None) -> dict:
    df_p, df_s = _get_frames(products, sales)
    q = message.lower().strip()
    direction = _detect_direction(q)
    matched_cats, matched_prods = _match_entities(q, df_p)

    if df_p.empty and df_s.empty:
        return {
            "reply": "No dataset is currently loaded. Upload a CSV or click **Restore Default Dataset** on the Data Upload page to start.",
            "intent": "empty_dataset",
            "grounded_on_live_data": True,
            "prompt_engineering": get_prompt_engineering_examples(df_p, df_s),
            "responsible_ai_notice": RESPONSIBLE_AI_NOTICE,
        }

    is_stock_q = any(k in q for k in ("stock", "inventory", "available", "on hand", "units left", "reorder", "shortage", "restock", "alert", "out of stock", "overstock"))
    is_price_q = any(k in q for k in ("price", "cost", "expensive", "cheap", "cheapest", "costliest"))
    low_stock = df_p[df_p["stock_quantity"] <= df_p["min_stock_level"]].sort_values("stock_quantity") if not df_p.empty else pd.DataFrame()
    total_stock_val = float((df_p["stock_quantity"] * df_p["purchase_price"]).sum()) if not df_p.empty else 0.0
    total_retail_val = float((df_p["stock_quantity"] * df_p["selling_price"]).sum()) if not df_p.empty else 0.0
    total_rev = float(df_s["revenue"].sum()) if not df_s.empty else 0.0
    total_profit = float(df_s["profit"].sum()) if not df_s.empty else 0.0
    margin_pct = (total_profit / total_rev * 100.0) if total_rev > 0 else 0.0

    # 1. STOCK AVAILABILITY (highest / lowest / reorder / low stock)
    if is_stock_q:
        if any(k in q for k in ("reorder", "restock", "alert", "shortage", "below min")):
            if low_stock.empty:
                grounded_reply = "All products are currently above their minimum stock thresholds. No immediate reorders are required."
            else:
                lines = [f"**{len(low_stock)} product(s)** are at or below minimum stock and need reordering:"]
                for _, r in low_stock.iterrows():
                    rec = max(int(r["min_stock_level"]), int(r["min_stock_level"]) * 2 - int(r["stock_quantity"]))
                    lines.append(f"- **{r['product_name']} ({r['sku']})**: **{int(r['stock_quantity'])}** on hand (Min: {int(r['min_stock_level'])}) \u2192 Reorder **+{rec} units**")
                grounded_reply = "\n".join(lines)
            intent = "reorder_recommendations"
        elif direction == "desc":
            top_s = df_p.sort_values("stock_quantity", ascending=False).head(5)
            lines = [f"**Highest stock available** right now is **{top_s.iloc[0]['product_name']} ({top_s.iloc[0]['sku']})** with **{int(top_s.iloc[0]['stock_quantity'])} units**. Top 5 stocked items:"]
            for idx, (_, r) in enumerate(top_s.iterrows(), 1):
                lines.append(f"{idx}. **{r['product_name']} ({r['sku']})** \u2014 **{int(r['stock_quantity'])} units** on hand (Min: {int(r['min_stock_level'])})")
            grounded_reply = "\n".join(lines)
            intent = "highest_stock"
        else:
            bot_s = df_p.sort_values("stock_quantity", ascending=True).head(5)
            lines = [f"**Lowest stock available** right now is **{bot_s.iloc[0]['product_name']} ({bot_s.iloc[0]['sku']})** with **{int(bot_s.iloc[0]['stock_quantity'])} units**. Bottom 5 stocked items:"]
            for idx, (_, r) in enumerate(bot_s.iterrows(), 1):
                lines.append(f"{idx}. **{r['product_name']} ({r['sku']})** \u2014 **{int(r['stock_quantity'])} units** on hand (Min: {int(r['min_stock_level'])})")
            grounded_reply = "\n".join(lines)
            intent = "lowest_stock"

    # 2. PRICE QUERIES
    elif is_price_q:
        col = "purchase_price" if "cost" in q or "purchase" in q else "selling_price"
        asc = (direction == "asc" or "cheap" in q)
        p_df = df_p.sort_values(col, ascending=asc).head(5)
        lbl = "Lowest" if asc else "Highest"
        lines = [f"**{lbl} {col.replace('_', ' ')} items:**"]
        for idx, (_, r) in enumerate(p_df.iterrows(), 1):
            lines.append(f"{idx}. **{r['product_name']} ({r['sku']})** \u2014 \u20b9{float(r[col]):,.2f} (Stock: {int(r['stock_quantity'])})")
        grounded_reply = "\n".join(lines)
        intent = "price_lookup"

    # 3. SPECIFIC PRODUCT / SKU LOOKUP
    elif matched_prods:
        lines = []
        for r in matched_prods[:4]:
            sku = r["sku"]
            s_sub = df_s[df_s["sku"] == sku] if not df_s.empty else pd.DataFrame()
            sold = int(s_sub["quantity"].sum()) if not s_sub.empty else 0
            rev = float(s_sub["revenue"].sum()) if not s_sub.empty else 0.0
            prof = float(s_sub["profit"].sum()) if not s_sub.empty else 0.0
            status = "Low Stock" if int(r["stock_quantity"]) <= int(r["min_stock_level"]) else "Healthy"
            lines.append(
                f"**{r['product_name']} ({sku})** \u2014 {r['category']}\n"
                f"- Stock: **{int(r['stock_quantity'])}** units (Min: {int(r['min_stock_level'])}, Status: **{status}**)\n"
                f"- Pricing: Cost \u20b9{float(r['purchase_price']):,.2f} | Selling \u20b9{float(r['selling_price']):,.2f}\n"
                f"- Sales: **{sold:,} units** | Revenue: **\u20b9{rev:,.2f}** | Profit: **\u20b9{prof:,.2f}**"
            )
        grounded_reply = "\n\n".join(lines)
        intent = "product_lookup"

    # 4. CATEGORY PERFORMANCE
    elif matched_cats or any(k in q for k in ("category", "categories", "department", "segment")):
        sub = df_s[df_s["category"].isin(matched_cats)] if matched_cats and not df_s.empty else df_s
        cat_df = sub.groupby("category", as_index=False).agg(units=("quantity", "sum"), revenue=("revenue", "sum"), profit=("profit", "sum")).sort_values("revenue", ascending=False)
        lines = ["**Category Performance (Live Data):**"]
        for _, r in cat_df.iterrows():
            m = (r["profit"] / r["revenue"] * 100.0) if r["revenue"] > 0 else 0.0
            lines.append(f"- **{r['category']}**: {int(r['units']):,} units | Revenue \u20b9{r['revenue']:,.2f} | Profit \u20b9{r['profit']:,.2f} ({m:.1f}% margin)")
        grounded_reply = "\n".join(lines)
        intent = "category_analysis"

    # 5. MONTHLY TRENDS
    elif any(k in q for k in ("month", "monthly", "trend", "peak", "growth")):
        df_tmp = df_s.copy()
        df_tmp["month"] = pd.to_datetime(df_tmp["sale_date"]).dt.strftime("%Y-%m")
        m_df = df_tmp.groupby("month", as_index=False).agg(orders=("transaction_id", "count"), revenue=("revenue", "sum"), profit=("profit", "sum")).sort_values("month")
        lines = ["**Monthly Revenue & Profit Trend:**"]
        for _, r in m_df.iterrows():
            lines.append(f"- **{r['month']}**: {int(r['orders'])} orders | Revenue \u20b9{r['revenue']:,.2f} | Profit \u20b9{r['profit']:,.2f}")
        if not m_df.empty:
            peak = m_df.sort_values("revenue", ascending=False).iloc[0]
            lines.append(f"\nPeak month: **{peak['month']}** (\u20b9{peak['revenue']:,.2f}).")
        grounded_reply = "\n".join(lines)
        intent = "monthly_trend"

    # 6. MARGINS / AOV / VALUATION
    elif any(k in q for k in ("margin", "profitability", "average order", "aov", "valuation", "worth")):
        aov = (total_rev / len(df_s)) if not df_s.empty else 0.0
        grounded_reply = (
            f"**Financial & Valuation Breakdown:**\n"
            f"- **Inventory Cost Value:** \u20b9{total_stock_val:,.2f}\n"
            f"- **Retail Value (Potential):** \u20b9{total_retail_val:,.2f}\n"
            f"- **Cumulative Revenue:** \u20b9{total_rev:,.2f} across **{len(df_s):,}** orders (Avg Order: **\u20b9{aov:,.2f}**)\n"
            f"- **Net Profit:** \u20b9{total_profit:,.2f} (**{margin_pct:.2f}%** gross margin)"
        )
        intent = "financial_metrics"

    # 7. ANOMALIES
    elif any(k in q for k in ("anomal", "unusual", "spike", "outlier", "suspicious")):
        anom_df = df_s[df_s.get("is_anomaly", 0) == 1] if "is_anomaly" in df_s.columns else pd.DataFrame()
        if anom_df.empty:
            grounded_reply = "No statistical sales anomalies are currently flagged."
        else:
            lines = [f"**{len(anom_df)} flagged anomaly transaction(s)**. Top 5 by quantity:"]
            for _, r in anom_df.sort_values("quantity", ascending=False).head(5).iterrows():
                lines.append(f"- **{r['transaction_id']}** ({r['sale_date']}): {r['product_name']} \u00d7 **{int(r['quantity'])}** (\u20b9{float(r['revenue']):,.2f})")
            grounded_reply = "\n".join(lines)
        intent = "anomaly_review"

    # 8. TOP / BEST SELLERS vs SLOW MOVERS (sales performance)
    elif any(k in q for k in ("slow", "no movement", "dead", "worst", "least sold")):
        bottom5 = df_s.groupby(["sku", "product_name"], as_index=False).agg(units=("quantity", "sum"), revenue=("revenue", "sum")).sort_values("units", ascending=True).head(5)
        lines = ["**Slowest-moving products by units sold:**"]
        for _, r in bottom5.iterrows():
            lines.append(f"- **{r['product_name']} ({r['sku']})**: {int(r['units'])} units sold (\u20b9{r['revenue']:,.2f})")
        grounded_reply = "\n".join(lines)
        intent = "slow_moving_inventory"

    elif any(k in q for k in ("top", "best", "profit", "revenue", "selling", "fast", "popular")):
        top5 = df_s.groupby(["sku", "product_name"], as_index=False).agg(units=("quantity", "sum"), revenue=("revenue", "sum"), profit=("profit", "sum")).sort_values("revenue", ascending=False).head(5)
        lines = [f"Top 5 revenue performers across **{len(df_s):,}** sales:"]
        for idx, (_, r) in enumerate(top5.iterrows(), 1):
            lines.append(f"{idx}. **{r['product_name']} ({r['sku']})** \u2014 {int(r['units'])} units | Rev \u20b9{r['revenue']:,.2f} | Profit \u20b9{r['profit']:,.2f}")
        grounded_reply = "\n".join(lines)
        intent = "product_performance"

    else:
        grounded_reply = (
            f"**Live Inventory & Sales Snapshot:**\n"
            f"- **Active Catalog:** {len(df_p)} SKUs | Cost Value: **\u20b9{total_stock_val:,.2f}** | Retail: **\u20b9{total_retail_val:,.2f}**\n"
            f"- **Cumulative Sales:** {len(df_s):,} orders | Revenue: **\u20b9{total_rev:,.2f}** | Profit: **\u20b9{total_profit:,.2f}** ({margin_pct:.1f}%)\n"
            f"- **Low-Stock Alerts:** **{len(low_stock)} SKU(s)** at/below minimum threshold.\n\n"
            f"Try asking: *Which product has the lowest stock?*, *Highest stock available*, *Most expensive product*, *Compare categories*, or *How is ProBook 15 performing?*"
        )
        intent = "executive_summary"

    llm_prompt = (
        "Role: Retail Inventory & Supply Chain AI Assistant.\n"
        "Rule: Use ONLY the verified facts below. Do NOT change or invent any numbers.\n"
        f"User Question: {message}\n"
        f"Verified Data:\n{grounded_reply}\n"
        "Provide a concise, executive-ready answer."
    )
    polished = _optional_gemini_polish(llm_prompt)
    return {
        "reply": polished or grounded_reply,
        "intent": intent,
        "grounded_on_live_data": True,
        "prompt_engineering": get_prompt_engineering_examples(df_p, df_s),
        "responsible_ai_notice": RESPONSIBLE_AI_NOTICE,
    }


def generate_ai_report(report_type: str = "inventory_health", products: list[dict] | None = None, sales: list[dict] | None = None) -> dict:
    df_p, df_s = _get_frames(products, sales)
    total_skus = int(len(df_p))
    stock_cost_val = round(float((df_p["stock_quantity"] * df_p["purchase_price"]).sum()), 2) if not df_p.empty else 0.0
    low_stock_df = df_p[df_p["stock_quantity"] <= df_p["min_stock_level"]].sort_values("stock_quantity") if not df_p.empty else pd.DataFrame()
    total_rev = round(float(df_s["revenue"].sum()), 2) if not df_s.empty else 0.0
    total_prof = round(float(df_s["profit"].sum()), 2) if not df_s.empty else 0.0
    margin_pct = round((total_prof / total_rev * 100.0), 2) if total_rev > 0 else 0.0

    prod_perf = (
        df_s.groupby(["sku", "product_name", "category"], as_index=False)
        .agg(units_sold=("quantity", "sum"), revenue=("revenue", "sum"), profit=("profit", "sum"))
        .sort_values("revenue", ascending=False)
    ) if not df_s.empty else pd.DataFrame()

    top_product = prod_perf.iloc[0]["product_name"] if not prod_perf.empty else "N/A"
    slow_product = prod_perf.sort_values("units_sold", ascending=True).iloc[0]["product_name"] if not prod_perf.empty else "N/A"
    low_stock_top = ", ".join(low_stock_df["product_name"].head(3).tolist()) if not low_stock_df.empty else "None"

    if not df_s.empty:
        df_s["year_month"] = pd.to_datetime(df_s["sale_date"]).dt.strftime("%Y-%m")
        monthly = df_s.groupby("year_month", as_index=False).agg(revenue=("revenue", "sum"), profit=("profit", "sum")).sort_values("year_month")
        latest_month = monthly.iloc[-1]["year_month"]
        latest_month_rev = round(float(monthly.iloc[-1]["revenue"]), 2)
        peak_row = monthly.sort_values("revenue", ascending=False).iloc[0]
        cat_top = df_s.groupby("category", as_index=False).agg(revenue=("revenue", "sum")).sort_values("revenue", ascending=False).iloc[0]
    else:
        monthly = pd.DataFrame()
        latest_month, latest_month_rev, peak_row, cat_top = "N/A", 0.0, None, None

    titles = {
        "monthly_sales": "Monthly Sales & Revenue Performance Report",
        "inventory_health": "Comprehensive Inventory Valuation & Stock Health Report",
        "low_stock": "Critical Low-Stock & Reorder Action Report",
        "product_performance": "SKU & Category Profitability Performance Report",
        "business_recommendations": "AI Strategic Inventory & Pricing Recommendations",
    }
    title = titles.get(report_type, titles["inventory_health"])

    table_rows = []
    if report_type == "low_stock" and not low_stock_df.empty:
        for _, r in low_stock_df.iterrows():
            table_rows.append({
                "sku": r["sku"],
                "product_name": r["product_name"],
                "category": r["category"],
                "current_stock": int(r["stock_quantity"]),
                "min_stock": int(r["min_stock_level"]),
                "suggested_order": int(max(r["min_stock_level"], r["min_stock_level"] * 2 - r["stock_quantity"])),
            })
    elif report_type == "monthly_sales" and not monthly.empty:
        for _, r in monthly.iterrows():
            table_rows.append({
                "month": r["year_month"],
                "revenue": round(float(r["revenue"]), 2),
                "profit": round(float(r["profit"]), 2),
            })
    elif not prod_perf.empty:
        for _, r in prod_perf.head(10).iterrows():
            table_rows.append({
                "sku": r["sku"],
                "product_name": r["product_name"],
                "category": r["category"],
                "units_sold": int(r["units_sold"]),
                "revenue": round(float(r["revenue"]), 2),
                "profit": round(float(r["profit"]), 2),
            })

    trends = []
    if peak_row is not None:
        trends.append(f"Peak revenue month in the active dataset is {peak_row['year_month']} at \u20b9{float(peak_row['revenue']):,.2f}.")
    if cat_top is not None:
        share = (float(cat_top["revenue"]) / total_rev * 100.0) if total_rev > 0 else 0.0
        trends.append(f"Top category is {cat_top['category']}, contributing \u20b9{float(cat_top['revenue']):,.2f} ({share:.1f}% of revenue).")
    if not prod_perf.empty:
        trends.append(f"Highest revenue SKU is {top_product}; slowest-moving SKU by unit volume is {slow_product}.")

    recs = []
    if not low_stock_df.empty:
        recs.append(f"Restock the {len(low_stock_df)} low-stock SKU(s) immediately, prioritizing: {low_stock_top}.")
    else:
        recs.append("All active SKUs are above minimum stock levels; maintain current reorder cadence.")
    recs.append(f"Consider targeted promotional bundles for slow-moving items such as {slow_product} to accelerate turnover.")
    recs.append("Review flagged statistical sales spikes weekly to separate bulk B2B orders from manual entry errors.")

    return {
        "report_type": report_type,
        "title": title,
        "generated_at_utc": datetime.now(timezone.utc).isoformat(),
        "summary": (
            f"Across {total_skus} active SKUs (inventory valuation \u20b9{stock_cost_val:,.2f}), cumulative revenue reached "
            f"\u20b9{total_rev:,.2f} with a {margin_pct}% gross profit margin. {len(low_stock_df)} item(s) are currently in low-stock status."
        ),
        "key_findings": [
            f"Top revenue-generating product: {top_product}.",
            f"Latest recorded month ({latest_month}) achieved \u20b9{latest_month_rev:,.2f} in sales revenue.",
            f"{len(low_stock_df)} SKU(s) have fallen at or below minimum safety stock thresholds.",
        ],
        "trends": trends,
        "recommendations": recs,
        "statistics": {
            "total_products": total_skus,
            "inventory_value_cost": stock_cost_val,
            "total_revenue": total_rev,
            "total_profit": total_prof,
            "gross_margin_pct": margin_pct,
            "low_stock_count": int(len(low_stock_df)),
        },
        "table_data": table_rows,
        "responsible_ai_notice": RESPONSIBLE_AI_NOTICE,
    }