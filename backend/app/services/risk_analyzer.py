import math


def _mean_std(values: list[float]) -> tuple[float, float]:
    n = len(values)
    if n == 0:
        return 0.0, 0.0
    mean = sum(values) / n
    var = sum((x - mean) ** 2 for x in values) / n
    return mean, math.sqrt(var)


def build_risk_context(sales_rows: list) -> dict:
    """Precomputes per-SKU quantity stats and per-customer discount counts from live DB rows."""
    sku_qty: dict[str, list[float]] = {}
    cust_disc_count: dict[str, int] = {}
    cust_total_count: dict[str, int] = {}

    for s in sales_rows:
        sku = str(s.sku)
        qty = float(s.quantity or 0)
        sku_qty.setdefault(sku, []).append(qty)

        cust = str(s.customer_name or "Walk-In Customer").strip().lower()
        cust_total_count[cust] = cust_total_count.get(cust, 0) + 1
        if float(s.discount_pct or 0) >= 10.0:
            cust_disc_count[cust] = cust_disc_count.get(cust, 0) + 1

    sku_stats = {}
    for sku, vals in sku_qty.items():
        m, sd = _mean_std(vals)
        sku_stats[sku] = {"mean": m, "std": sd, "count": len(vals)}

    return {
        "sku_stats": sku_stats,
        "cust_disc_count": cust_disc_count,
        "cust_total_count": cust_total_count,
    }


def analyze_sale_risk(sale, ctx: dict) -> dict:
    score = 0
    reasons: list[dict] = []

    qty = int(sale.quantity or 0)
    disc = float(sale.discount_pct or 0.0)
    unit_price = float(sale.unit_price or 0.0)
    purchase_price = float(sale.purchase_price or 0.0)
    revenue = float(sale.revenue or 0.0)
    profit = float(sale.profit or 0.0)
    margin_pct = (profit / revenue * 100.0) if revenue > 0 else 0.0

    sku = str(sale.sku)
    cust = str(sale.customer_name or "Walk-In Customer").strip().lower()

    # Rule 1: Excessive discount
    if disc >= 25.0:
        score += 45
        reasons.append({
            "rule": "Excessive Discount",
            "severity": "high",
            "points": 45,
            "detail": f"Discount of {disc:.1f}% exceeds the 25% high-risk threshold.",
        })
    elif disc >= 15.0:
        score += 25
        reasons.append({
            "rule": "Elevated Discount",
            "severity": "medium",
            "points": 25,
            "detail": f"Discount of {disc:.1f}% is above the normal 15% review threshold.",
        })

    # Rule 2: Steep discount combined with bulk/multiple units
    if disc >= 15.0 and qty >= 5:
        score += 30
        reasons.append({
            "rule": "Bulk Order With Steep Discount",
            "severity": "high",
            "points": 30,
            "detail": f"{qty} units purchased together at {disc:.1f}% off raises margin-erosion or abuse risk.",
        })

    # Rule 3: Selling at or below cost / near-zero margin
    cost_total = purchase_price * qty
    if revenue > 0 and cost_total > 0:
        if profit <= 0:
            score += 40
            reasons.append({
                "rule": "Zero or Negative Margin",
                "severity": "high",
                "points": 40,
                "detail": f"Sale revenue (\u20b9{revenue:,.2f}) did not exceed cost (\u20b9{cost_total:,.2f}); margin {margin_pct:.1f}%.",
            })
        elif margin_pct < 5.0:
            score += 20
            reasons.append({
                "rule": "Very Thin Margin",
                "severity": "medium",
                "points": 20,
                "detail": f"Gross margin dropped to {margin_pct:.1f}% (below 5% floor).",
            })

    # Rule 4: Quantity Z-score spike vs historical SKU average
    stats = ctx.get("sku_stats", {}).get(sku)
    z_score = 0.0
    if stats and stats["count"] >= 5 and stats["std"] > 0:
        z_score = (qty - stats["mean"]) / stats["std"]
        if z_score >= 3.0:
            score += 35
            reasons.append({
                "rule": "Extreme Quantity Spike (Z-Score)",
                "severity": "high",
                "points": 35,
                "detail": f"{qty} units is {z_score:.2f} standard deviations above SKU average ({stats['mean']:.1f} units).",
            })
        elif z_score >= 2.0:
            score += 18
            reasons.append({
                "rule": "Unusual Quantity Volume",
                "severity": "medium",
                "points": 18,
                "detail": f"{qty} units is {z_score:.2f} standard deviations above SKU average ({stats['mean']:.1f} units).",
            })

    # Rule 5: Repeat discounted orders by same customer
    disc_orders = ctx.get("cust_disc_count", {}).get(cust, 0)
    if disc >= 10.0 and disc_orders >= 3:
        score += 25
        reasons.append({
            "rule": "Repeat Discount Pattern",
            "severity": "medium",
            "points": 25,
            "detail": f"Customer '{sale.customer_name}' has {disc_orders} orders with >=10% discount in this dataset.",
        })

    # Rule 6: Legacy Isolation Forest / ETL anomaly flag
    if int(sale.is_anomaly or 0) == 1 and score < 25:
        score += 25
        reasons.append({
            "rule": "Statistical Outlier (ETL / ML)",
            "severity": "medium",
            "points": 25,
            "detail": "Transaction was flagged as a statistical outlier by the ETL Z-score / Isolation Forest pipeline.",
        })

    score = min(100, score)
    if score >= 55:
        level = "Risky"
    elif score >= 25:
        level = "Abnormal"
    else:
        level = "Normal"

    if not reasons:
        reasons.append({
            "rule": "Within Normal Operating Bounds",
            "severity": "normal",
            "points": 0,
            "detail": f"Quantity ({qty}), discount ({disc:.1f}%), and margin ({margin_pct:.1f}%) align with historical baseline.",
        })

    return {
        "risk_level": level,
        "risk_score": score,
        "risk_reasons": reasons,
        "z_score": round(z_score, 2),
        "margin_pct": round(margin_pct, 2),
        "is_anomaly": 1 if score >= 25 else 0,
    }