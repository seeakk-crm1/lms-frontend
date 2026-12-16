import React, { useEffect, useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AlertCircle, Edit2, Package, Plus, Power, Search, Trash2, X } from 'lucide-react';
import toast from 'react-hot-toast';
import DashboardLayout from '../components/dashboard/DashboardLayout';
import { createProduct, deleteProduct, getProducts, toggleProductStatus, updateProduct } from '../services/products.api';
import type { Product, ProductInput, ProductStatus, ProductTypeOption } from '../types/product.types';
import { formatCurrency } from '../utils/currency';
import DialogFrame from '../components/common/DialogFrame';
import { sentenceCase } from '../utils/sentenceCase';

const emptyForm: ProductInput = {
  name: '',
  code: '',
  category: '',
  categories: [],
  types: [],
  typeOptions: [],
  description: '',
  unitPrice: '',
  status: 'ACTIVE',
};

const normalizePriceInput = (val: string): string => {
  if (val === '') return '';
  // Strip unwanted leading zeros if followed by digits (e.g. "011" -> "11", "01" -> "1"), but preserve "0", "0.", "0.5"
  if (/^0[0-9]+/.test(val) && !val.startsWith('0.')) {
    return val.replace(/^0+/, '') || '0';
  }
  return val;
};

const parseStringArray = (val: unknown): string[] => {
  if (Array.isArray(val)) {
    return val.map((item) => (typeof item === 'string' ? item.trim() : '')).filter(Boolean);
  }
  if (typeof val === 'string' && val.trim().length > 0) {
    if (val.trim().startsWith('[') && val.trim().endsWith(']')) {
      try {
        const parsed = JSON.parse(val);
        if (Array.isArray(parsed)) return parsed.map((item) => String(item).trim()).filter(Boolean);
      } catch {}
    }
    return [val.trim()];
  }
  return [];
};

