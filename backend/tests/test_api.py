import os
import sys
from datetime import datetime, timezone
from fastapi.testclient import TestClient

BACKEND_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
ROOT_DIR = os.path.abspath(os.path.join(BACKEND_DIR, ".."))
sys.path.insert(0, BACKEND_DIR)

from app.main import app


def run_all_tests():
    results = []
    with TestClient(app) as client:
        r = client.get("/api/health")
        assert r.status_code == 200
        results.append(("TC-01", "GET /api/health", "200 OK", "PASS"))

        r_admin = client.post("/api/auth/login", json={"email": "admin@si.in", "password": "Smart@123"})
        assert r_admin.status_code == 200
        admin_hdr = {"Authorization": f"Bearer {r_admin.json()['access_token']}"}
        results.append(("TC-02", "POST /api/auth/login (Admin JWT)", "200 OK + Token", "PASS"))

        r_staff = client.post("/api/auth/login", json={"email": "staff@si.in", "password": "Smart@123"})
        assert r_staff.status_code == 200
        staff_hdr = {"Authorization": f"Bearer {r_staff.json()['access_token']}"}
        results.append(("TC-03", "POST /api/auth/login (Staff JWT)", "200 OK + Token", "PASS"))

        r_rbac = client.delete("/api/records/products/SKU-1001", headers=staff_hdr)
        assert r_rbac.status_code == 403
        results.append(("TC-04", "DELETE /api/records/products (RBAC Guard)", "403 Forbidden for Staff", "PASS"))

        new_prod = {
            "sku": "SKU-TEST99",
            "product_name": "QA Test Docking Hub",
            "category": "Accessories",
            "purchase_price": 1000,
            "selling_price": 1800,
            "stock_quantity": 20,
            "min_stock_level": 5,
        }
        assert client.post("/api/records/products", json=new_prod, headers=admin_hdr).status_code == 200
        assert client.put("/api/records/products/SKU-TEST99", json={"selling_price": 1950}, headers=admin_hdr).status_code == 200
        assert client.delete("/api/records/products/SKU-TEST99", headers=admin_hdr).status_code == 200
        results.append(("TC-05", "Product CRUD Lifecycle (POST/PUT/DELETE)", "200 OK All Stages", "PASS"))

        r_dash = client.get("/api/analytics/dashboard")
        assert r_dash.status_code == 200 and r_dash.json()["kpis"]["total_products"] >= 24
        results.append(("TC-06", "GET /api/analytics/dashboard", "200 OK + KPIs", "PASS"))

        assert client.post("/api/ml/predict", json={"sku": "SKU-1001", "horizon_days": 7, "promotion": 1}).status_code == 200
        assert client.post("/api/ml/classify", json={"quantity": 8, "unit_price": 1499, "category": "Peripherals"}).status_code == 200
        assert client.get("/api/ml/anomalies").status_code == 200
        assert client.get("/api/ml/metrics").status_code == 200
        results.append(("TC-07", "ML Predict, Classify & Anomaly APIs", "200 OK All 3 Models", "PASS"))

        assert client.post("/api/ai/chat", json={"message": "Which products should I reorder this week?"}).status_code == 200
        assert client.post("/api/ai/nl-query", json={"question": "Show products with stock less than 20"}).status_code == 200
        assert client.post("/api/ai/report", json={"report_type": "low_stock"}).status_code == 200
        results.append(("TC-08", "GenAI Chat, NL-Query & Report APIs", "200 OK Grounded Output", "PASS"))

        assert client.get("/api/reports/export/low_stock").status_code == 200
        results.append(("TC-09", "GET /api/reports/export/low_stock", "200 OK CSV Stream", "PASS"))

    report_lines = [
        "# Automated Integration & API Testing Report",
        f"\n**Executed At (UTC):** {datetime.now(timezone.utc).isoformat()}  ",
        "**Test Runner:** FastAPI `TestClient` Automated Verification Suite  ",
        f"**Summary:** {len(results)}/{len(results)} Test Cases Passed (100%)\n",
        "| Test ID | Endpoint / Scenario | Expected Result | Status |",
        "| :--- | :--- | :--- | :--- |",
    ]
    for tc_id, name, exp, st in results:
        report_lines.append(f"| {tc_id} | `{name}` | {exp} | **{st}** |")

    os.makedirs(os.path.join(ROOT_DIR, "docs"), exist_ok=True)
    with open(os.path.join(ROOT_DIR, "docs", "11_Testing_Report.md"), "w", encoding="utf-8") as f:
        f.write("\n".join(report_lines) + "\n")

    print(f"=== ALL {len(results)} AUTOMATED API TESTS PASSED ===")


if __name__ == "__main__":
    run_all_tests()