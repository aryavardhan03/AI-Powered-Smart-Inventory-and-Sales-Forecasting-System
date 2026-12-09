# 04. Database Design

## Database Strategy
- **Local Development:** SQLite (`backend/inventory.db`) via SQLAlchemy ORM for zero-configuration setup.
- **Production Cloud:** Switch `DATABASE_URL` in `.env` to a PostgreSQL connection string without changing ORM models.

## Entity Overview
- **users:** Role-based login accounts (`Admin`, `Manager`, `Staff`) with bcrypt-hashed passwords.
- **products:** SKU catalog, pricing, current stock, minimum stock level, and supplier details.
- **sales_records:** Transaction-level sales with revenue, profit, discount, promotion, and anomaly flag.
- **stock_movements:** Audit trail of `IN`, `OUT`, and `ADJUSTMENT` changes (`previous_stock -> new_stock`).

## Extracted Schema (`backend/inventory.db`)

### Table: `products`
| Column | Type | Primary Key | Not Null |
| :--- | :--- | :--- | :--- |
| `id` | `INTEGER` | `True` | `True` |
| `sku` | `VARCHAR(40)` | `False` | `True` |
| `barcode` | `VARCHAR(64)` | `False` | `False` |
| `product_name` | `VARCHAR(180)` | `False` | `True` |
| `category` | `VARCHAR(80)` | `False` | `True` |
| `purchase_price` | `FLOAT` | `False` | `True` |
| `selling_price` | `FLOAT` | `False` | `True` |
| `stock_quantity` | `INTEGER` | `False` | `True` |
| `min_stock_level` | `INTEGER` | `False` | `True` |
| `supplier` | `VARCHAR(120)` | `False` | `False` |
| `updated_at` | `DATETIME` | `False` | `False` |

### Table: `sales`
| Column | Type | Primary Key | Not Null |
| :--- | :--- | :--- | :--- |
| `id` | `INTEGER` | `True` | `True` |
| `transaction_id` | `VARCHAR(60)` | `False` | `True` |
| `sale_date` | `VARCHAR(20)` | `False` | `True` |
| `sku` | `VARCHAR(40)` | `False` | `True` |
| `product_name` | `VARCHAR(180)` | `False` | `True` |
| `category` | `VARCHAR(80)` | `False` | `True` |
| `customer_name` | `VARCHAR(140)` | `False` | `False` |
| `quantity` | `INTEGER` | `False` | `True` |
| `unit_price` | `FLOAT` | `False` | `True` |
| `purchase_price` | `FLOAT` | `False` | `True` |
| `discount_pct` | `FLOAT` | `False` | `False` |
| `promotion` | `INTEGER` | `False` | `False` |
| `revenue` | `FLOAT` | `False` | `True` |
| `profit` | `FLOAT` | `False` | `True` |
| `is_anomaly` | `INTEGER` | `False` | `False` |

### Table: `stock_movements`
| Column | Type | Primary Key | Not Null |
| :--- | :--- | :--- | :--- |
| `id` | `INTEGER` | `True` | `True` |
| `sku` | `VARCHAR(40)` | `False` | `True` |
| `product_name` | `VARCHAR(180)` | `False` | `True` |
| `movement_type` | `VARCHAR(24)` | `False` | `True` |
| `quantity_change` | `INTEGER` | `False` | `True` |
| `previous_stock` | `INTEGER` | `False` | `True` |
| `new_stock` | `INTEGER` | `False` | `True` |
| `reason` | `VARCHAR(255)` | `False` | `False` |
| `performed_by` | `VARCHAR(120)` | `False` | `False` |
| `created_at` | `DATETIME` | `False` | `False` |

### Table: `users`
| Column | Type | Primary Key | Not Null |
| :--- | :--- | :--- | :--- |
| `id` | `INTEGER` | `True` | `True` |
| `full_name` | `VARCHAR(120)` | `False` | `True` |
| `email` | `VARCHAR(160)` | `False` | `True` |
| `hashed_password` | `VARCHAR(255)` | `False` | `True` |
| `role` | `VARCHAR(32)` | `False` | `True` |
| `is_active` | `BOOLEAN` | `False` | `True` |
| `created_at` | `DATETIME` | `False` | `False` |
