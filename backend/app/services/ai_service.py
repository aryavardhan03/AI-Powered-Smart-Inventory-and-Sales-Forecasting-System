import os
import re
from datetime import datetime, timedelta, timezone
import pandas as pd

DATA_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "..", "data"))

RESPONSIBLE_AI_NOTICE = (
    "Data-Grounded AI Output: All figures above are retrieved directly from live inventory and sales records. "
    "AI forecasts and reorder quantities serve as decision-support recommendations and should be verified by an inventory manager."
)

MONTH_MAP = {
    "jan": "01", "january": "01", "feb": "02", "february": "02", "mar": "03", "march": "03",
    "apr": "04", "april": "04", "may": "05", "jun": "06", "june": "06", "jul": "07", "july": "07",
    "aug": "08", "august": "08", "sep": "09", "sept": "09", "september": "09",
    "oct": "10", "october": "10", "nov": "11", "november": "11", "dec": "12", "december": "12",
}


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


def _has_word(q: str, words: tuple[str, ...]) -> bool:
    for w in words:
        if " " in w:
            if w in q:
                return True
        elif re.search(rf"\b{re.escape(w)}\b", q):
            return True
    return False


def _normalize_numbers(text: str) -> str:
    """Normalizes 5,000 -> 5000, 2k -> 2000, 1.5l/lakhs -> 150000, 1cr -> 10000000."""
    s = re.sub(r"(\d),(\d{3})", r"\1\2", text)
    s = re.sub(r"(\d),(\d{2})", r"\1\2", s)  # Indian commas e.g. 1,50,000
    s = re.sub(r"(\d+(?:\.\d+)?)\s*cr(?:ore)?s?\b", lambda m: str(int(float(m.group(1)) * 10000000)), s)
    s = re.sub(r"(\d+(?:\.\d+)?)\s*(?:l|lac|lakh|lakhs)\b", lambda m: str(int(float(m.group(1)) * 100000)), s)
    s = re.sub(r"(\d+(?:\.\d+)?)\s*k\b", lambda m: str(int(float(m.group(1)) * 1000)), s)
    s = s.replace("\u20b9", " ").replace("rs.", " ").replace("rs ", " ").replace("inr ", " ")
    return s


def _mask_ids_and_dates(q: str) -> str:
    """Masks SKU codes, invoice IDs, barcodes, and ISO dates before parsing numeric filters."""
    m = re.sub(r"\bsku[-_ ]?\d+\b", " [sku] ", q)
    m = re.sub(r"\binv[-_ ]?\d+(?:[-_]\w+)?\b", " [inv] ", m)
    m = re.sub(r"\b20\d{2}-\d{2}(?:-\d{2})?\b", " [date] ", m)
    m = re.sub(r"\b\d{8,}\b", " [barcode] ", m)
    return m


def _detect_direction(q: str) -> str | None:
    asc_terms = (
        "low", "lower", "lowest", "least", "min", "minimum", "small", "smaller", "smallest",
        "few", "fewer", "fewest", "bottom", "worst", "slow", "slower", "slowest",
        "running out", "running low", "scarce", "scarcest", "almost out", "nearly empty",
        "depleted", "critical", "cheap", "cheaper", "cheapest", "inexpensive", "affordable",
        "understock", "understocked", "short", "shortage", "asc", "ascending",
    )
    desc_terms = (
        "high", "higher", "highest", "most", "max", "maximum", "large", "larger", "largest",
        "big", "bigger", "biggest", "top", "best", "great", "greater", "greatest",
        "excess", "overstock", "overstocked", "surplus", "abundant", "plenty", "lots of",
        "well stocked", "heavily stocked", "full stock", "heavy stock", "expensive",
        "costliest", "priciest", "costly", "fastest", "fast", "popular", "desc", "descending",
    )
    has_asc = _has_word(q, asc_terms)
    has_desc = _has_word(q, desc_terms)
    if has_desc and not has_asc:
        return "desc"
    if has_asc and not has_desc:
        return "asc"
    if has_asc and has_desc:
        for w in ("highest", "high", "overstock", "most", "maximum", "max", "top", "best"):
            if re.search(rf"\b{w}\b", q):
                return "desc"
        return "asc"
    return None


def _extract_days_window(q_clean: str) -> int | None:
    m = re.search(r"\b(?:last|past)\s+(\d+)\s*days?\b", q_clean)
    if m:
        return max(1, min(3650, int(m.group(1))))
    if "this week" in q_clean or "last week" in q_clean or "past week" in q_clean:
        return 7
    return None


