import os
import random
from datetime import datetime, timedelta
import numpy as np
import pandas as pd

DATA_DIR = os.path.join(os.path.dirname(__file__), "..", "data")


def generate_retail_datasets(seed: int = 42) -> dict:
    os.makedirs(DATA_DIR, exist_ok=True)
    rng = np.random.default_rng(seed)
    random.seed(seed)

    products = [
        ("SKU-1001", "8901001001", "ProBook 15 Laptop", "Electronics", 42000.0, 54990.0, 28, 12, "TechSource India"),
        ("SKU-1002", "8901001002", "UltraView 27 4K Monitor", "Electronics", 16500.0, 22499.0, 19, 10, "VisionDisplay Ltd"),
        ("SKU-1003", "8901001003", "AeroPad 11 Tablet", "Electronics", 19000.0, 25999.0, 8, 15, "TechSource India"),
        ("SKU-1004", "8901001004", "SmartPos Barcode Scanner", "Electronics", 2400.0, 3899.0, 42, 15, "RetailGear Corp"),
        ("SKU-1005", "8901001005", "MechKey RGB Keyboard", "Peripherals", 1850.0, 3299.0, 64, 20, "KeyCraft Systems"),
        ("SKU-1006", "8901001006", "ErgoGlide Wireless Mouse", "Peripherals", 750.0, 1499.0, 95, 25, "KeyCraft Systems"),
        ("SKU-1007", "8901001007", "StudioClear 1080p Webcam", "Peripherals", 1600.0, 2899.0, 11, 18, "VisionDisplay Ltd"),
        ("SKU-1008", "8901001008", "NoiseCancel Pro Headset", "Peripherals", 3100.0, 5499.0, 37, 15, "AudioWave India"),
        ("SKU-1009", "8901001009", "NVMe 1TB Gen4 SSD", "Storage", 4100.0, 6499.0, 53, 20, "DataVault Solutions"),
        ("SKU-1010", "8901001010", "Portable 2TB External Drive", "Storage", 4600.0, 6999.0, 9, 15, "DataVault Solutions"),
        ("SKU-1011", "8901001011", "Enterprise 8TB NAS HDD", "Storage", 11500.0, 15999.0, 16, 8, "DataVault Solutions"),
        ("SKU-1012", "8901001012", "HighSpeed 128GB Flash Pack", "Storage", 620.0, 1199.0, 120, 30, "DataVault Solutions"),
        ("SKU-1013", "8901001013", "WiFi 6E Mesh Router", "Networking", 5200.0, 7999.0, 24, 12, "NetCore Global"),
        ("SKU-1014", "8901001014", "24-Port Gigabit Switch", "Networking", 6800.0, 9999.0, 7, 10, "NetCore Global"),
        ("SKU-1015", "8901001015", "Cat6 Shielded Patch Cable 10m", "Networking", 280.0, 599.0, 180, 40, "NetCore Global"),
        ("SKU-1016", "8901001016", "USB-C Dual Gigabit Adapter", "Networking", 890.0, 1699.0, 48, 20, "ConnectPlus"),
        ("SKU-1017", "8901001017", "Thunderbolt 4 Docking Station", "Accessories", 7400.0, 11499.0, 14, 10, "ConnectPlus"),
        ("SKU-1018", "8901001018", "Aluminum Laptop Stand", "Accessories", 650.0, 1299.0, 72, 20, "WorkSpace Essentials"),
        ("SKU-1019", "8901001019", "GaN 100W Fast Charger", "Accessories", 1450.0, 2599.0, 6, 18, "ConnectPlus"),
        ("SKU-1020", "8901001020", "Anti-Theft Laptop Backpack", "Accessories", 1100.0, 2199.0, 41, 15, "WorkSpace Essentials"),
        ("SKU-1021", "8901001021", "ErgoMesh Executive Chair", "Office Furniture", 7200.0, 11999.0, 15, 8, "ComfortSeat India"),
        ("SKU-1022", "8901001022", "Electric Standing Desk Frame", "Office Furniture", 13500.0, 19999.0, 5, 6, "ComfortSeat India"),
        ("SKU-1023", "8901001023", "Dual Monitor Gas Spring Arm", "Office Furniture", 2300.0, 3999.0, 29, 12, "WorkSpace Essentials"),
        ("SKU-1024", "8901001024", "LED Task Desk Lamp", "Office Furniture", 820.0, 1599.0, 58, 15, "WorkSpace Essentials"),
    ]

    df_products = pd.DataFrame(
        products,
        columns=[
            "sku", "barcode", "product_name", "category",
            "purchase_price", "selling_price", "stock_quantity", "min_stock_level", "supplier",
        ],
    )

    customers = [
        "Apex Retail Solutions", "BlueStar Enterprises", "CloudNine Tech Hub",
        "Delta Office Mart", "Evergreen Systems", "Fusion Digital Store",
        "Horizon Workspace", "Metro IT Traders", "Nexus Corporate Supplies", "Summit Electronics",
    ]

    base_velocity = {
        "SKU-1001": 1.8, "SKU-1002": 1.5, "SKU-1003": 1.6, "SKU-1004": 2.2,
        "SKU-1005": 4.2, "SKU-1006": 6.5, "SKU-1007": 3.1, "SKU-1008": 3.4,
        "SKU-1009": 4.8, "SKU-1010": 3.9, "SKU-1011": 1.2, "SKU-1012": 7.5,
        "SKU-1013": 2.4, "SKU-1014": 1.1, "SKU-1015": 8.0, "SKU-1016": 3.6,
        "SKU-1017": 1.7, "SKU-1018": 4.5, "SKU-1019": 5.2, "SKU-1020": 3.3,
        "SKU-1021": 1.4, "SKU-1022": 0.8, "SKU-1023": 2.1, "SKU-1024": 3.0,
    }

    end_date = datetime(2026, 12, 7)
    start_date = end_date - timedelta(days=179)
    sales_rows = []
    tx_counter = 10001

    for day_idx in range(180):
        current_date = start_date + timedelta(days=day_idx)
        date_str = current_date.strftime("%Y-%m-%d")
        dow = current_date.weekday()
        month = current_date.month

        trend_factor = 1.0 + (day_idx / 180.0) * 0.22
        weekend_factor = 1.18 if dow in (4, 5) else (0.85 if dow == 6 else 1.0)
        festive_factor = 1.28 if month in (10, 11) else 1.0

        sampled_skus = rng.choice(df_products["sku"].values, size=9, replace=False)
        for sku in sampled_skus:
            prod = df_products.loc[df_products["sku"] == sku].iloc[0]
            promo = 1 if (day_idx % 14 in (0, 1) and rng.random() < 0.45) else 0
            promo_mult = 1.45 if promo else 1.0
            lam = max(0.6, base_velocity[sku] * trend_factor * weekend_factor * festive_factor * promo_mult)
            qty = int(max(1, rng.poisson(lam)))

            if day_idx in (22, 47, 73, 98, 121, 149, 168) and sku in ("SKU-1006", "SKU-1019"):
                qty = int(qty * rng.integers(5, 8))

            discount_pct = 10.0 if promo else float(rng.choice([0.0, 0.0, 2.0, 5.0]))
            unit_price = round(float(prod["selling_price"]) * (1.0 - discount_pct / 100.0), 2)

            sales_rows.append({
                "transaction_id": f"INV-{tx_counter}",
                "sale_date": date_str,
                "sku": sku,
                "product_name": prod["product_name"],
                "category": prod["category"],
                "customer_name": random.choice(customers),
                "quantity": qty,
                "unit_price": unit_price,
                "purchase_price": float(prod["purchase_price"]),
                "discount_pct": discount_pct,
                "promotion": promo,
            })
            tx_counter += 1

    df_sales = pd.DataFrame(sales_rows)

    dirty_nulls = df_sales.sample(n=12, random_state=seed).copy()
    dirty_nulls.loc[dirty_nulls.index[:6], "quantity"] = np.nan
    dirty_nulls.loc[dirty_nulls.index[6:], "discount_pct"] = np.nan
    dirty_nulls["transaction_id"] = [f"INV-ERR-{i}" for i in range(1, 13)]

    dirty_casing = df_sales.sample(n=10, random_state=seed + 1).copy()
    dirty_casing["category"] = dirty_casing["category"].str.lower().apply(lambda x: f"  {x} ")
    dirty_casing["transaction_id"] = [f"INV-CASE-{i}" for i in range(1, 11)]

    duplicate_rows = df_sales.sample(n=18, random_state=seed + 2).copy()

    df_raw_sales = pd.concat([df_sales, dirty_nulls, dirty_casing, duplicate_rows], ignore_index=True)
    df_raw_sales = df_raw_sales.sample(frac=1.0, random_state=seed).reset_index(drop=True)

    raw_products_path = os.path.join(DATA_DIR, "raw_products.csv")
    raw_sales_path = os.path.join(DATA_DIR, "raw_sales.csv")
    df_products.to_csv(raw_products_path, index=False)
    df_raw_sales.to_csv(raw_sales_path, index=False)

    return {"products_count": len(df_products), "raw_sales_count": len(df_raw_sales)}


if __name__ == "__main__":
    print("Generated retail datasets:", generate_retail_datasets())