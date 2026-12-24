import React, { useEffect, useState } from 'react';
import { Plus, Search, Pencil, Trash2, X } from 'lucide-react';
import api from '../services/api';
import { formatINR } from '../services/formatters';
import { useAuth } from '../context/AuthContext';

const EMPTY_FORM = {
  sku: '',
  barcode: '',
  product_name: '',
  category: 'Electronics',
  purchase_price: '',
  selling_price: '',
  stock_quantity: '',
  min_stock_level: 10,
  supplier: '',
};

export default function ProductsPage() {
  const { user } = useAuth();
  const canEdit = user?.role === 'admin' || user?.role === 'manager';
  const isAdmin = user?.role === 'admin';

  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('All');
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingSku, setEditingSku] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [feedback, setFeedback] = useState('');

  const fetchProducts = async () => {
    setLoading(true);
    try {
      const { data } = await api.get('/api/records/products', {
        params: { search, category: category === 'All' ? '' : category },
      });
      setProducts(data.items);
      setCategories(['All', ...(data.categories || [])]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchProducts();
  }, [search, category]);

  const openAdd = () => {
    setEditingSku(null);
    setForm(EMPTY_FORM);
    setModalOpen(true);
  };

  const openEdit = (p) => {
    setEditingSku(p.sku);
    setForm({
      sku: p.sku,
      barcode: p.barcode || '',
      product_name: p.product_name,
      category: p.category,
      purchase_price: p.purchase_price,
      selling_price: p.selling_price,
      stock_quantity: p.stock_quantity,
      min_stock_level: p.min_stock_level,
      supplier: p.supplier || '',
    });
    setModalOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setFeedback('');
    try {
      const payload = {
        ...form,
        purchase_price: Number(form.purchase_price),
        selling_price: Number(form.selling_price),
        stock_quantity: Number(form.stock_quantity),
        min_stock_level: Number(form.min_stock_level),
      };
      if (editingSku) {
        await api.put(`/api/records/products/${editingSku}`, payload);
        setFeedback(`Updated ${editingSku} successfully.`);
      } else {
        await api.post('/api/records/products', payload);
        setFeedback(`Created product ${payload.sku.toUpperCase()} successfully.`);
      }
      setModalOpen(false);
      fetchProducts();
    } catch (err) {
      setFeedback(err.response?.data?.detail || 'Operation failed.');
    }
  };

  const handleDelete = async (sku) => {
    if (!window.confirm(`Delete product ${sku}?`)) return;
    try {
      await api.delete(`/api/records/products/${sku}`);
      setFeedback(`Deleted ${sku}.`);
      fetchProducts();
    } catch (err) {
      setFeedback(err.response?.data?.detail || 'Delete failed.');
    }
  };

  return (
    <div className="space-y-5">
      {feedback && (
        <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold">
          {feedback}
        </div>
      )}

      {/* Search, Filter & Add Toolbar */}
      <div className="bg-white rounded-2xl p-4 border border-slate-200/70 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3 flex-1 min-w-[260px]">
          <div className="relative flex-1 max-w-sm">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search SKU, product name, or barcode..."
              className="w-full pl-10 pr-4 py-2 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-[#109878]"
            />
          </div>
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            className="px-3.5 py-2 rounded-xl border border-slate-200 text-sm bg-white focus:outline-none focus:border-[#109878]"
          >
            {categories.map((c) => (
              <option key={c} value={c}>{c}</option>
            ))}
          </select>
        </div>

        {canEdit && (
          <button
            onClick={openAdd}
            className="px-4 py-2 rounded-xl bg-[#109878] hover:bg-[#0d8267] text-white text-sm font-semibold flex items-center gap-2 transition"
          >
            <Plus className="w-4 h-4" />
            Add Product
          </button>
        )}
      </div>

      {/* Product Catalog Table */}
      <div className="bg-white rounded-2xl border border-slate-200/70 overflow-hidden shadow-2xs">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 border-b border-slate-200/70 text-xs text-slate-500 uppercase">
              <tr>
                <th className="px-5 py-3.5 font-semibold">SKU / Barcode</th>
                <th className="px-5 py-3.5 font-semibold">Product</th>
                <th className="px-5 py-3.5 font-semibold">Category</th>
                <th className="px-5 py-3.5 font-semibold text-right">Cost</th>
                <th className="px-5 py-3.5 font-semibold text-right">Selling Price</th>
                <th className="px-5 py-3.5 font-semibold text-right">Stock</th>
                <th className="px-5 py-3.5 font-semibold">Status</th>
                {canEdit && <th className="px-5 py-3.5 font-semibold text-right">Actions</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={8} className="px-5 py-8 text-center text-slate-400">
                    Loading catalog...
                  </td>
                </tr>
              ) : (
                products.map((p) => (
                  <tr key={p.sku} className="hover:bg-slate-50/70">
                    <td className="px-5 py-3.5">
                      <div className="font-bold text-slate-800">{p.sku}</div>
                      <div className="text-[11px] text-slate-400">{p.barcode || 'Ã¢â‚¬”'}</div>
                    </td>
                    <td className="px-5 py-3.5">
                      <div className="font-semibold text-slate-900">{p.product_name}</div>
                      <div className="text-xs text-slate-400">{p.supplier}</div>
                    </td>
                    <td className="px-5 py-3.5">
                      <span className="px-2.5 py-1 rounded-lg bg-slate-100 text-slate-700 text-xs font-medium">
                        {p.category}
                      </span>
                    </td>
                    <td className="px-5 py-3.5 text-right text-slate-600">{formatINR(p.purchase_price)}</td>
                    <td className="px-5 py-3.5 text-right font-semibold text-slate-900">
                      {formatINR(p.selling_price)}
                    </td>
                    <td className="px-5 py-3.5 text-right font-bold text-slate-900">
                      {p.stock_quantity} <span className="text-xs font-normal text-slate-400">/ {p.min_stock_level}</span>
                    </td>
                    <td className="px-5 py-3.5">
                      <span
                        className={`px-2.5 py-0.5 rounded-full text-xs font-semibold ${
                          p.stock_status === 'Healthy'
                            ? 'bg-emerald-50 text-emerald-700'
                            : 'bg-amber-50 text-amber-700'
                        }`}
                      >
                        {p.stock_status}
                      </span>
                    </td>
                    {canEdit && (
                      <td className="px-5 py-3.5 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            onClick={() => openEdit(p)}
                            className="p-1.5 rounded-lg text-slate-500 hover:text-[#109878] hover:bg-emerald-50"
                            title="Edit Product"
                          >
                            <Pencil className="w-4 h-4" />
                          </button>
                          {canEdit && (
                            <button
                              onClick={() => handleDelete(p.sku)}
                              className="p-1.5 rounded-lg text-slate-500 hover:text-rose-600 hover:bg-rose-50"
                              title="Delete Product"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          )}
                        </div>
                      </td>
                    )}
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add / Edit Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 shadow-xl">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h3 className="text-lg font-bold text-slate-900">
                {editingSku ? `Edit Product (${editingSku})` : 'Add New Product'}
              </h3>
              <button onClick={() => setModalOpen(false)} className="text-slate-400 hover:text-slate-700">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleSave} className="mt-4 grid grid-cols-2 gap-3.5 text-sm">
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">SKU Code</label>
                <input
                  required
                  disabled={!!editingSku}
                  value={form.sku}
                  onChange={(e) => setForm({ ...form, sku: e.target.value })}
                  placeholder="SKU-1025"
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 disabled:bg-slate-100"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Barcode</label>
                <input
                  value={form.barcode}
                  onChange={(e) => setForm({ ...form, barcode: e.target.value })}
                  placeholder="8901001025"
                  className="w-full px-3 py-2 rounded-xl border border-slate-200"
                />
              </div>
              <div className="col-span-2">
                <label className="block text-xs font-semibold text-slate-600 mb-1">Product Name</label>
                <input
                  required
                  value={form.product_name}
                  onChange={(e) => setForm({ ...form, product_name: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Category</label>
                <input
                  required
                  value={form.category}
                  onChange={(e) => setForm({ ...form, category: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Supplier</label>
                <input
                  value={form.supplier}
                  onChange={(e) => setForm({ ...form, supplier: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Purchase Price (Ã¢â€šÂ¹)</label>
                <input
                  type="number"
                  step="0.01"
                  required
                  value={form.purchase_price}
                  onChange={(e) => setForm({ ...form, purchase_price: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Selling Price (Ã¢â€šÂ¹)</label>
                <input
                  type="number"
                  step="0.01"
                  required
                  value={form.selling_price}
                  onChange={(e) => setForm({ ...form, selling_price: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Stock Quantity</label>
                <input
                  type="number"
                  required
                  value={form.stock_quantity}
                  onChange={(e) => setForm({ ...form, stock_quantity: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Min Stock Level</label>
                <input
                  type="number"
                  required
                  value={form.min_stock_level}
                  onChange={(e) => setForm({ ...form, min_stock_level: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200"
                />
              </div>
              <div className="col-span-2 flex justify-end gap-2.5 pt-3">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2 rounded-xl border border-slate-200 text-slate-600 font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-[#109878] hover:bg-[#0d8267] text-white font-semibold"
                >
                  {editingSku ? 'Save Changes' : 'Create Product'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}