import React, { useState } from 'react';
import { GripVertical, Plus, Trash2, Upload, X } from 'lucide-react';
import type { AttributeRecord, DiamondItem } from '../types';
import {
  CERT_LABS,
  CLARITY_GRADES,
  COLOR_GRADES,
  CUT_GRADES,
  DIAMOND_SHAPES,
} from '../utils/diamondLogic';

interface AdminDiamondModalProps {
  initial: DiamondItem | null;
  attributes: AttributeRecord[];
  onClose: () => void;
  onSave: (payload: Partial<DiamondItem>, existingId?: number) => Promise<void>;
}

const PRESET_IMAGES = [
  { label: 'Natural Round Macro', url: '/src/assets/images/natural_diamond_macro_1796711850741.jpg' },
  { label: 'Lab-Grown Oval Macro', url: '/src/assets/images/lab_diamond_macro_1796711851962.jpg' },
  { label: 'Emerald Step-Cut', url: '/src/assets/images/diamond_emerald_cut_1796711851941.jpg' },
  { label: 'Solitaire Ring', url: '/src/assets/images/jewelry_solitaire_ring_1796711858990.jpg' },
  { label: 'Earrings & Pendant', url: '/src/assets/images/jewelry_fine_collection_1796711851508.jpg' },
];

export const AdminDiamondModal: React.FC<AdminDiamondModalProps> = ({
  initial,
  attributes,
  onClose,
  onSave,
}) => {
  const shapes = attributes.filter((a) => a.groupName === 'shape').map((a) => a.value);
  const colors = attributes.filter((a) => a.groupName === 'color').map((a) => a.value);
  const clarities = attributes.filter((a) => a.groupName === 'clarity').map((a) => a.value);
  const cuts = attributes.filter((a) => a.groupName === 'cut').map((a) => a.value);
  const labs = attributes.filter((a) => a.groupName === 'lab').map((a) => a.value);
  const metals = attributes.filter((a) => a.groupName === 'metal').map((a) => a.value);

  const [form, setForm] = useState({
    sku: initial?.sku ?? `MV-${Date.now().toString().slice(-5)}`,
    title: initial?.title ?? '',
    description: initial?.description ?? '',
    category: initial?.category ?? ('diamond' as 'diamond' | 'jewelry'),
    jewelryType: initial?.jewelryType ?? ('' as string),
    metalOptions: initial?.metalOptions ?? ([] as string[]),
    type: initial?.type ?? ('natural' as 'natural' | 'lab-grown'),
    shape: initial?.shape ?? 'Round',
    carat: initial?.carat ?? 1.25,
    cut: initial?.cut ?? 'Ideal',
    color: initial?.color ?? 'E',
    clarity: initial?.clarity ?? 'VVS2',
    polish: initial?.polish ?? 'Excellent',
    symmetry: initial?.symmetry ?? 'Excellent',
    fluorescence: initial?.fluorescence ?? 'None',
    measurements: initial?.measurements ?? '6.90 x 6.93 x 4.25 mm',
    tablePct: initial?.tablePct ?? 57,
    depthPct: initial?.depthPct ?? 61.5,
    certLab: initial?.certLab ?? 'GIA',
    certNumber: initial?.certNumber ?? '',
    certUrl: initial?.certUrl ?? 'https://www.gia.edu/report-check',
    price: initial?.price ?? 8500,
    salePrice: initial?.salePrice ?? ('' as number | ''),
    stockQty: initial?.stockQty ?? 1,
    status: initial?.status ?? ('available' as 'available' | 'reserved' | 'sold'),
    origin: initial?.origin ?? 'Botswana',
    images:
      initial?.images && initial.images.length > 0
        ? initial.images
        : ['/src/assets/images/natural_diamond_macro_1796711850741.jpg'],
    video360Url: initial?.video360Url ?? 'turntable',
    featured: initial?.featured ?? false,
  });

  const [newImageUrl, setNewImageUrl] = useState('');
  const [dragIdx, setDragIdx] = useState<number | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const handleFileUpload = (files: FileList | null) => {
    if (!files) return;
    Array.from(files).forEach((file) => {
      if (!file.type.startsWith('image/') || file.size > 1_800_000) return;
      const reader = new FileReader();
      reader.onload = () => {
        if (typeof reader.result === 'string') {
          setForm((prev) => ({ ...prev, images: [...prev.images, reader.result as string] }));
        }
      };
      reader.readAsDataURL(file);
    });
  };

  const handleDropReorder = (targetIdx: number) => {
    if (dragIdx === null || dragIdx === targetIdx) return;
    const copy = [...form.images];
    const [moved] = copy.splice(dragIdx, 1);
    copy.splice(targetIdx, 0, moved);
    setForm((prev) => ({ ...prev, images: copy }));
    setDragIdx(null);
  };

  const toggleMetal = (m: string) => {
    setForm((prev) => ({
      ...prev,
      metalOptions: prev.metalOptions.includes(m)
        ? prev.metalOptions.filter((x) => x !== m)
        : [...prev.metalOptions, m],
    }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSaving(true);
    try {
      await onSave(
        {
          ...form,
          jewelryType:
            form.category === 'jewelry' && form.jewelryType
              ? (form.jewelryType as DiamondItem['jewelryType'])
              : null,
          salePrice: form.salePrice === '' ? null : Number(form.salePrice),
          carat: Number(form.carat),
          price: Number(form.price),
          tablePct: Number(form.tablePct),
          depthPct: Number(form.depthPct),
          stockQty: Number(form.stockQty),
          video360Url: form.video360Url.trim() || null,
        },
        initial?.id
      );
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save diamond.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-[#0E0E10]/70 flex items-center justify-center p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="diamond-editor-title"
    >
      <div className="bg-white border border-[#E4DFD5] max-w-4xl w-full max-h-[90vh] overflow-y-auto p-6 sm:p-8 relative">
        <button
          type="button"
          onClick={onClose}
          aria-label="Close diamond editor"
          className="absolute top-4 right-4 text-[#5C5852] hover:text-[#0E0E10]"
        >
          <X className="w-5 h-5" />
        </button>

        <h2 id="diamond-editor-title" className="font-serif text-2xl text-[#0E0E10] mb-6">
          {initial ? `Edit ${initial.sku}` : 'Add Certified Diamond or Fine Jewelry'}
        </h2>

        <form onSubmit={handleSubmit} className="space-y-6 text-xs">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-[#5C5852] mb-1">SKU / Stock ID *</label>
              <input
                required
                value={form.sku}
                onChange={(e) => setForm({ ...form, sku: e.target.value })}
                className="w-full border border-[#E4DFD5] px-3 py-2 font-mono"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-[#5C5852] mb-1">Product Title *</label>
              <input
                required
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
                placeholder="e.g. 1.75 ct Round Brilliant Natural Diamond"
                className="w-full border border-[#E4DFD5] px-3 py-2"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            <div>
              <label className="block text-[#5C5852] mb-1">Diamond Type</label>
              <select
                value={form.type}
                onChange={(e) =>
                  setForm({ ...form, type: e.target.value as 'natural' | 'lab-grown' })
                }
                className="w-full border border-[#E4DFD5] px-3 py-2 bg-white"
              >
                <option value="natural">Natural</option>
                <option value="lab-grown">Lab-Grown</option>
              </select>
            </div>
            <div>
              <label className="block text-[#5C5852] mb-1">Category</label>
              <select
                value={form.category}
                onChange={(e) =>
                  setForm({ ...form, category: e.target.value as 'diamond' | 'jewelry' })
                }
                className="w-full border border-[#E4DFD5] px-3 py-2 bg-white"
              >
                <option value="diamond">Loose Diamond</option>
                <option value="jewelry">Fine Jewelry</option>
              </select>
            </div>
            <div>
              <label className="block text-[#5C5852] mb-1">Shape</label>
              <select
                value={form.shape}
                onChange={(e) => setForm({ ...form, shape: e.target.value })}
                className="w-full border border-[#E4DFD5] px-3 py-2 bg-white"
              >
                {(shapes.length > 0 ? shapes : DIAMOND_SHAPES).map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[#5C5852] mb-1">Carat Weight *</label>
              <input
                type="number"
                step="0.01"
                min="0.1"
                required
                value={form.carat}
                onChange={(e) => setForm({ ...form, carat: Number(e.target.value) })}
                className="w-full border border-[#E4DFD5] px-3 py-2 tabular-nums"
              />
            </div>
          </div>

          {form.category === 'jewelry' && (
            <div className="p-4 bg-[#FAF9F6] border border-[#E4DFD5] space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-[#5C5852] mb-1">Jewelry Type</label>
                  <select
                    value={form.jewelryType}
                    onChange={(e) => setForm({ ...form, jewelryType: e.target.value })}
                    className="w-full border border-[#E4DFD5] px-3 py-2 bg-white"
                  >
                    <option value="ring">Ring</option>
                    <option value="earrings">Earrings</option>
                    <option value="pendant">Pendant</option>
                    <option value="bracelet">Bracelet</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[#5C5852] mb-1">Available Metals</label>
                  <div className="flex flex-wrap gap-1.5">
                    {(metals.length > 0
                      ? metals
                      : ['14K Yellow Gold', '18K Yellow Gold', '18K White Gold', 'Platinum 950']
                    ).map((m) => (
                      <button
                        key={m}
                        type="button"
                        onClick={() => toggleMetal(m)}
                        className={`px-2 py-1 border ${
                          form.metalOptions.includes(m)
                            ? 'bg-[#0E0E10] text-white border-[#0E0E10]'
                            : 'bg-white text-[#5C5852] border-[#E4DFD5]'
                        }`}
                      >
                        {m}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          )}

          <div className="grid grid-cols-2 sm:grid-cols-6 gap-3">
            <div>
              <label className="block text-[#5C5852] mb-1">Cut</label>
              <select
                value={form.cut}
                onChange={(e) => setForm({ ...form, cut: e.target.value })}
                className="w-full border border-[#E4DFD5] px-2.5 py-2 bg-white"
              >
                {(cuts.length > 0 ? cuts : CUT_GRADES).map((v) => (
                  <option key={v} value={v}>
                    {v}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[#5C5852] mb-1">Color</label>
              <select
                value={form.color}
                onChange={(e) => setForm({ ...form, color: e.target.value })}
                className="w-full border border-[#E4DFD5] px-2.5 py-2 bg-white"
              >
                {(colors.length > 0 ? colors : COLOR_GRADES).map((v) => (
                  <option key={v} value={v}>
                    {v}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[#5C5852] mb-1">Clarity</label>
              <select
                value={form.clarity}
                onChange={(e) => setForm({ ...form, clarity: e.target.value })}
                className="w-full border border-[#E4DFD5] px-2.5 py-2 bg-white"
              >
                {(clarities.length > 0 ? clarities : CLARITY_GRADES).map((v) => (
                  <option key={v} value={v}>
                    {v}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[#5C5852] mb-1">Polish</label>
              <input
                value={form.polish}
                onChange={(e) => setForm({ ...form, polish: e.target.value })}
                className="w-full border border-[#E4DFD5] px-2.5 py-2"
              />
            </div>
            <div>
              <label className="block text-[#5C5852] mb-1">Symmetry</label>
              <input
                value={form.symmetry}
                onChange={(e) => setForm({ ...form, symmetry: e.target.value })}
                className="w-full border border-[#E4DFD5] px-2.5 py-2"
              />
            </div>
            <div>
              <label className="block text-[#5C5852] mb-1">Fluorescence</label>
              <input
                value={form.fluorescence}
                onChange={(e) => setForm({ ...form, fluorescence: e.target.value })}
                className="w-full border border-[#E4DFD5] px-2.5 py-2"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            <div>
              <label className="block text-[#5C5852] mb-1">Measurements (L × W × H)</label>
              <input
                value={form.measurements}
                onChange={(e) => setForm({ ...form, measurements: e.target.value })}
                className="w-full border border-[#E4DFD5] px-3 py-2"
              />
            </div>
            <div>
              <label className="block text-[#5C5852] mb-1">Table %</label>
              <input
                type="number"
                step="0.1"
                value={form.tablePct}
                onChange={(e) => setForm({ ...form, tablePct: Number(e.target.value) })}
                className="w-full border border-[#E4DFD5] px-3 py-2 tabular-nums"
              />
            </div>
            <div>
              <label className="block text-[#5C5852] mb-1">Depth %</label>
              <input
                type="number"
                step="0.1"
                value={form.depthPct}
                onChange={(e) => setForm({ ...form, depthPct: Number(e.target.value) })}
                className="w-full border border-[#E4DFD5] px-3 py-2 tabular-nums"
              />
            </div>
            <div>
              <label className="block text-[#5C5852] mb-1">Origin / Country</label>
              <input
                value={form.origin}
                onChange={(e) => setForm({ ...form, origin: e.target.value })}
                className="w-full border border-[#E4DFD5] px-3 py-2"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-[#5C5852] mb-1">Certification Lab</label>
              <select
                value={form.certLab}
                onChange={(e) => setForm({ ...form, certLab: e.target.value })}
                className="w-full border border-[#E4DFD5] px-3 py-2 bg-white"
              >
                {(labs.length > 0 ? labs : CERT_LABS).map((l) => (
                  <option key={l} value={l}>
                    {l}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[#5C5852] mb-1">Certificate Number</label>
              <input
                value={form.certNumber}
                onChange={(e) => setForm({ ...form, certNumber: e.target.value })}
                className="w-full border border-[#E4DFD5] px-3 py-2 font-mono"
              />
            </div>
            <div>
              <label className="block text-[#5C5852] mb-1">Certificate Verification Link</label>
              <input
                value={form.certUrl}
                onChange={(e) => setForm({ ...form, certUrl: e.target.value })}
                className="w-full border border-[#E4DFD5] px-3 py-2"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            <div>
              <label className="block text-[#5C5852] mb-1">Price (USD) *</label>
              <input
                type="number"
                min="1"
                required
                value={form.price}
                onChange={(e) => setForm({ ...form, price: Number(e.target.value) })}
                className="w-full border border-[#E4DFD5] px-3 py-2 tabular-nums"
              />
            </div>
            <div>
              <label className="block text-[#5C5852] mb-1">Sale Price (Optional)</label>
              <input
                type="number"
                min="0"
                value={form.salePrice}
                onChange={(e) =>
                  setForm({ ...form, salePrice: e.target.value ? Number(e.target.value) : '' })
                }
                className="w-full border border-[#E4DFD5] px-3 py-2 tabular-nums"
              />
            </div>
            <div>
              <label className="block text-[#5C5852] mb-1">Stock Quantity</label>
              <input
                type="number"
                min="0"
                value={form.stockQty}
                onChange={(e) => setForm({ ...form, stockQty: Number(e.target.value) })}
                className="w-full border border-[#E4DFD5] px-3 py-2 tabular-nums"
              />
            </div>
            <div>
              <label className="block text-[#5C5852] mb-1">Status</label>
              <select
                value={form.status}
                onChange={(e) =>
                  setForm({
                    ...form,
                    status: e.target.value as 'available' | 'reserved' | 'sold',
                  })
                }
                className="w-full border border-[#E4DFD5] px-3 py-2 bg-white"
              >
                <option value="available">Available</option>
                <option value="reserved">Reserved</option>
                <option value="sold">Sold</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-[#5C5852] mb-1">Editorial Description</label>
            <textarea
              rows={2}
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              className="w-full border border-[#E4DFD5] px-3 py-2"
            />
          </div>

          {/* Drag-and-Drop Multi-Image Manager */}
          <div className="p-4 bg-[#FAF9F6] border border-[#E4DFD5] space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="font-medium text-[#0E0E10]">
                Gallery Images (Drag to reorder · First image is primary)
              </p>
              <label className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-white border border-[#E4DFD5] cursor-pointer hover:border-[#0E0E10]">
                <Upload className="w-3.5 h-3.5" />
                <span>Upload Image</span>
                <input
                  type="file"
                  accept="image/*"
                  multiple
                  className="hidden"
                  onChange={(e) => handleFileUpload(e.target.files)}
                />
              </label>
            </div>

            <div className="flex flex-wrap gap-3">
              {form.images.map((img, idx) => (
                <div
                  key={`${img.slice(0, 32)}-${idx}`}
                  draggable
                  onDragStart={() => setDragIdx(idx)}
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={() => handleDropReorder(idx)}
                  className="relative w-24 h-24 bg-white border border-[#E4DFD5] group cursor-move overflow-hidden"
                >
                  <img src={img} alt={`Slide ${idx + 1}`} className="w-full h-full object-cover" />
                  <span className="absolute top-1 left-1 bg-[#0E0E10]/80 text-white p-0.5">
                    <GripVertical className="w-3 h-3" />
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      setForm((prev) => ({
                        ...prev,
                        images: prev.images.filter((_, i) => i !== idx),
                      }))
                    }
                    aria-label="Remove image"
                    className="absolute top-1 right-1 bg-white/90 text-red-700 p-0.5"
                  >
                    <Trash2 className="w-3 h-3" />
                  </button>
                </div>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {PRESET_IMAGES.map((p) => (
                <button
                  key={p.url}
                  type="button"
                  onClick={() =>
                    setForm((prev) => ({
                      ...prev,
                      images: prev.images.includes(p.url) ? prev.images : [...prev.images, p.url],
                    }))
                  }
                  className="px-2.5 py-1 bg-white border border-[#E4DFD5] text-[11px] hover:border-[#C5A059]"
                >
                  + {p.label}
                </button>
              ))}
            </div>

            <div className="flex gap-2">
              <input
                value={newImageUrl}
                onChange={(e) => setNewImageUrl(e.target.value)}
                placeholder="Or paste HTTPS image URL..."
                className="flex-1 bg-white border border-[#E4DFD5] px-3 py-1.5"
              />
              <button
                type="button"
                onClick={() => {
                  if (newImageUrl.trim()) {
                    setForm((prev) => ({
                      ...prev,
                      images: [...prev.images, newImageUrl.trim()],
                    }));
                    setNewImageUrl('');
                  }
                }}
                className="px-3 py-1.5 border border-[#0E0E10] inline-flex items-center gap-1"
              >
                <Plus className="w-3 h-3" /> Add URL
              </button>
            </div>
          </div>

          <div className="flex items-center justify-between pt-2">
            <label className="inline-flex items-center gap-2 text-xs text-[#0E0E10]">
              <input
                type="checkbox"
                checked={form.featured}
                onChange={(e) => setForm({ ...form, featured: e.target.checked })}
              />
              Feature on Storefront Homepage
            </label>

            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2.5 border border-[#E4DFD5] text-[#5C5852]"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="px-6 py-2.5 bg-[#0E0E10] text-white uppercase tracking-[0.12em] font-medium"
              >
                {saving ? 'Saving...' : initial ? 'Save Changes' : 'Create Diamond'}
              </button>
            </div>
          </div>
          {error && <p className="text-xs text-red-700">{error}</p>}
        </form>
      </div>
    </div>
  );
};
