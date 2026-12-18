# 07. Generative AI Documentation

## Implemented AI Features
1. **Business Intelligence Assistant (`/api/ai/*`):** Answers natural-language operational questions (e.g., which products to reorder) using live database records.
2. **Inventory Report Generator:** Produces structured monthly sales, inventory health, low-stock, and product performance summaries.
3. **Natural Language Analytics:** Translates user questions into safe, predefined read-only analytics operations and explains the retrieved results.

## Prompt Engineering Patterns
- **Role-Based Prompting:** Instructs the model to act strictly as a retail inventory & business analytics assistant.
- **Context-Based Prompting:** Injects live SQL query results (low-stock SKUs, revenue totals, top sellers) before generation.
- **Zero-Shot & Few-Shot Prompting:** Used for classifying user intent and formatting structured report sections.

## AI Workflow
1. User sends a question or report request from `AiAssistantPage.jsx` or `ReportsPage.jsx`.
2. `ai_service.py` executes safe, read-only database queries to fetch grounded facts.
3. Facts are formatted into the prompt context and sent to the configured LLM API (or local deterministic fallback when no external key is set).
4. The UI renders the response alongside a Responsible AI notice.

## Responsible AI & Limitations
- **Hallucination Mitigation:** Responses are grounded in live database rows rather than free-form guesses.
- **Human Review:** Reorder and pricing recommendations require manager approval.
- **Data Privacy & Key Security:** API keys are stored only in environment variables (`.env`), never committed to GitHub.
