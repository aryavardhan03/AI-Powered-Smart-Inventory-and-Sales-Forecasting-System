# Member 1 Guide — Aryavardhan (`aryavardhan03`)
**Role:** Repository Owner & Frontend UI

## What You Built
- Project setup, `README.md`, `.gitignore`, `.env.example`, `start_app.ps1`, `stop_app.ps1`
- React + Vite + Tailwind v4 UI (`frontend/src/index.css`, `App.jsx`, `Layout.jsx`, `CommandPalette.jsx`, `ErrorBoundary.jsx`, `Toast.jsx`)
- All 12 pages (`LoginPage`, `DashboardPage`, `ProductsPage`, `InventoryPage`, `SalesEntryPage`, `SalesHistoryPage`, `StockAlertsPage`, `ForecastingPage`, `AiAssistantPage`, `DataUploadPage`, `ReportsPage`, `AnalyticsPage`)

## What to Say in the Live Demo (60 Seconds)
"I owned the repository and built the **Strata** frontend using React, Vite, Tailwind CSS v4, and Recharts. It connects to our FastAPI backend via Axios, uses a dark-graphite minimal theme with a collapsible floating sidebar and `Ctrl+K` Quick-Jump command palette, and covers every workflow from role-based login to dashboards, CRUD, forecasting, and the AI assistant."

## Likely Viva Questions
- **Why Vite + React?** Fast builds, modular components, and clean routing via React Router.
- **How does state persist across pages?** `AuthContext.jsx` manages the logged-in user and JWT token across protected routes.
