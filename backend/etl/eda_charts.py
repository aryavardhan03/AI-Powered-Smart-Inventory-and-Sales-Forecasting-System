import os
import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
import numpy as np
import pandas as pd

DATA_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "data"))
CHART_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "..", "docs", "eda_charts"))


def generate_eda_charts() -> list[str]:
    os.makedirs(CHART_DIR, exist_ok=True)
    sales = pd.read_csv(os.path.join(DATA_DIR, "cleaned_sales.csv"))
    monthly = pd.read_csv(os.path.join(DATA_DIR, "monthly_sales_agg.csv"))
    saved = []

    fig, ax = plt.subplots(figsize=(8, 4.5))
    ax.plot(monthly["year_month"], monthly["total_revenue"] / 100000.0, marker="o", linewidth=2.5, color="#0d9488", label="Revenue (₹ Lakhs)")
    ax.plot(monthly["year_month"], monthly["total_profit"] / 100000.0, marker="s", linewidth=2.0, color="#1e293b", label="Profit (₹ Lakhs)")
    ax.set_title("Monthly Sales Revenue & Profit Trend", fontsize=12, fontweight="bold")
    ax.set_ylabel("Amount (₹ Lakhs)")
    ax.grid(True, linestyle="--", alpha=0.4)
    ax.legend()
    plt.tight_layout()
    p1 = os.path.join(CHART_DIR, "1_monthly_sales_trend.png")
    fig.savefig(p1, dpi=150)
    plt.close(fig)
    saved.append(p1)

    cat_rev = sales.groupby("category")["revenue"].sum().sort_values(ascending=True) / 100000.0
    fig, ax = plt.subplots(figsize=(8, 4.5))
    bars = ax.barh(cat_rev.index, cat_rev.values, color="#0f766e")
    ax.set_title("Total Revenue by Product Category (₹ Lakhs)", fontsize=12, fontweight="bold")
    ax.set_xlabel("Revenue (₹ Lakhs)")
    ax.grid(axis="x", linestyle="--", alpha=0.4)
    for bar in bars:
        ax.text(bar.get_width() + 0.15, bar.get_y() + bar.get_height() / 2, f"₹{bar.get_width():.1f}L", va="center", fontsize=9)
    plt.tight_layout()
    p2 = os.path.join(CHART_DIR, "2_category_revenue_bar.png")
    fig.savefig(p2, dpi=150)
    plt.close(fig)
    saved.append(p2)

    fig, ax = plt.subplots(figsize=(8, 4.5))
    ax.hist(sales["quantity"].clip(upper=35), bins=20, color="#14b8a6", edgecolor="#0f172a", alpha=0.85)
    ax.set_title("Transaction Order Quantity Distribution", fontsize=12, fontweight="bold")
    ax.set_xlabel("Units Sold per Order (capped at 35)")
    ax.set_ylabel("Transactions")
    ax.grid(axis="y", linestyle="--", alpha=0.4)
    plt.tight_layout()
    p3 = os.path.join(CHART_DIR, "3_sales_quantity_histogram.png")
    fig.savefig(p3, dpi=150)
    plt.close(fig)
    saved.append(p3)

    num_cols = ["quantity", "unit_price", "discount_pct", "promotion", "day_of_week", "revenue", "profit"]
    corr = sales[num_cols].corr().values
    fig, ax = plt.subplots(figsize=(7, 5.5))
    im = ax.imshow(corr, cmap="YlGnBu", vmin=-1, vmax=1)
    ax.set_xticks(np.arange(len(num_cols)))
    ax.set_yticks(np.arange(len(num_cols)))
    ax.set_xticklabels(num_cols, rotation=35, ha="right", fontsize=9)
    ax.set_yticklabels(num_cols, fontsize=9)
    for i in range(len(num_cols)):
        for j in range(len(num_cols)):
            ax.text(j, i, f"{corr[i, j]:.2f}", ha="center", va="center", color="black", fontsize=8)
    ax.set_title("Feature Correlation Matrix", fontsize=12, fontweight="bold")
    fig.colorbar(im, ax=ax, fraction=0.046, pad=0.04)
    plt.tight_layout()
    p4 = os.path.join(CHART_DIR, "4_feature_correlation_heatmap.png")
    fig.savefig(p4, dpi=150)
    plt.close(fig)
    saved.append(p4)
    return saved


if __name__ == "__main__":
    charts = generate_eda_charts()
    print("Generated EDA charts:", [os.path.basename(c) for c in charts])