def _extract_range_or_threshold(q_clean: str):
    m = re.search(r"\bbetween\s+(\d+(?:\.\d+)?)\s*(?:%|percent)?\s+(?:and|to|-)\s+(\d+(?:\.\d+)?)\s*(?:%|percent)?", q_clean)
    if m:
        lo, hi = float(m.group(1)), float(m.group(2))
        return "between", (min(lo, hi), max(lo, hi))
    patterns = [
        ("ge", r"(?:at least|minimum of|minimum|min|>=|or more)\s*(\d+(?:\.\d+)?)"),
        ("le", r"(?:at most|maximum of|maximum|max|up to|<=|or less|or fewer)\s*(\d+(?:\.\d+)?)"),
        ("lt", r"(?:less than|below|under|fewer than|lower than|<)\s*(\d+(?:\.\d+)?)"),
        ("gt", r"(?:more than|greater than|above|over|higher than|>)\s*(\d+(?:\.\d+)?)"),
    ]
    for op, pat in patterns:
        m = re.search(pat, q_clean)
        if m:
            return op, float(m.group(1))
    return None, None


def _extract_limit(q_clean: str, has_threshold: bool, default: int = 10) -> int:
    # Matches: "top 5", "bottom 3", "first 5", "5 highest", "5 lowest", "show 7"
    m = re.search(r"\b(?:top|bottom|first|last|show|limit|get|give me|list)\s+(\d+)\b", q_clean)
    if m:
        return max(1, min(50, int(m.group(1))))
    m = re.search(r"\b(\d+)\s+(?:top|best|highest|lowest|most|least|worst|cheapest|expensive|slowest|fastest)\b", q_clean)
    if m:
        return max(1, min(50, int(m.group(1))))
    # Standalone small integer when there is NO threshold/range operator (avoid "last N days")
    if not has_threshold and not _extract_days_window(q_clean):
        nums = [int(n) for n in re.findall(r"\b(\d+)\b", q_clean)]
        if len(nums) == 1 and 1 <= nums[0] <= 25:
            return nums[0]
    return default


def _detect_month(q: str) -> str | None:
    m = re.search(r"\b(20\d{2}-\d{2})\b", q)
    if m:
        return m.group(1)
    for name, num in MONTH_MAP.items():
        if re.search(rf"\b{name}\b", q):
            return f"-{num}"
    return None


def _match_entities(q: str, df_p: pd.DataFrame, df_s: pd.DataFrame):
    matched_cats, matched_suppliers, matched_customers, matched_prods = [], [], [], []
    if not df_p.empty and "category" in df_p.columns:
        matched_cats = [c for c in sorted(df_p["category"].dropna().unique()) if c.lower() in q]
    if not df_p.empty and "supplier" in df_p.columns:
        matched_suppliers = [s for s in sorted(df_p["supplier"].dropna().unique()) if s.lower() in q]
    if not df_s.empty and "customer_name" in df_s.columns:
        matched_customers = [c for c in sorted(df_s["customer_name"].dropna().unique()) if c.lower() in q]
    if not df_p.empty:
        for _, r in df_p.iterrows():
            sku = str(r.get("sku", "")).lower()
            bc = str(r.get("barcode", "")).lower()
            name = str(r.get("product_name", "")).lower()
            if (sku and sku in q) or (bc and len(bc) >= 5 and bc in q):
                matched_prods.append(r)
                continue
            words = [w for w in re.findall(r"[a-z0-9]+", name) if len(w) >= 4]
            hits = sum(1 for w in words if re.search(rf"\b{re.escape(w)}\b", q))
            if words and hits >= max(1, min(2, len(words))):
                matched_prods.append(r)
    return matched_cats, matched_suppliers, matched_customers, matched_prods


def _apply_op(series: pd.Series, op: str, thresh):
    if op == "between":
        return (series >= thresh[0]) & (series <= thresh[1])
    if op == "lt":
        return series < thresh
    if op == "le":
        return series <= thresh
    if op == "gt":
        return series > thresh
    if op == "ge":
        return series >= thresh
    return pd.Series([True] * len(series), index=series.index)


def _op_sql(col: str, op: str, thresh) -> str:
    if op == "between":
        return f"{col} BETWEEN {thresh[0]:g} AND {thresh[1]:g}"
    sym = {"lt": "<", "le": "<=", "gt": ">", "ge": ">="}[op]
    return f"{col} {sym} {thresh:g}"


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