const ProductListPage: React.FC = () => {
  const queryClient = useQueryClient();
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState<ProductStatus | ''>('');
  const [page, setPage] = useState(1);
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Product | null>(null);
  const [form, setForm] = useState<ProductInput>(emptyForm);
  const [categoryInput, setCategoryInput] = useState('');
  const [typeCategoryInputs, setTypeCategoryInputs] = useState<Record<string, string>>({});

  const productsQuery = useQuery({
    queryKey: ['products', search, status, page],
    queryFn: () => getProducts({ page, limit: 10, search, status: status || undefined }),
    placeholderData: (previous) => previous,
  });

  useEffect(() => {
    setPage(1);
  }, [search, status]);

  const saveMutation = useMutation({
    mutationFn: () => {
      const rawTypeOptions = form.typeOptions || [];
      // Validate non-empty names
      for (let i = 0; i < rawTypeOptions.length; i++) {
        if (!rawTypeOptions[i].name.trim()) {
          throw new Error(`Type row #${i + 1} must have a name.`);
        }
      }

      // Check duplicates
      const seenNames = new Set<string>();
      for (const opt of rawTypeOptions) {
        const lower = opt.name.trim().toLowerCase();
        if (seenNames.has(lower)) {
          throw new Error(`Duplicate type name "${opt.name.trim()}". Each type name must be unique.`);
        }
        seenNames.add(lower);
      }

      // Validate unit prices
      if (rawTypeOptions.length > 0) {
        for (let i = 0; i < rawTypeOptions.length; i++) {
          const opt = rawTypeOptions[i];
          const rawPrice = String(opt.unitPrice ?? '').trim();
          if (rawPrice === '') {
            throw new Error(`Unit price for type "${opt.name}" is required.`);
          }
          const numPrice = Number(rawPrice);
          if (isNaN(numPrice) || numPrice < 0) {
            throw new Error(`Unit price for type "${opt.name}" must be a non-negative number.`);
          }
        }
      } else {
        const rawBasePrice = String(form.unitPrice ?? '').trim();
        if (rawBasePrice === '') {
          throw new Error('Base unit price is required.');
        }
        const numBase = Number(rawBasePrice);
        if (isNaN(numBase) || numBase < 0) {
          throw new Error('Base unit price must be a non-negative number.');
        }
      }

      const sanitizedTypeOptions: ProductTypeOption[] = rawTypeOptions.map((opt, idx) => ({
        id: opt.id || `type-${idx}-${Date.now()}`,
        name: opt.name.trim(),
        unitPrice: Math.max(0, Number(opt.unitPrice) || 0),
        status: opt.status || 'ACTIVE',
        isDefault: Boolean(opt.isDefault),
        categories: Array.isArray(opt.categories)
          ? Array.from(new Set(opt.categories.map((c) => c.trim()).filter(Boolean)))
          : [],
      }));

      if (sanitizedTypeOptions.length > 0 && !sanitizedTypeOptions.some((t) => t.isDefault)) {
        sanitizedTypeOptions[0].isDefault = true;
      }

      const defaultOption = sanitizedTypeOptions.find((t) => t.isDefault) || sanitizedTypeOptions[0];
      const baselineUnitPrice = defaultOption
        ? Number(defaultOption.unitPrice || 0)
        : Math.max(0, Number(form.unitPrice || 0));

      const allTypeCats = Array.from(
        new Set(sanitizedTypeOptions.flatMap((t) => t.categories || [])),
      );
      const legacyCats = editing && Array.isArray(form.categories) ? form.categories : [];
      const combinedCategories = Array.from(new Set([...legacyCats, ...allTypeCats]));

      const payload: ProductInput = {
        name: form.name.trim(),
        code: form.code?.trim() || undefined,
        category: combinedCategories[0] || form.category?.trim() || undefined,
        categories: combinedCategories,
        types: sanitizedTypeOptions.map((t) => t.name),
        typeOptions: sanitizedTypeOptions,
        description: form.description?.trim() || undefined,
        unitPrice: baselineUnitPrice,
        status: form.status,
      };

      return editing ? updateProduct(editing.id, payload) : createProduct(payload);
    },
    onSuccess: () => {
      toast.success(editing ? 'Product updated' : 'Product created');
      setFormOpen(false);
      setEditing(null);
      setForm(emptyForm);
      setCategoryInput('');
      setTypeCategoryInputs({});
      queryClient.invalidateQueries({ queryKey: ['products'] });
    },
    onError: (error: any) => {
      const msg = error?.response?.data?.message || error?.message || 'Could not save product';
      toast.error(msg);
    },
  });

  const toggleMutation = useMutation({
    mutationFn: toggleProductStatus,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['products'] }),
    onError: (error: any) => toast.error(error?.response?.data?.message || 'Could not update status'),
  });

  const deleteMutation = useMutation({
    mutationFn: deleteProduct,
    onSuccess: () => {
      toast.success('Product deleted');
      queryClient.invalidateQueries({ queryKey: ['products'] });
    },
    onError: (error: any) => toast.error(error?.response?.data?.message || 'Could not delete product'),
  });

  const rows = productsQuery.data?.data || [];
  const pagination = productsQuery.data?.pagination;

  const canSave = useMemo(() => {
    if (!form.name.trim()) return false;
    const currentTypes = form.typeOptions || [];
    if (currentTypes.length > 0) {
      return currentTypes.every((t) => {
        const pStr = String(t.unitPrice ?? '').trim();
        return t.name.trim().length > 0 && pStr !== '' && !isNaN(Number(pStr)) && Number(pStr) >= 0;
      });
    }
    const baseStr = String(form.unitPrice ?? '').trim();
    return baseStr !== '' && !isNaN(Number(baseStr)) && Number(baseStr) >= 0;
  }, [form.name, form.typeOptions, form.unitPrice]);

  const openCreate = () => {
    setEditing(null);
    setForm(emptyForm);
    setCategoryInput('');
    setTypeCategoryInputs({});
    setFormOpen(true);
  };

  const openEdit = (product: Product) => {
    setEditing(product);
    const parsedCategories = parseStringArray(product.categories);
    const existingCategories =
      parsedCategories.length > 0
        ? parsedCategories
        : parseStringArray(product.category);

    let initialTypeOptions: ProductTypeOption[] = [];
    if (Array.isArray(product.typeOptions) && product.typeOptions.length > 0) {
      initialTypeOptions = product.typeOptions.map((t: any, idx: number) => ({
        id: t.id || `type-${idx}`,
        name: t.name,
        unitPrice: t.unitPrice !== undefined && t.unitPrice !== null ? String(t.unitPrice) : '',
        status: t.status || 'ACTIVE',
        isDefault: Boolean(t.isDefault),
        categories: Array.isArray(t.categories) ? t.categories : [],
      }));
    } else if (Array.isArray(product.types) && product.types.length > 0) {
      initialTypeOptions = product.types.map((name, idx) => ({
        id: `type-${idx}`,
        name,
        unitPrice: product.unitPrice !== undefined && product.unitPrice !== null ? String(product.unitPrice) : '',
        status: 'ACTIVE',
        isDefault: idx === 0,
        categories: [],
      }));
    }

    if (initialTypeOptions.length > 0 && !initialTypeOptions.some((t) => t.isDefault)) {
      initialTypeOptions[0].isDefault = true;
    }

    const defaultOpt = initialTypeOptions.find((t) => t.isDefault);
    const initialBasePrice = defaultOpt
      ? defaultOpt.unitPrice
      : (product.unitPrice !== undefined && product.unitPrice !== null ? String(product.unitPrice) : '');

    setForm({
      name: product.name,
      code: product.code || '',
      category: product.category || existingCategories[0] || '',
      categories: existingCategories,
      types: Array.isArray(product.types) ? product.types : [],
      typeOptions: initialTypeOptions,
      description: product.description || '',
      unitPrice: initialBasePrice,
      status: product.status,
    });
    setCategoryInput('');
    setTypeCategoryInputs({});
    setFormOpen(true);
  };

  const handleAddTypeRow = () => {
    const current = form.typeOptions || [];
    const isFirst = current.length === 0;
    const newRow: ProductTypeOption = {
      id: `type-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      name: '',
      unitPrice: '',
      status: 'ACTIVE',
      isDefault: isFirst,
      categories: [],
    };
    const nextOptions = [...current, newRow];
    setForm((prev) => ({
      ...prev,
      typeOptions: nextOptions,
      types: nextOptions.map((t) => t.name).filter(Boolean),
      unitPrice: isFirst ? newRow.unitPrice : prev.unitPrice,
    }));
  };

  const handleUpdateTypeRow = (index: number, field: keyof ProductTypeOption, value: any) => {
    setForm((prev) => {
      const current = [...(prev.typeOptions || [])];
      if (!current[index]) return prev;
      const finalValue = field === 'unitPrice' ? normalizePriceInput(String(value ?? '')) : value;
      const updatedItem = {
        ...current[index],
        [field]: finalValue,
      };
      current[index] = updatedItem;
      const defaultItem = current.find((t) => t.isDefault) || current[0];
      return {
        ...prev,
        typeOptions: current,
        types: current.map((t) => t.name).filter(Boolean),
        unitPrice: defaultItem ? defaultItem.unitPrice : prev.unitPrice,
      };
    });
  };

  const handleSetDefaultType = (index: number) => {
    setForm((prev) => {
      const current = (prev.typeOptions || []).map((item, idx) => ({
        ...item,
        isDefault: idx === index,
        status: idx === index ? ('ACTIVE' as const) : item.status,
      }));
      const selected = current[index];
      return {
        ...prev,
        typeOptions: current,
        unitPrice: selected ? selected.unitPrice : prev.unitPrice,
      };
    });
  };

  const handleRemoveTypeRow = (index: number) => {
    setForm((prev) => {
      const current = (prev.typeOptions || []).filter((_, idx) => idx !== index);
      if (current.length > 0 && !current.some((t) => t.isDefault)) {
        current[0].isDefault = true;
      }
      const defaultItem = current.find((t) => t.isDefault);
      return {
        ...prev,
        typeOptions: current,
        types: current.map((t) => t.name).filter(Boolean),
        unitPrice: defaultItem ? defaultItem.unitPrice : prev.unitPrice,
      };
    });
  };

  const handleAddCategoryToType = (typeIndex: number) => {
    const current = form.typeOptions || [];
    const targetType = current[typeIndex];
    if (!targetType) return;
    const typeKey = targetType.id || String(typeIndex);
    const rawInput = typeCategoryInputs[typeKey] || '';
    const trimmed = rawInput.trim().replace(/\s+/g, ' ');
    if (!trimmed) return;

    const existingCats = Array.isArray(targetType.categories) ? targetType.categories : [];
    if (existingCats.some((c) => c.toLowerCase() === trimmed.toLowerCase())) {
      toast.error(`Category "${trimmed}" already added to this type.`);
      return;
    }

    const updatedCats = [...existingCats, trimmed];
    handleUpdateTypeRow(typeIndex, 'categories', updatedCats);
    setTypeCategoryInputs((prev) => ({ ...prev, [typeKey]: '' }));
  };

  const handleRemoveCategoryFromType = (typeIndex: number, catIndex: number) => {
    const current = form.typeOptions || [];
    const targetType = current[typeIndex];
    if (!targetType) return;
    const existingCats = Array.isArray(targetType.categories) ? targetType.categories : [];
    const updatedCats = existingCats.filter((_, idx) => idx !== catIndex);
    handleUpdateTypeRow(typeIndex, 'categories', updatedCats);
  };

  const handleAddCategory = () => {
    const trimmed = categoryInput.trim();
    if (!trimmed) return;
    const currentCategories = form.categories || [];
    if (currentCategories.some((item) => item.toLowerCase() === trimmed.toLowerCase())) {
      toast.error(`Category "${trimmed}" already added.`);
      return;
    }
    const nextCategories = [...currentCategories, trimmed];
    setForm((prev) => ({
      ...prev,
      categories: nextCategories,
      category: nextCategories[0] || '',
    }));
    setCategoryInput('');
  };

  const handleRemoveCategory = (index: number) => {
    setForm((prev) => {
      const nextCategories = (prev.categories || []).filter((_, i) => i !== index);
      return {
        ...prev,
        categories: nextCategories,
        category: nextCategories[0] || '',
      };
    });
  };

  return (
    <DashboardLayout>
      <div className="flex-1 overflow-y-auto p-4 md:p-8">
        <div className="mx-auto max-w-[1280px] space-y-6">
          <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
            <div>
              <h1 className="ui-page-title">Products</h1>
              <p className="mt-1 text-sm text-ink-soft">
                Manage selectable products, configurable categories, and type-based pricing for lead calculations.
              </p>
            </div>
            <button
              type="button"
              onClick={openCreate}
              className="ui-btn ui-btn-primary"
            >
              <Plus className="h-4 w-4" />
              <span>Add Product</span>
            </button>
          </div>

          <section className="ui-surface p-5">
            <div className="grid gap-3 md:grid-cols-[1fr_220px]">
              <div className="relative">
                <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-faint" />
                <input
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                  placeholder="Search products, code, category, type"
                  className="ui-input pl-11"
                />
              </div>
              <select
                value={status}
                onChange={(event) => setStatus(event.target.value as ProductStatus | '')}
                className="ui-input w-auto"
              >
                <option value="">All Status</option>
                <option value="ACTIVE">Active</option>
                <option value="INACTIVE">Inactive</option>
              </select>
            </div>
          </section>

          <section>
            <div className="overflow-x-auto">
              <table className="ui-table min-w-[1080px]">
                <thead>
                  <tr>
                    {['Product Name', 'Product Code', 'Types & Pricing', 'Category', 'Unit Price', 'Status', 'Created Date', 'Updated Date', 'Actions'].map((header) => (
                      <th
                        key={header}
                        className="ui-th"
                      >
                        {header}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {productsQuery.isLoading ? (
                    <tr>
                      <td colSpan={9} className="ui-td py-10 text-center text-ink-faint">
                        Loading products...
                      </td>
                    </tr>
                  ) : rows.length === 0 ? (
                    <tr>
                      <td colSpan={9} className="ui-td py-12 text-center text-ink-faint">
                        No products found
                      </td>
                    </tr>
                  ) : (
                    rows.map((product) => {
                      const typeOptionsList = Array.isArray(product.typeOptions) ? product.typeOptions : [];
                      const typesList = Array.isArray(product.types) ? product.types : [];
                      const typeLevelCategories = typeOptionsList.flatMap((t: any) =>
                        Array.isArray(t.categories) ? t.categories : [],
                      );
                      const rawProductCategories =
                        Array.isArray(product.categories) && product.categories.length > 0
                          ? product.categories
                          : product.category
                            ? [product.category]
                            : [];
                      const categoriesList = Array.from(new Set([...typeLevelCategories, ...rawProductCategories]));

                      return (
                        <tr key={product.id}>
                          <td className="ui-td font-medium text-ink">{product.name}</td>
                          <td className="ui-td text-ink-soft">{product.code || '-'}</td>
                          <td className="ui-td text-ink-soft">
                            {typeOptionsList.length > 0 ? (
                              <div className="flex flex-wrap gap-1.5 max-w-[280px]">
                                {typeOptionsList.map((opt, idx) => (
                                  <span
                                    key={opt.id || idx}
                                    className={`ui-chip border-transparent bg-accent-faint text-emerald-800`}
                                    title={
                                      opt.isDefault
                                        ? `${opt.name} (Default Type)${opt.categories?.length ? ` • Categories: ${opt.categories.join(', ')}` : ''}`
                                        : `${opt.name}${opt.categories?.length ? ` • Categories: ${opt.categories.join(', ')}` : ''}`
                                    }
                                  >
                                    <span>{opt.name}</span>
                                    <span className="text-xs opacity-90">· {formatCurrency(opt.unitPrice)}</span>
                                    {Array.isArray(opt.categories) && opt.categories.length > 0 && (
                                      <span className="ui-chip">
                                        {opt.categories.length} {opt.categories.length === 1 ? 'cat' : 'cats'}
                                      </span>
                                    )}
                                    {opt.isDefault && (
                                      <span className="ui-chip border-transparent bg-accent-soft text-emerald-800">
                                        Default
                                      </span>
                                    )}
                                  </span>
                                ))}
                              </div>
                            ) : typesList.length > 0 ? (
                              <div className="flex flex-wrap gap-1 max-w-[200px]">
                                {typesList.map((typeVal, idx) => (
                                  <span
                                    key={idx}
                                    className="ui-chip border-transparent bg-accent-soft text-emerald-800"
                                  >
                                    {typeVal}
                                  </span>
                                ))}
                              </div>
                            ) : (
                              <span className="text-ink-faint">-</span>
                            )}
                          </td>
                          <td className="ui-td text-ink-soft">
                            {categoriesList.length > 0 ? (
                              <div className="flex flex-wrap gap-1 max-w-[200px]">
                                {categoriesList.map((catVal, idx) => (
                                  <span
                                    key={idx}
                                    className="ui-chip border-transparent bg-accent-soft text-emerald-800"
                                  >
                                    {catVal}
                                  </span>
                                ))}
                              </div>
                            ) : (
                              <span className="text-ink-faint">-</span>
                            )}
                          </td>
                          <td className="ui-td font-medium text-ink">
                            {typeOptionsList.length > 0 ? (() => {
                              const prices = typeOptionsList.map((t) => Number(t.unitPrice) || 0);
                              const min = Math.min(...prices);
                              const max = Math.max(...prices);
                              return min === max ? (
                                formatCurrency(min)
                              ) : (
                                <div>
                                  <span>{formatCurrency(min)} – {formatCurrency(max)}</span>
                                  <div className="text-xs font-medium text-ink-faint">
                                    Base: {formatCurrency(product.unitPrice)}
                                  </div>
                                </div>
                              );
                            })() : (
                              formatCurrency(product.unitPrice)
                            )}
                          </td>
                          <td className="ui-td">
                            <span
                              className={`ui-chip border-transparent ${
                                product.status === 'ACTIVE'
                                  ? 'bg-accent-soft text-emerald-800'
                                  : 'bg-gray-100 text-ink-soft'
                              }`}
                            >
                              {sentenceCase(product.status)}
                            </span>
                          </td>
                          <td className="ui-td text-ink-faint">
                            {new Date(product.createdAt).toLocaleDateString()}
                          </td>
                          <td className="ui-td text-ink-faint">
                            {new Date(product.updatedAt).toLocaleDateString()}
                          </td>
                          <td className="ui-td">
                            <div className="flex items-center gap-2">
                              <button
                                type="button"
                                onClick={() => openEdit(product)}
                                className="ui-icon-btn"
                                title="Edit Product"
                              >
                                <Edit2 className="h-4 w-4" />
                              </button>
                              <button
                                type="button"
                                onClick={() => toggleMutation.mutate(product.id)}
                                className={`ui-icon-btn ${product.status === 'ACTIVE' ? '' : 'bg-gray-100 text-ink-soft'}`}
                                title={product.status === 'ACTIVE' ? 'Deactivate' : 'Activate'}
                              >
                                <Power className="h-4 w-4" />
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  if (window.confirm(`Delete product "${product.name}"?`)) {
                                    deleteMutation.mutate(product.id);
                                  }
                                }}
                                className="ui-icon-btn hover:bg-red-50 hover:text-red-700"
                                title="Delete Product"
                              >
                                <Trash2 className="h-4 w-4" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>

            {pagination && pagination.totalPages > 1 && (
              <div className="flex items-center justify-between gap-3 px-1 pt-1">
                <span className="text-sm text-ink-soft">
                  Page {pagination.page} of {pagination.totalPages} ({pagination.total} products)
                </span>
                <div className="flex gap-2">
                  <button
                    type="button"
                    disabled={pagination.page <= 1}
                    onClick={() => setPage((current) => Math.max(1, current - 1))}
                    className="ui-btn ui-btn-secondary"
                  >
                    Previous
                  </button>
                  <button
                    type="button"
                    disabled={pagination.page >= pagination.totalPages}
                    onClick={() => setPage((current) => Math.min(pagination.totalPages, current + 1))}
                    className="ui-btn ui-btn-secondary"
                  >
                    Next
                  </button>
                </div>
              </div>
            )}
          </section>
        </div>

        {formOpen && (
          <DialogFrame
            labelledBy="product-modal-title"
            className="flex max-w-3xl flex-col overflow-hidden"
          >
            <div className="flex items-center justify-between border-b border-line px-6 py-5 shrink-0 bg-white">
              <div>
                <h2 id="product-modal-title" className="ui-section-title">{editing ? 'Edit Product' : 'Add Product'}</h2>
                <p className="text-xs font-medium text-ink-faint mt-0.5">
                  Configure product details, categories, and type-based pricing.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setFormOpen(false)}
                className="ui-icon-btn" aria-label="Close product form"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="overflow-y-auto p-6 space-y-6">
              {/* 1. BASIC INFORMATION */}
              <div className="space-y-4">
                <div className="flex items-center gap-2 border-b border-line pb-2">
                  <h3 className="text-sm font-semibold text-ink">Basic information</h3>
                </div>

                <div className="grid gap-4 md:grid-cols-2">
                  <label className="space-y-2">
                    <span className="text-sm font-semibold text-ink">Product Name *</span>
                    <input
                      value={form.name}
                      onChange={(event) => setForm({ ...form, name: event.target.value })}
                      placeholder="e.g. Standard Consultation"
                      className="ui-input"
                    />
                  </label>

                  <label className="space-y-2">
                    <span className="text-sm font-semibold text-ink">Product Code</span>
                    <input
                      value={form.code}
                      onChange={(event) => setForm({ ...form, code: event.target.value })}
                      placeholder="e.g. PRD-001"
                      className="ui-input"
                    />
                  </label>

                  <label className="space-y-2">
                    <span className="text-sm font-semibold text-ink">Status</span>
                    <select
                      value={form.status}
                      onChange={(event) => setForm({ ...form, status: event.target.value as ProductStatus })}
                      className="ui-input"
                    >
                      <option value="ACTIVE">Active</option>
                      <option value="INACTIVE">Inactive</option>
                    </select>
                  </label>

                  <label className="space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-semibold text-ink">Base Unit Price *</span>
                      {(form.typeOptions || []).length > 0 && (
                        <span className="ui-chip border-transparent bg-accent-soft text-emerald-800">
                          Syncs with Default Type
                        </span>
                      )}
                    </div>
                    <input
                      type="number"
                      min="0"
                      step="any"
                      value={form.unitPrice ?? ''}
                      onChange={(event) =>
                        setForm({
                          ...form,
                          unitPrice: normalizePriceInput(event.target.value),
                        })
                      }
                      placeholder="0.00"
                      readOnly={(form.typeOptions || []).length > 0}
                      className={`ui-input ${
                        (form.typeOptions || []).length > 0 ? 'bg-canvas text-ink-soft cursor-not-allowed' : 'focus:border-emerald-600'
                      }`}
                    />
                  </label>
                </div>

                <label className="block space-y-2">
                  <span className="text-sm font-semibold text-ink">Description</span>
                  <textarea
                    rows={2}
                    value={form.description}
                    onChange={(event) => setForm({ ...form, description: event.target.value })}
                    placeholder="Optional product description or scope of work..."
                    className="ui-input"
                  />
                </label>
              </div>

              {/* 2. TYPES, PRICING & CATEGORIES */}
              <div className="space-y-4 rounded-surface border border-line bg-canvas p-4">
                <div className="flex items-center justify-between">
                  <div>
                    <div className="flex items-center gap-2">
                      <h3 className="text-sm font-semibold text-ink">Types, pricing & categories</h3>
                    </div>
                    <p className="text-xs font-medium text-ink-faint mt-1">
                      Configure distinct types with separate unit prices and type-specific categories. Each type is independently priced and categorized.
                    </p>
                  </div>
                  <span className="ui-chip shrink-0">
                    {(form.typeOptions || []).length} types configured
                  </span>
                </div>

                {/* Legacy Categories Alert if editing product has legacy product-level categories */}
                {form.categories && form.categories.length > 0 && (
                  <div className="rounded-control border border-amber-200 bg-amber-50/80 p-3 text-xs text-amber-900">
                    <div className="font-medium flex items-center gap-1.5 mb-1">
                      <AlertCircle className="w-3.5 h-3.5 text-amber-800 shrink-0" />
                      <span>Legacy Product Categories ({form.categories.length})</span>
                    </div>
                    <p className="text-xs text-amber-800 leading-relaxed">
                      This product previously had product-level categories (<strong className="font-medium">{form.categories.join(', ')}</strong>). Configure categories directly inside each specific type below. Existing categories remain preserved for historical lead selections.
                    </p>
                  </div>
                )}

                {/* Type Cards */}
                {(form.typeOptions || []).length > 0 ? (
                  <div className="space-y-3.5">
                    {(form.typeOptions || []).map((opt, idx) => {
                      const typeKey = opt.id || String(idx);
                      const typeInputVal = typeCategoryInputs[typeKey] || '';
                      const optCats = Array.isArray(opt.categories) ? opt.categories : [];

                      return (
                        <div
                          key={opt.id || idx}
                          className={`rounded-surface border bg-white p-4 transition-colors space-y-3.5 ${
                            opt.isDefault ? 'border-emerald-600 ring-1 ring-emerald-100' : 'border-line hover:border-gray-300'
                          }`}
                        >
                          {/* Type Card Header */}
                          <div className="flex items-center justify-between pb-2 border-b border-line flex-wrap gap-2">
                            <div className="flex items-center gap-2">
                              <span className="ui-chip">
                                Type #{idx + 1}
                              </span>
                              {opt.name.trim() && (
                                <span className="text-xs font-semibold text-ink max-w-[180px] truncate">
                                  {opt.name.trim()}
                                </span>
                              )}
                              {opt.isDefault && (
                                <span className="ui-chip border-transparent bg-accent-soft text-emerald-800">
                                  Default Type
                                </span>
                              )}
                            </div>

                            <div className="flex items-center gap-3">
                              <label className="inline-flex cursor-pointer items-center gap-1.5 text-xs font-medium text-ink-soft" title="Set as default type for this product">
                                <input
                                  type="radio"
                                  name="defaultProductTypeSelection"
                                  checked={Boolean(opt.isDefault)}
                                  onChange={() => handleSetDefaultType(idx)}
                                  className="h-3.5 w-3.5 cursor-pointer accent-emerald-700"
                                />
                                <span>Default</span>
                              </label>

                              <select
                                value={opt.status || 'ACTIVE'}
                                onChange={(e) => handleUpdateTypeRow(idx, 'status', e.target.value)}
                                className="ui-input w-auto"
                                title="Type Status"
                              >
                                <option value="ACTIVE">Active</option>
                                <option value="INACTIVE">Inactive</option>
                              </select>

                              <button
                                type="button"
                                onClick={() => handleRemoveTypeRow(idx)}
                                title="Remove this type"
                                aria-label="Remove this type"
                                className="rounded-control p-1 text-ink-faint hover:text-red-700 hover:bg-red-50 transition-colors cursor-pointer"
                              >
                                <Trash2 className="h-4 w-4" />
                              </button>
                            </div>
                          </div>

                          {/* Type Inputs: Name & Unit Price */}
                          <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-end">
                            <div className="sm:col-span-7">
                              <label className="ui-label block mb-1">
                                Type Name *
                              </label>
                              <input
                                type="text"
                                value={opt.name}
                                onChange={(e) => handleUpdateTypeRow(idx, 'name', e.target.value)}
                                placeholder="e.g. Basic, Premium, Online, Offline"
                                className="ui-input"
                              />
                            </div>

                            <div className="sm:col-span-5">
                              <label className="ui-label block mb-1">
                                Unit Price *
                              </label>
                              <div className="relative">
                                <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs font-medium text-ink-faint">₹</span>
                                <input
                                  type="number"
                                  min="0"
                                  step="any"
                                  value={opt.unitPrice ?? ''}
                                  onChange={(e) => handleUpdateTypeRow(idx, 'unitPrice', e.target.value)}
                                  placeholder="0.00"
                                  className="ui-input pl-7"
                                />
                              </div>
                            </div>
                          </div>

                          {/* Type-Specific Categories Sub-Section */}
                          <div className="pt-2 border-t border-line space-y-2">
                            <div className="flex items-center justify-between">
                              <div className="flex items-center gap-1.5">
                                <span className="text-xs font-medium text-ink-soft">
                                  Categories
                                </span>
                                <span className="ui-chip border-transparent bg-accent-soft text-emerald-800">
                                  {optCats.length} added
                                </span>
                              </div>
                              <span className="text-xs text-ink-faint font-medium">
                                Selectable when this type is chosen on leads
                              </span>
                            </div>

                            {/* Add Category Input */}
                            <div className="flex gap-2">
                              <input
                                type="text"
                                value={typeInputVal}
                                onChange={(e) => {
                                  const val = e.target.value;
                                  setTypeCategoryInputs((prev) => ({ ...prev, [typeKey]: val }));
                                }}
                                onKeyDown={(e) => {
                                  if (e.key === 'Enter') {
                                    e.preventDefault();
                                    handleAddCategoryToType(idx);
                                  }
                                }}
                                placeholder={`Enter category for "${opt.name.trim() || `Type #${idx + 1}`}" and press enter...`}
                                className="ui-input flex-1"
                              />
                              <button
                                type="button"
                                onClick={() => handleAddCategoryToType(idx)}
                                disabled={!typeInputVal.trim()}
                                className="ui-btn ui-btn-primary shrink-0"
                              >
                                <Plus className="w-3.5 h-3.5" />
                                <span>Add</span>
                              </button>
                            </div>

                            {/* Category Chips for this Type */}
                            {optCats.length > 0 ? (
                              <div className="flex flex-wrap gap-1.5 pt-0.5">
                                {optCats.map((catVal, catIdx) => (
                                  <span
                                    key={catIdx}
                                    className="ui-chip border-transparent bg-accent-soft text-emerald-800"
                                  >
                                    <span>{catVal}</span>
                                    <button
                                      type="button"
                                      onClick={() => handleRemoveCategoryFromType(idx, catIdx)}
                                      title={`Remove "${catVal}" from this type`}
                                      aria-label={`Remove "${catVal}" from this type`}
                                      className="p-0.5 text-emerald-800 hover:text-red-700 hover:bg-red-50 rounded transition-colors cursor-pointer"
                                    >
                                      <X className="w-3 h-3" />
                                    </button>
                                  </span>
                                ))}
                              </div>
                            ) : (
                              <p className="text-xs font-medium text-ink-faint italic">
                                No categories for this type yet. Add categories above (e.g. Online, Offline, VIP).
                              </p>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <div className="rounded-control border border-dashed border-line p-4 text-center text-xs font-medium text-ink-faint bg-white/70">
                    No types configured yet. This product will use the single Base Unit Price.
                    Click &ldquo;+ Add Type&rdquo; below to configure type-specific pricing and categories.
                  </div>
                )}

                <div className="pt-1">
                  <button
                    type="button"
                    onClick={handleAddTypeRow}
                    className="ui-btn ui-btn-secondary"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Add Type</span>
                  </button>
                </div>
              </div>
            </div>

            <div className="flex justify-end gap-3 border-t border-line px-6 py-5 shrink-0">
              <button
                type="button"
                onClick={() => setFormOpen(false)}
                className="ui-btn ui-btn-secondary"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={!canSave || saveMutation.isPending}
                onClick={() => saveMutation.mutate()}
                className="ui-btn ui-btn-primary"
              >
                {saveMutation.isPending ? 'Saving...' : 'Save Product'}
              </button>
            </div>
          </DialogFrame>
        )}
      </div>
    </DashboardLayout>
  );
};

export default ProductListPage;
