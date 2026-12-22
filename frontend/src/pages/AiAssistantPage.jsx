import React, { useEffect, useState } from 'react';
import { Bot, Send, Database, ShieldAlert, Code2 } from 'lucide-react';
import api from '../services/api';

const CHAT_SUGGESTIONS = [
  'Which products should I reorder this week?',
  'Show top profitable products',
  'Which products are slow-moving?',
  'Give me an executive inventory snapshot',
];

const NL_SUGGESTIONS = [
  'Show me the top 10 products sold this month',
  'Which products generated the highest profit?',
  'Show products with stock less than 20',
  'Show category revenue breakdown',
];

export default function AiAssistantPage() {
  const [messages, setMessages] = useState([
    {
      role: 'assistant',
      text: 'Hello! I am your data-grounded Inventory & Sales AI Assistant. Ask me which products to reorder, top revenue performers, or slow-moving items—every figure is retrieved directly from your live database.',
    },
  ]);
  const [input, setInput] = useState('');
  const [chatLoading, setChatLoading] = useState(false);

  const [nlQuestion, setNlQuestion] = useState('Which products generated the highest profit?');
  const [nlResult, setNlResult] = useState(null);
  const [nlLoading, setNlLoading] = useState(false);
  const [prompts, setPrompts] = useState(null);

  useEffect(() => {
    api.get('/api/ai/prompts').then((res) => setPrompts(res.data));
    runNlQuery('Which products generated the highest profit?');
  }, []);

  const sendChat = async (textToSend) => {
    const query = (textToSend || input).trim();
    if (!query) return;
    setMessages((prev) => [...prev, { role: 'user', text: query }]);
    setInput('');
    setChatLoading(true);
    try {
      const { data } = await api.post('/api/ai/chat', { message: query });
      setMessages((prev) => [
        ...prev,
        { role: 'assistant', text: data.reply, notice: data.responsible_ai_notice },
      ]);
    } catch {
      setMessages((prev) => [
        ...prev,
        { role: 'assistant', text: 'Unable to reach AI service. Ensure FastAPI backend is running.' },
      ]);
    } finally {
      setChatLoading(false);
    }
  };

  const runNlQuery = async (qText) => {
    const q = (qText || nlQuestion).trim();
    if (!q) return;
    setNlQuestion(q);
    setNlLoading(true);
    try {
      const { data } = await api.post('/api/ai/nl-query', { question: q });
      setNlResult(data);
    } finally {
      setNlLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Feature 1: Grounded Business Intelligence Assistant */}
        <div className="bg-white rounded-2xl p-6 border border-slate-200/70 shadow-2xs flex flex-col h-[540px]">
          <div className="flex items-center gap-2.5 pb-4 border-b border-slate-100">
            <div className="w-9 h-9 rounded-xl bg-[#109878] text-white flex items-center justify-center">
              <Bot className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900">AI Business Intelligence Assistant</h2>
              <div className="text-xs text-slate-500">Zero-hallucination retrieval over live SQL records</div>
            </div>
          </div>

          <div className="flex-1 overflow-y-auto py-4 space-y-3">
            {messages.map((m, idx) => (
              <div
                key={idx}
                className={`p-3.5 rounded-2xl text-xs leading-relaxed whitespace-pre-line ${
                  m.role === 'user'
                    ? 'bg-[#111927] text-white ml-10'
                    : 'bg-slate-50 border border-slate-200/70 text-slate-800 mr-6'
                }`}
              >
                {m.text}
              </div>
            ))}
            {chatLoading && <div className="text-xs text-slate-400">Querying live inventory records...</div>}
          </div>

          <div className="flex flex-wrap gap-1.5 pb-3">
            {CHAT_SUGGESTIONS.map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => sendChat(s)}
                className="text-[11px] px-2.5 py-1 rounded-full bg-emerald-50 text-[#109878] font-semibold hover:bg-emerald-100 transition"
              >
                {s}
              </button>
            ))}
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              sendChat();
            }}
            className="flex gap-2"
          >
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask about reorders, top products, or stock levels..."
              className="flex-1 px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-[#109878]"
            />
            <button
              type="submit"
              className="px-4 py-2.5 rounded-xl bg-[#109878] hover:bg-[#0d8267] text-white font-semibold"
            >
              <Send className="w-4 h-4" />
            </button>
          </form>
        </div>

        {/* Feature 3: Natural Language to Safe SQL Analytics */}
        <div className="bg-white rounded-2xl p-6 border border-slate-200/70 shadow-2xs flex flex-col h-[540px]">
          <div className="flex items-center gap-2.5 pb-4 border-b border-slate-100">
            <div className="w-9 h-9 rounded-xl bg-[#111927] text-emerald-400 flex items-center justify-center">
              <Database className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900">Natural Language Analytics (NL-to-SQL)</h2>
              <div className="text-xs text-slate-500">Translates plain English into safe parameterized queries</div>
            </div>
          </div>

          <div className="mt-4 flex gap-2">
            <input
              type="text"
              value={nlQuestion}
              onChange={(e) => setNlQuestion(e.target.value)}
              className="flex-1 px-3.5 py-2 rounded-xl border border-slate-200 text-sm"
            />
            <button
              type="button"
              onClick={() => runNlQuery()}
              className="px-4 py-2 rounded-xl bg-[#109878] text-white text-xs font-semibold"
            >
              Run Query
            </button>
          </div>

          <div className="flex flex-wrap gap-1.5 mt-2.5">
            {NL_SUGGESTIONS.map((q) => (
              <button
                key={q}
                type="button"
                onClick={() => runNlQuery(q)}
                className="text-[11px] px-2.5 py-1 rounded-full bg-slate-100 text-slate-700 font-medium hover:bg-slate-200 transition"
              >
                {q}
              </button>
            ))}
          </div>

          {nlLoading ? (
            <div className="py-10 text-center text-xs text-slate-400">Executing query...</div>
          ) : (
            nlResult && (
              <div className="mt-4 flex-1 overflow-y-auto space-y-3">
                <div className="p-3 rounded-xl bg-slate-900 text-emerald-300 font-mono text-[11px] overflow-x-auto">
                  {nlResult.translated_query}
                </div>
                <div className="text-xs font-semibold text-slate-700">{nlResult.explanation}</div>
                {nlResult.results?.length > 0 && (
                  <div className="overflow-x-auto border border-slate-200 rounded-xl">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-slate-50 text-slate-500 uppercase">
                        <tr>
                          {Object.keys(nlResult.results[0]).map((col) => (
                            <th key={col} className="px-3 py-2 font-semibold">{col}</th>
                          ))}
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {nlResult.results.slice(0, 8).map((row, idx) => (
                          <tr key={idx}>
                            {Object.values(row).map((val, cIdx) => (
                              <td key={cIdx} className="px-3 py-2 text-slate-800">
                                {typeof val === 'number' ? val.toLocaleString('en-IN') : String(val)}
                              </td>
                            ))}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            )
          )}
        </div>
      </div>

      {/* Prompt Engineering & Responsible AI Documentation Panel */}
      {prompts && (
        <div className="bg-white rounded-2xl p-6 border border-slate-200/70 shadow-2xs space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
              <Code2 className="w-5 h-5 text-[#109878]" />
              Prompt Engineering Techniques & Responsible AI Guardrails
            </h3>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4 text-xs">
            {Object.values(prompts).map((p) => (
              <div key={p.technique} className="p-4 rounded-xl bg-slate-50 border border-slate-200/70">
                <div className="font-bold text-[#109878]">{p.technique}</div>
                <div className="text-slate-500 mt-1">{p.purpose}</div>
                <div className="mt-2.5 p-2.5 rounded-lg bg-white border border-slate-200 font-mono text-[11px] text-slate-700 whitespace-pre-line">
                  {p.prompt}
                </div>
              </div>
            ))}
          </div>
          <div className="p-3.5 rounded-xl bg-amber-50/70 border border-amber-200 text-xs text-amber-900 flex items-start gap-2.5">
            <ShieldAlert className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
            <div>
              <strong>Responsible AI Policy:</strong> All AI outputs are strictly grounded in verified SQL/DataFrame queries to prevent hallucination. API keys are isolated in environment variables, and reorder recommendations require human manager approval.
            </div>
          </div>
        </div>
      )}
    </div>
  );
}