def run_nl_analytics(question: str, products: list[dict] | None = None, sales: list[dict] | None = None) -> dict:
    df_p, df_s = _get_frames(products, sales)
    raw_q = question.lower().strip()
    q_norm = _normalize_numbers(raw_q)
    q_clean = _mask_ids_and_dates(q_norm)

    op, thresh = _extract_range_or_threshold(q_clean)
    days_win = _extract_days_window(q_clean)
    limit = _extract_limit(q_clean, has_threshold=(op is not None), default=10)
    direction = _detect_direction(raw_q)
    month_filter = _detect_month(raw_q)
    matched_cats, matched_suppliers, matched_customers, matched_prods = _match_entities(raw_q, df_p, df_s)

    if df_p.empty and df_s.empty:
        return {
            "question": question,
            "translated_query": "-- No active dataset records loaded",
            "explanation": "The active dataset is empty. Upload a CSV or restore the Default Dataset to run analytics.",
            "record_count": 0,
            "results": [],
            "responsible_ai_notice": RESPONSIBLE_AI_NOTICE,
        }

    # Optional date-window filter applied to sales dataframe when "last N days" is mentioned
    df_s_win = df_s.copy()
    date_note = ""
    if days_win is not None and not df_s.empty and "sale_date" in df_s.columns:
        dt_series = pd.to_datetime(df_s_win["sale_date"], errors="coerce")
        anchor = dt_series.max()
        if pd.notna(anchor):
            cutoff = anchor - timedelta(days=days_win)
            df_s_win = df_s_win[dt_series >= cutoff]
            date_note = f" (last {days_win} days from {cutoff.strftime('%Y-%m-%d')} to {anchor.strftime('%Y-%m-%d')})"

    is_stock_q = _has_word(raw_q, (
        "stock", "stocks", "stocked", "stocking", "inventory", "available", "on hand",
        "units left", "reorder", "shortage", "restock", "out of stock", "overstock",
        "overstocked", "surplus", "safety stock", "understock", "understocked", "warehouse",
    ))
    is_stock_val_q = is_stock_q and _has_word(raw_q, ("value", "worth", "valuation", "capital", "money", "cost value"))
    is_price_q = _has_word(raw_q, ("price", "prices", "priced", "pricing", "cost", "costs", "expensive", "cheap", "cheaper", "cheapest", "costliest", "priciest", "mrp"))
    is_discount_q = _has_word(raw_q, ("discount", "discounts", "discounted", "off", "markdown"))
    is_unit_margin_q = _has_word(raw_q, ("margin", "markup")) and not _has_word(raw_q, ("category", "month", "overall", "total"))
    is_supplier_q = _has_word(raw_q, ("supplier", "suppliers", "vendor", "vendors")) or bool(matched_suppliers)
    is_cust_q = _has_word(raw_q, ("customer", "customers", "buyer", "buyers", "client", "clients", "account")) or bool(matched_customers)
    is_promo_q = _has_word(raw_q, ("promo", "promotion", "promotions", "promotional")) and not is_discount_q
    is_weekend_q = _has_word(raw_q, ("weekend", "weekday", "day of week", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday", "sunday"))
    is_month_q = _has_word(raw_q, ("month", "monthly", "trend", "over time", "peak month")) or bool(month_filter)
    is_anom_q = _has_word(raw_q, ("anomal", "anomaly", "anomalies", "abnormal", "risky", "risk", "fraud", "malicious", "unusual", "spike", "spikes", "outlier", "outliers", "suspicious"))
    is_profit_q = _has_word(raw_q, ("profit", "profits", "profitable", "profitability", "earn", "earnings"))
    is_rev_q = _has_word(raw_q, ("revenue", "turnover", "sales value"))
    is_cat_q = _has_word(raw_q, ("category", "categories", "department", "segment")) or (bool(matched_cats) and not is_stock_q and not is_price_q and not is_supplier_q and not is_discount_q)
    is_count_q = _has_word(raw_q, ("how many", "count", "total number")) and op is None and direction is None and not is_stock_q and not is_anom_q and not is_discount_q

    # 1. DISCOUNT / RISK TRANSACTIONS (numeric filter e.g. "discount > 15%")
    if (is_discount_q or is_anom_q) and not df_s_win.empty:
        res = df_s_win.copy()
        if is_discount_q:
            if op is not None:
                res = res[_apply_op(res["discount_pct"], op, thresh)].sort_values("discount_pct", ascending=(op in ("lt", "le")))
                cond = _op_sql("discount_pct", op, thresh)
            else:
                res = res[res["discount_pct"] >= 10.0].sort_values(["discount_pct", "quantity"], ascending=[False, False])
                cond = "discount_pct >= 10"
            sql_equiv = f"SELECT transaction_id, sale_date, sku, product_name, customer_name, quantity, discount_pct, revenue, profit FROM sales WHERE {cond} ORDER BY discount_pct DESC LIMIT {limit};"
            res = res.head(limit)
            rows = res[["transaction_id", "sale_date", "sku", "product_name", "customer_name", "quantity", "discount_pct", "revenue", "profit"]].to_dict(orient="records")
            summary = f"Found {len(rows)} sale(s) matching discount filter ({cond}){date_note}."
        else:
            anom_mask = (res.get("is_anomaly", 0) == 1) | (res["discount_pct"] >= 15.0)
            res = res[anom_mask].sort_values(["discount_pct", "quantity"], ascending=[False, False]).head(limit)
            sql_equiv = f"SELECT transaction_id, sale_date, sku, product_name, customer_name, quantity, discount_pct, revenue, profit FROM sales WHERE is_anomaly = 1 OR discount_pct >= 15 ORDER BY discount_pct DESC, quantity DESC LIMIT {limit};"
            rows = res[["transaction_id", "sale_date", "sku", "product_name", "customer_name", "quantity", "discount_pct", "revenue", "profit"]].to_dict(orient="records")
            summary = f"Retrieved {len(rows)} flagged/risky/abnormal sales transaction(s){date_note}."

    # 2. STOCK VALUE BY PRODUCT
    elif is_stock_val_q and not df_p.empty:
        res = df_p.copy()
        res["stock_value_cost"] = (res["stock_quantity"] * res["purchase_price"]).round(2)
        res["retail_value"] = (res["stock_quantity"] * res["selling_price"]).round(2)
        asc = (direction == "asc")
        res = res.sort_values("stock_value_cost", ascending=asc).head(limit)
        sql_equiv = f"SELECT sku, product_name, category, stock_quantity, ROUND(stock_quantity * purchase_price, 2) AS stock_value_cost, ROUND(stock_quantity * selling_price, 2) AS retail_value FROM products ORDER BY stock_value_cost {'ASC' if asc else 'DESC'} LIMIT {limit};"
        rows = res[["sku", "product_name", "category", "stock_quantity", "stock_value_cost", "retail_value"]].to_dict(orient="records")
        summary = f"Top {len(rows)} product(s) by {'lowest' if asc else 'highest'} inventory cost value."

    # 3. STOCK / INVENTORY QUANTITY
    elif is_stock_q and not df_p.empty:
        res = df_p.copy()
        if matched_cats:
            res = res[res["category"].isin(matched_cats)]
        if matched_suppliers:
            res = res[res["supplier"].isin(matched_suppliers)]
        if op is not None:
            mask = _apply_op(res["stock_quantity"], op, thresh)
            asc = (op in ("lt", "le") or direction == "asc")
            res = res[mask].sort_values("stock_quantity", ascending=asc)
            cond = _op_sql("stock_quantity", op, thresh)
            sql_equiv = f"SELECT sku, product_name, category, stock_quantity, min_stock_level FROM products WHERE {cond} ORDER BY stock_quantity {'ASC' if asc else 'DESC'};"
            summary = f"Found {len(res)} product(s) where {cond}."
        elif any(k in raw_q for k in ("out of stock", "zero stock")):
            res = res[res["stock_quantity"] == 0]
            sql_equiv = "SELECT sku, product_name, category, stock_quantity, min_stock_level FROM products WHERE stock_quantity = 0;"
            summary = f"Found {len(res)} out-of-stock product(s)."
        elif any(k in raw_q for k in ("reorder", "shortage", "restock", "below min", "low stock alert", "needs restock", "need restock")):
            res = res[res["stock_quantity"] <= res["min_stock_level"]].sort_values("stock_quantity", ascending=True)
            sql_equiv = "SELECT sku, product_name, category, stock_quantity, min_stock_level FROM products WHERE stock_quantity <= min_stock_level ORDER BY stock_quantity ASC;"
            summary = f"Found {len(res)} product(s) at or below their minimum reorder threshold."
        elif direction == "desc":
            res = res.sort_values("stock_quantity", ascending=False).head(limit)
            sql_equiv = f"SELECT sku, product_name, category, stock_quantity, min_stock_level FROM products ORDER BY stock_quantity DESC LIMIT {limit};"
            top_item = res.iloc[0] if not res.empty else None
            summary = f"Highest stock available: {top_item['product_name']} ({top_item['sku']}) with {int(top_item['stock_quantity'])} units (showing top {len(res)})." if top_item is not None else "No products found."
        elif direction == "asc":
            res = res.sort_values("stock_quantity", ascending=True).head(limit)
            sql_equiv = f"SELECT sku, product_name, category, stock_quantity, min_stock_level FROM products ORDER BY stock_quantity ASC LIMIT {limit};"
            low_item = res.iloc[0] if not res.empty else None
            summary = f"Lowest stock available: {low_item['product_name']} ({low_item['sku']}) with {int(low_item['stock_quantity'])} units (showing bottom {len(res)})." if low_item is not None else "No products found."
        else:
            res = res.sort_values("stock_quantity", ascending=False).head(limit)
            sql_equiv = f"SELECT sku, product_name, category, stock_quantity, min_stock_level FROM products ORDER BY stock_quantity DESC LIMIT {limit};"
            summary = f"Showing {len(res)} product(s) ordered by available stock quantity."
        cols = ["sku", "product_name", "category", "stock_quantity", "min_stock_level", "selling_price"]
        rows = res[[c for c in cols if c in res.columns]].to_dict(orient="records")

    # 4. UNIT PROFIT MARGIN / MARKUP
    elif is_unit_margin_q and not df_p.empty:
        res = df_p.copy()
        res["unit_profit"] = (res["selling_price"] - res["purchase_price"]).round(2)
        res["margin_pct"] = ((res["selling_price"] - res["purchase_price"]) / res["selling_price"] * 100).round(2)
        if op is not None:
            res = res[_apply_op(res["margin_pct"], op, thresh)]
        asc = (direction == "asc" or op in ("lt", "le"))
        res = res.sort_values("margin_pct", ascending=asc).head(limit)
        sql_equiv = f"SELECT sku, product_name, purchase_price, selling_price, ROUND(selling_price - purchase_price, 2) AS unit_profit, ROUND((selling_price - purchase_price) / selling_price * 100, 2) AS margin_pct FROM products ORDER BY margin_pct {'ASC' if asc else 'DESC'} LIMIT {limit};"
        rows = res[["sku", "product_name", "purchase_price", "selling_price", "unit_profit", "margin_pct"]].to_dict(orient="records")
        summary = f"Showing {len(rows)} product(s) by {'lowest' if asc else 'highest'} unit profit margin (%)."

    # 5. PRICE / COST
    elif is_price_q and not df_p.empty:
        col = "purchase_price" if _has_word(raw_q, ("cost", "purchase")) else "selling_price"
        res = df_p.copy()
        if matched_cats:
            res = res[res["category"].isin(matched_cats)]
        if op is not None:
            mask = _apply_op(res[col], op, thresh)
            asc = (op in ("lt", "le") or direction == "asc")
            res = res[mask].sort_values(col, ascending=asc)
            cond = _op_sql(col, op, thresh)
            sql_equiv = f"SELECT sku, product_name, category, {col}, stock_quantity FROM products WHERE {cond} ORDER BY {col} {'ASC' if asc else 'DESC'};"
            summary = f"Found {len(res)} product(s) where {cond}."
        else:
            asc = (direction == "asc")
            res = res.sort_values(col, ascending=asc).head(limit)
            sql_equiv = f"SELECT sku, product_name, category, {col}, stock_quantity FROM products ORDER BY {col} {'ASC' if asc else 'DESC'} LIMIT {limit};"
            summary = f"{'Lowest' if asc else 'Highest'}-priced product: {res.iloc[0]['product_name']} (\u20b9{float(res.iloc[0][col]):,.2f})." if not res.empty else "No products found."
        cols = ["sku", "product_name", "category", "purchase_price", "selling_price", "stock_quantity"]
        rows = res[[c for c in cols if c in res.columns]].to_dict(orient="records")

    # 6. SUPPLIERS
    elif is_supplier_q and not df_p.empty:
        if matched_suppliers:
            res = df_p[df_p["supplier"].isin(matched_suppliers)]
            sup_sql = ", ".join(f"'{s}'" for s in matched_suppliers)
            sql_equiv = f"SELECT sku, product_name, category, supplier, stock_quantity, selling_price FROM products WHERE supplier IN ({sup_sql});"
            rows = res[["sku", "product_name", "category", "supplier", "stock_quantity", "selling_price"]].to_dict(orient="records")
            summary = f"Found {len(rows)} product(s) supplied by {', '.join(matched_suppliers)}."
        else:
            tmp = df_p.copy()
            tmp["stock_value"] = tmp["stock_quantity"] * tmp["purchase_price"]
            grouped = tmp.groupby("supplier", as_index=False).agg(skus=("sku", "count"), total_units=("stock_quantity", "sum"), stock_value=("stock_value", "sum")).sort_values("stock_value", ascending=(direction == "asc"))
            grouped["stock_value"] = grouped["stock_value"].round(2)
            sql_equiv = f"SELECT supplier, COUNT(*) AS skus, SUM(stock_quantity) AS total_units, ROUND(SUM(stock_quantity * purchase_price), 2) AS stock_value FROM products GROUP BY supplier ORDER BY stock_value {'ASC' if direction == 'asc' else 'DESC'};"
            rows = grouped.to_dict(orient="records")
            summary = f"Supplier breakdown across {len(rows)} supplier(s)."

    # 7. SPECIFIC PRODUCT / SKU / BARCODE
    elif matched_prods:
        skus = [str(r["sku"]) for r in matched_prods[:5]]
        sub_s = df_s_win[df_s_win["sku"].isin(skus)] if not df_s_win.empty else pd.DataFrame()
        if not sub_s.empty:
            grouped = sub_s.groupby(["sku", "product_name", "category"], as_index=False).agg(orders=("transaction_id", "count"), total_units=("quantity", "sum"), total_revenue=("revenue", "sum"), total_profit=("profit", "sum"))
            grouped["total_revenue"] = grouped["total_revenue"].round(2)
            grouped["total_profit"] = grouped["total_profit"].round(2)
            rows = grouped.to_dict(orient="records")
        else:
            cols = ["sku", "product_name", "category", "stock_quantity", "selling_price"]
            rows = df_p[df_p["sku"].isin(skus)][[c for c in cols if c in df_p.columns]].to_dict(orient="records")
        sku_sql = ", ".join(f"'{s}'" for s in skus)
        sql_equiv = f"SELECT sku, product_name, category, COUNT(*) AS orders, SUM(quantity) AS total_units, SUM(revenue) AS total_revenue, SUM(profit) AS total_profit FROM sales WHERE sku IN ({sku_sql}) GROUP BY sku, product_name, category;"
        summary = f"Retrieved live metrics for {len(rows)} matching product(s){date_note}."

    # 8. PROMOTIONS
    elif is_promo_q and not df_s_win.empty:
        tmp = df_s_win.copy()
        tmp["promo_label"] = tmp["promotion"].apply(lambda x: "Promotional" if int(x) == 1 else "Regular")
        grouped = tmp.groupby("promo_label", as_index=False).agg(orders=("transaction_id", "count"), avg_qty=("quantity", "mean"), total_revenue=("revenue", "sum"), total_profit=("profit", "sum"))
        grouped["avg_qty"] = grouped["avg_qty"].round(2)
        grouped["total_revenue"] = grouped["total_revenue"].round(2)
        grouped["total_profit"] = grouped["total_profit"].round(2)
        sql_equiv = "SELECT CASE WHEN promotion = 1 THEN 'Promotional' ELSE 'Regular' END AS promo_label, COUNT(*) AS orders, ROUND(AVG(quantity), 2) AS avg_qty, ROUND(SUM(revenue), 2) AS total_revenue, ROUND(SUM(profit), 2) AS total_profit FROM sales GROUP BY promotion;"
        rows = grouped.to_dict(orient="records")
        summary = f"Promotional vs. regular sales comparison{date_note}."

    # 9. WEEKEND / DAY OF WEEK
    elif is_weekend_q and not df_s_win.empty:
        tmp = df_s_win.copy()
        dt = pd.to_datetime(tmp["sale_date"])
        col = "period" if _has_word(raw_q, ("weekend", "weekday")) else "day_name"
        tmp[col] = dt.dt.dayofweek.apply(lambda d: "Weekend" if d >= 5 else "Weekday") if col == "period" else dt.dt.day_name()
        grouped = tmp.groupby(col, as_index=False).agg(orders=("transaction_id", "count"), total_units=("quantity", "sum"), total_revenue=("revenue", "sum")).sort_values("total_revenue", ascending=False)
        grouped["total_revenue"] = grouped["total_revenue"].round(2)
        sql_equiv = f"SELECT {col}, COUNT(*) AS orders, SUM(quantity) AS total_units, ROUND(SUM(revenue), 2) AS total_revenue FROM sales GROUP BY {col} ORDER BY total_revenue DESC;"
        rows = grouped.to_dict(orient="records")
        summary = f"Sales breakdown by {col.replace('_', ' ')}{date_note}."

    # 10. MONTHLY TRENDS
    elif is_month_q and not df_s_win.empty:
        tmp = df_s_win.copy()
        tmp["month"] = pd.to_datetime(tmp["sale_date"]).dt.strftime("%Y-%m")
        if month_filter:
            tmp = tmp[tmp["month"].str.contains(month_filter)]
        grouped = tmp.groupby("month", as_index=False).agg(orders=("transaction_id", "count"), units=("quantity", "sum"), revenue=("revenue", "sum"), profit=("profit", "sum")).sort_values("month")
        grouped["revenue"] = grouped["revenue"].round(2)
        grouped["profit"] = grouped["profit"].round(2)
        sql_equiv = "SELECT strftime('%Y-%m', sale_date) AS month, COUNT(*) AS orders, SUM(quantity) AS units, ROUND(SUM(revenue), 2) AS revenue, ROUND(SUM(profit), 2) AS profit FROM sales GROUP BY month ORDER BY month;"
        rows = grouped.to_dict(orient="records")
        if rows:
            peak = grouped.sort_values("revenue", ascending=False).iloc[0]
            summary = f"Monthly breakdown ({len(rows)} month(s)). Peak: {peak['month']} (\u20b9{float(peak['revenue']):,.2f})."
        else:
            summary = "No sales found for that month filter."

    # 11. CUSTOMERS
    elif is_cust_q and not df_s_win.empty:
        if matched_customers:
            sub = df_s_win[df_s_win["customer_name"].isin(matched_customers)]
            grouped = sub.groupby("customer_name", as_index=False).agg(orders=("transaction_id", "count"), units=("quantity", "sum"), total_revenue=("revenue", "sum"), total_profit=("profit", "sum"))
            sql_equiv = "SELECT customer_name, COUNT(*) AS orders, SUM(quantity) AS units, SUM(revenue) AS total_revenue, SUM(profit) AS total_profit FROM sales WHERE customer_name IN (...) GROUP BY customer_name;"
        else:
            asc = (direction == "asc")
            grouped = df_s_win.groupby("customer_name", as_index=False).agg(orders=("transaction_id", "count"), units=("quantity", "sum"), total_revenue=("revenue", "sum")).sort_values("total_revenue", ascending=asc).head(limit)
            sql_equiv = f"SELECT customer_name, COUNT(*) AS orders, SUM(quantity) AS units, ROUND(SUM(revenue), 2) AS total_revenue FROM sales GROUP BY customer_name ORDER BY total_revenue {'ASC' if asc else 'DESC'} LIMIT {limit};"
        grouped["total_revenue"] = grouped["total_revenue"].round(2)
        rows = grouped.to_dict(orient="records")
        summary = f"Retrieved {len(rows)} customer record(s){date_note}."

    # 12. CATEGORY BREAKDOWN
    elif is_cat_q and not df_s_win.empty:
        sub = df_s_win[df_s_win["category"].isin(matched_cats)] if matched_cats else df_s_win
        grouped = sub.groupby("category", as_index=False).agg(transactions=("transaction_id", "count"), total_units=("quantity", "sum"), total_revenue=("revenue", "sum"), total_profit=("profit", "sum")).sort_values("total_revenue", ascending=(direction == "asc"))
        grouped["total_revenue"] = grouped["total_revenue"].round(2)
        grouped["total_profit"] = grouped["total_profit"].round(2)
        sql_equiv = f"SELECT category, COUNT(*) AS transactions, SUM(quantity) AS total_units, ROUND(SUM(revenue), 2) AS total_revenue, ROUND(SUM(profit), 2) AS total_profit FROM sales GROUP BY category ORDER BY total_revenue {'ASC' if direction == 'asc' else 'DESC'};"
        rows = grouped.to_dict(orient="records")
        summary = f"Category breakdown across {len(rows)} row(s){date_note}."

    # 13. COUNTS / SUMMARY
    elif is_count_q:
        low_cnt = int((df_p["stock_quantity"] <= df_p["min_stock_level"]).sum()) if not df_p.empty else 0
        rows = [
            {"metric": "Total Products (SKUs)", "value": int(len(df_p))},
            {"metric": "Total Units in Stock", "value": int(df_p["stock_quantity"].sum()) if not df_p.empty else 0},
            {"metric": "Low-Stock Alerts", "value": low_cnt},
            {"metric": "Sales Transactions", "value": int(len(df_s_win))},
            {"metric": "Total Revenue (INR)", "value": round(float(df_s_win["revenue"].sum()), 2) if not df_s_win.empty else 0.0},
            {"metric": "Total Profit (INR)", "value": round(float(df_s_win["profit"].sum()), 2) if not df_s_win.empty else 0.0},
        ]
        sql_equiv = "SELECT COUNT(*) AS total_products, SUM(stock_quantity) AS total_units_in_stock FROM products; -- plus sales totals"
        summary = f"Live catalog and sales summary metrics{date_note}."

    # 14. PROFIT / REVENUE / UNITS SOLD (supports HAVING numeric filter e.g. "revenue > 1000000")
    else:
        sort_col = "total_profit" if is_profit_q else ("total_revenue" if is_rev_q else "total_units")
        grouped = (
            df_s_win.groupby(["sku", "product_name", "category"], as_index=False)
            .agg(total_units=("quantity", "sum"), total_revenue=("revenue", "sum"), total_profit=("profit", "sum"))
        )
        having_sql = ""
        if op is not None:
            grouped = grouped[_apply_op(grouped[sort_col], op, thresh)]
            having_sql = f" HAVING {_op_sql(sort_col, op, thresh)}"
        asc = (direction == "asc" or op in ("lt", "le"))
        grouped = grouped.sort_values(sort_col, ascending=asc).head(limit)
        grouped["total_revenue"] = grouped["total_revenue"].round(2)
        grouped["total_profit"] = grouped["total_profit"].round(2)
        sql_equiv = f"SELECT sku, product_name, category, SUM(quantity) AS total_units, ROUND(SUM(revenue), 2) AS total_revenue, ROUND(SUM(profit), 2) AS total_profit FROM sales GROUP BY sku, product_name, category{having_sql} ORDER BY {sort_col} {'ASC' if asc else 'DESC'} LIMIT {limit};"
        rows = grouped.to_dict(orient="records")
        summary = f"Retrieved {len(rows)} product(s) ordered by {'lowest' if asc else 'highest'} {sort_col.replace('total_', '')}{date_note}."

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
    if df_p.empty and df_s.empty:
        return {
            "reply": "No dataset is currently loaded. Upload a CSV or click **Restore Default Dataset** on the Data Upload page to start.",
            "intent": "empty_dataset",
            "grounded_on_live_data": True,
            "prompt_engineering": get_prompt_engineering_examples(df_p, df_s),
            "responsible_ai_notice": RESPONSIBLE_AI_NOTICE,
        }

    if _has_word(q, ("hi", "hello", "hey", "help", "what can you do")):
        return {
            "reply": (
                "I query your active dataset live. Try asking:\n"
                "- *5 highest stock products* / *stock below 15*\n"
                "- *products priced under 5k* / *discount over 15%*\n"
                "- *sales in last 30 days* / *top 5 customers*\n"
                "- *show risky or abnormal sales*\n"
                "- *compare promotional vs regular sales*"
            ),
            "intent": "help",
            "grounded_on_live_data": True,
            "prompt_engineering": get_prompt_engineering_examples(df_p, df_s),
            "responsible_ai_notice": RESPONSIBLE_AI_NOTICE,
        }

    nl = run_nl_analytics(message, products=products, sales=sales)
    rows = nl["results"]
    direction = _detect_direction(q)
    is_stock_q = _has_word(q, ("stock", "inventory", "available", "on hand", "reorder", "shortage", "restock", "overstock"))
    intent = "reorder_recommendations" if _has_word(q, ("reorder", "restock", "shortage")) else ("highest_stock" if is_stock_q and direction == "desc" else ("lowest_stock" if is_stock_q else "dynamic_analytics"))

    if not rows:
        grounded_reply = nl["explanation"]
    else:
        lines = [f"**{nl['explanation']}**"]
        for idx, r in enumerate(rows[:10], 1):
            parts = []
            for k, v in r.items():
                if k in ("sku", "product_name"):
                    continue
                if isinstance(v, float) and any(m in k for m in ("revenue", "profit", "price", "value")):
                    parts.append(f"{k.replace('_', ' ')}: \u20b9{v:,.2f}")
                else:
                    parts.append(f"{k.replace('_', ' ')}: {v}")
            title = f"{r['product_name']} ({r['sku']})" if "product_name" in r and "sku" in r else (r.get("transaction_id") or r.get("category") or r.get("supplier") or r.get("customer_name") or r.get("month") or r.get("promo_label") or r.get("period") or r.get("day_name") or r.get("metric") or f"Row {idx}")
            lines.append(f"{idx}. **{title}** \u2014 " + " | ".join(parts))
        grounded_reply = "\n".join(lines)

    llm_prompt = (
        "Role: Retail Inventory & Supply Chain AI Assistant.\n"
        "Rule: Use ONLY the verified facts below. Do NOT change or invent any numbers.\n"
        f"User Question: {message}\nSQL Equivalent: {nl['translated_query']}\nVerified Data:\n{grounded_reply}\n"
        "Provide a clear, concise response."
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
                "sku": r["sku"], "product_name": r["product_name"], "category": r["category"],
                "current_stock": int(r["stock_quantity"]), "min_stock": int(r["min_stock_level"]),
                "suggested_order": int(max(r["min_stock_level"], r["min_stock_level"] * 2 - r["stock_quantity"])),
            })
    elif report_type == "monthly_sales" and not monthly.empty:
        for _, r in monthly.iterrows():
            table_rows.append({"month": r["year_month"], "revenue": round(float(r["revenue"]), 2), "profit": round(float(r["profit"]), 2)})
    elif not prod_perf.empty:
        for _, r in prod_perf.head(10).iterrows():
            table_rows.append({
                "sku": r["sku"], "product_name": r["product_name"], "category": r["category"],
                "units_sold": int(r["units_sold"]), "revenue": round(float(r["revenue"]), 2), "profit": round(float(r["profit"]), 2),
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
    recs.append("Review flagged Abnormal/Risky sales weekly in Sales History to separate bulk B2B orders from excessive-discount abuse.")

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
            "total_products": total_skus, "inventory_value_cost": stock_cost_val,
            "total_revenue": total_rev, "total_profit": total_prof,
            "gross_margin_pct": margin_pct, "low_stock_count": int(len(low_stock_df)),
        },
        "table_data": table_rows,
        "responsible_ai_notice": RESPONSIBLE_AI_NOTICE,
    }