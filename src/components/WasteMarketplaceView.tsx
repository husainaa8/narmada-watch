import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Database,
  Download,
  Package,
  Plus,
  Search,
  ShoppingBag,
  Sparkles,
  Truck,
} from 'lucide-react';
import { exportWasteMarketplaceCsv } from '../utils/exportData';
import type {
  RiverStretch,
  WasteMaterialSource,
  WasteOrder,
  WasteOrderStatus,
  WasteProduct,
} from '../types/narmada';

interface WasteMarketplaceViewProps {
  products: WasteProduct[];
  orders: WasteOrder[];
  currentUserId?: string;
  isAdmin: boolean;
  canSeedCatalog: boolean;
  seedingCatalog: boolean;
  onSeedCatalog: () => void;
  onOpenCreateProduct: () => void;
  onSelectProductToBuy: (product: WasteProduct) => void;
  onAdvanceOrderStatus: (order: WasteOrder, nextStatus: WasteOrderStatus) => void;
  onExportSuccess?: (msg: string) => void;
}

const MATERIAL_CATEGORIES: ('All' | WasteMaterialSource)[] = [
  'All',
  'Recycled River Plastic',
  'Temple Floral Waste',
  'River Silt & Clay',
  'Driftwood & Reed',
];

const CraftVectorVisual: React.FC<{
  materialSource: WasteMaterialSource;
  title: string;
}> = ({ materialSource, title }) => {
  return (
    <div
      aria-label={title}
      className="w-full h-full bg-gradient-to-br from-stone-100 via-slate-100 to-teal-50/70 flex flex-col items-center justify-center p-6 text-slate-700"
    >
      <svg
        viewBox="0 0 180 120"
        className="w-40 h-28 text-teal-800/80"
        fill="none"
        aria-hidden="true"
      >
        <rect
          x="22"
          y="78"
          width="136"
          height="14"
          rx="2"
          className="fill-stone-300/70"
        />
        <path
          d="M42 42h96l-10 36H52L42 42z"
          className="fill-amber-100 stroke-stone-600"
          strokeWidth="2"
        />
        <path
          d="M52 52h76M56 62h68M72 42v36M108 42v36"
          className="stroke-stone-500/70"
          strokeWidth="1.5"
        />
        <path
          d="M36 42h108"
          className="stroke-stone-700"
          strokeWidth="3"
          strokeLinecap="round"
        />
        <circle cx="90" cy="27" r="7" className="fill-teal-700/20 stroke-teal-800" strokeWidth="1.5" />
      </svg>
      <span className="text-[11px] font-mono text-slate-500 mt-1 text-center">
        {materialSource}
      </span>
    </div>
  );
};

export const WasteMarketplaceView: React.FC<WasteMarketplaceViewProps> = ({
  products,
  orders,
  currentUserId,
  isAdmin,
  canSeedCatalog,
  seedingCatalog,
  onSeedCatalog,
  onOpenCreateProduct,
  onSelectProductToBuy,
  onAdvanceOrderStatus,
  onExportSuccess,
}) => {
  const [materialFilter, setMaterialFilter] = useState<'All' | WasteMaterialSource>('All');
  const [stretchFilter, setStretchFilter] = useState<'All' | RiverStretch>('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [imgErrors, setImgErrors] = useState<Record<string, boolean>>({});

  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return products.filter((p) => {
      if (materialFilter !== 'All' && p.materialSource !== materialFilter) return false;
      if (stretchFilter !== 'All' && p.stretch !== stretchFilter) return false;
      if (
        q &&
        !p.title.toLowerCase().includes(q) &&
        !p.ghatOrigin.toLowerCase().includes(q) &&
        !p.creatorName.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [products, materialFilter, stretchFilter, searchQuery]);

  const metrics = useMemo(() => {
    const grossSalesInr = orders.reduce((acc, o) => acc + o.totalAmountInr, 0);
    const totalUserShareInr = orders.reduce((acc, o) => acc + o.userShareInr, 0);
    const totalDevShareInr = orders.reduce((acc, o) => acc + o.developerShareInr, 0);
    const totalWasteUpcycledKg = orders.reduce(
      (acc, o) => acc + o.wasteRepurposedKg,
      0
    );
    const myCreatorEarningsInr = currentUserId
      ? orders
          .filter((o) => o.creatorId === currentUserId)
          .reduce((acc, o) => acc + o.userShareInr, 0)
      : 0;
    const myPurchaseCount = currentUserId
      ? orders.filter((o) => o.buyerId === currentUserId).length
      : 0;

    return {
      grossSalesInr,
      totalUserShareInr,
      totalDevShareInr,
      totalWasteUpcycledKg,
      myCreatorEarningsInr,
      myPurchaseCount,
    };
  }, [orders, currentUserId]);

  return (
    <div className="space-y-6">
      {/* Storefront Header & Circular Revenue-Split Brief */}
      <section
        data-tour="waste-header"
        className="bg-white border border-slate-200 rounded-xl p-6 space-y-5"
      >
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-5">
          <div className="space-y-2 max-w-2xl">
            <div className="text-xs font-mono text-teal-800">
              Best from Waste · 75% Citizen Collector &amp; 25% Developer Split
            </div>
            <h1 className="text-2xl font-semibold text-slate-900 leading-tight text-balance">
              Turn weighed river waste into verified ghat crafts and shared income
            </h1>
            <p className="text-sm text-slate-600 leading-relaxed">
              Shoreline plastics, temple marigold offerings, river silt, and driftwood collected during Narmada cleanups are crafted into utility goods. Every purchase automatically splits <strong>75%</strong> to the citizen creator and <strong>25%</strong> to platform maintenance &amp; developer operations.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={onOpenCreateProduct}
              className="min-h-[44px] px-4 py-2.5 text-xs font-medium text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition-colors inline-flex items-center gap-1.5 whitespace-nowrap"
            >
              <Plus className="w-4 h-4" />
              List Upcycled Craft
            </button>
            <button
              type="button"
              onClick={() => {
                exportWasteMarketplaceCsv(products, orders);
                onExportSuccess?.('Exported Best from Waste revenue ledger (CSV).');
              }}
              className="min-h-[44px] px-3.5 py-2.5 text-xs font-medium text-slate-800 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg transition-colors inline-flex items-center gap-1.5 whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5" />
              Export Revenue CSV
            </button>
          </div>
        </div>

        {/* Optional 1-click starter catalog seed when cloud wasteProducts is empty */}
        {canSeedCatalog && (
          <div className="px-4 py-3 bg-slate-50 border border-slate-200 rounded-lg flex flex-wrap items-center justify-between gap-3">
            <p className="text-xs text-slate-600">
              Sync the 4 starter Narmada upcycled craft batches to Firestore so buyers can place live test orders and track stock atomically.
            </p>
            <button
              type="button"
              disabled={seedingCatalog}
              onClick={onSeedCatalog}
              className="min-h-[38px] px-3.5 py-1.5 text-xs font-medium text-teal-800 bg-teal-50 hover:bg-teal-100 rounded-lg transition-colors inline-flex items-center gap-1.5 whitespace-nowrap disabled:opacity-60"
            >
              <Database className="w-3.5 h-3.5" />
              {seedingCatalog ? 'Syncing Catalog...' : 'Sync Starter Craft Catalog'}
            </button>
          </div>
        )}
      </section>

      {/* 4-Column Transparent Revenue & Diversion KPI Strip */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-xs text-slate-500">Gross Craft Sales</div>
          <div className="text-2xl font-mono font-semibold tabular-nums text-slate-900 mt-1">
            ₹{metrics.grossSalesInr.toLocaleString()}
          </div>
          <div className="text-[11px] text-slate-500 mt-0.5 font-mono tabular-nums">
            {orders.length} recorded orders
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-xs text-slate-500">Citizen Creator Share (75%)</div>
          <div className="text-2xl font-mono font-semibold tabular-nums text-emerald-700 mt-1">
            ₹{metrics.totalUserShareInr.toLocaleString()}
          </div>
          <div className="text-[11px] text-slate-500 mt-0.5 font-mono tabular-nums">
            {currentUserId
              ? `Your earnings: ₹${metrics.myCreatorEarningsInr.toLocaleString()}`
              : 'Direct to river collectors'}
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-xs text-slate-500">Developer Share (25%)</div>
          <div className="text-2xl font-mono font-semibold tabular-nums text-teal-800 mt-1">
            ₹{metrics.totalDevShareInr.toLocaleString()}
          </div>
          <div className="text-[11px] text-slate-500 mt-0.5">
            Platform ops &amp; builder revenue
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-xs text-slate-500">Waste Upcycled via Sales</div>
          <div className="text-2xl font-mono font-semibold tabular-nums text-slate-900 mt-1">
            {metrics.totalWasteUpcycledKg.toFixed(1)}
            <span className="text-xs font-mono text-slate-400 ml-1">kg</span>
          </div>
          <div className="text-[11px] text-slate-500 mt-0.5">
            Verified ghat batch provenance
          </div>
        </div>
      </section>

      {/* Catalog Filter Bar */}
      <section className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 border border-slate-200 rounded-lg">
          {MATERIAL_CATEGORIES.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setMaterialFilter(cat)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                materialFilter === cat
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {cat === 'All' ? 'All Materials' : cat}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative flex-1 min-w-[200px]">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search product, ghat, or maker..."
              className="w-full pl-8 pr-3 py-2 text-xs bg-white border border-slate-200 rounded-lg text-slate-800 focus:outline-none focus:ring-2 focus:ring-teal-600"
            />
          </div>

          <select
            aria-label="Filter crafts by river stretch"
            value={stretchFilter}
            onChange={(e) => setStretchFilter(e.target.value as 'All' | RiverStretch)}
            className="px-3 py-2 text-xs bg-white border border-slate-200 rounded-lg text-slate-700 focus:outline-none focus:ring-2 focus:ring-teal-600"
          >
            <option value="All">All Stretches</option>
            <option value="Upper Basin">Upper Basin</option>
            <option value="Central MP">Central MP</option>
            <option value="Nimar & Malwa">Nimar &amp; Malwa</option>
            <option value="Lower Estuary">Lower Estuary</option>
          </select>
        </div>
      </section>

      {/* Featured 3-Column Storefront Grid */}
      {filteredProducts.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-10 text-center space-y-3">
          <Package className="w-8 h-8 text-slate-400 mx-auto" />
          <p className="text-sm text-slate-600">
            No upcycled craft batches match the selected filters.
          </p>
          <button
            type="button"
            onClick={() => {
              setMaterialFilter('All');
              setStretchFilter('All');
              setSearchQuery('');
            }}
            className="px-4 py-2 text-xs font-medium text-teal-800 bg-teal-50 rounded-lg hover:bg-teal-100"
          >
            Reset Catalog Filters
          </button>
        </div>
      ) : (
        <section className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredProducts.map((product) => {
            const userCut = Math.round(
              (product.priceInr * product.userSharePercent) / 100
            );
            const devCut = product.priceInr - userCut;
            const isSoldOut = product.stockCount <= 0 || product.status === 'Sold Out';
            const showPhoto = Boolean(product.photoUrl && !imgErrors[product.id]);

            return (
              <article
                key={product.id}
                className="bg-white border border-slate-200 rounded-xl overflow-hidden flex flex-col justify-between transition-transform duration-150 hover:-translate-y-0.5 hover:shadow-md"
              >
                <div>
                  {/* 4:3 Studio Craft Image */}
                  <div className="aspect-[4/3] bg-stone-100 border-b border-slate-200 overflow-hidden relative">
                    {showPhoto ? (
                      <img
                        src={product.photoUrl}
                        alt={product.title}
                        referrerPolicy="no-referrer"
                        onError={() =>
                          setImgErrors((prev) => ({ ...prev, [product.id]: true }))
                        }
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <CraftVectorVisual
                        materialSource={product.materialSource}
                        title={product.title}
                      />
                    )}
                  </div>

                  {/* Card Details */}
                  <div className="p-5 space-y-2.5">
                    <div className="text-xs text-slate-500 truncate">
                      {product.materialSource} · {product.ghatOrigin}
                    </div>

                    <h2 className="text-base font-semibold text-slate-900 leading-snug">
                      {product.title}
                    </h2>

                    <p className="text-xs text-slate-600 leading-relaxed line-clamp-2">
                      {product.craftDescription}
                    </p>

                    <div className="pt-1 flex items-center justify-between text-xs text-slate-500 font-mono tabular-nums">
                      <span>{product.wasteWeightKg} kg waste / unit</span>
                      <span>
                        {isSoldOut
                          ? 'Sold Out'
                          : `${product.stockCount} available · ${product.soldCount} sold`}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Price + Dual Split Breakdown + Buy Action */}
                <div className="px-5 pb-5 pt-3 border-t border-slate-100 space-y-3">
                  <div className="flex items-baseline justify-between gap-3">
                    <div className="text-lg font-mono font-semibold tabular-nums text-slate-900">
                      ₹{product.priceInr.toLocaleString()}
                    </div>
                    <div className="text-[11px] font-mono tabular-nums text-slate-500 text-right">
                      <span className="text-emerald-700 font-medium">
                        ₹{userCut} Maker
                      </span>{' '}
                      ·{' '}
                      <span className="text-teal-800 font-medium">
                        ₹{devCut} Dev
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-2 text-xs text-slate-500">
                    <span className="truncate">By {product.creatorName}</span>
                    <span className="shrink-0">{product.stretch}</span>
                  </div>

                  <button
                    type="button"
                    disabled={isSoldOut}
                    onClick={() => onSelectProductToBuy(product)}
                    className="w-full min-h-[42px] px-4 py-2 text-xs font-medium text-white bg-teal-700 hover:bg-teal-800 disabled:bg-slate-200 disabled:text-slate-500 rounded-lg transition-colors inline-flex items-center justify-center gap-1.5 whitespace-nowrap"
                  >
                    <ShoppingBag className="w-3.5 h-3.5" />
                    {isSoldOut ? 'Sold Out' : 'Buy & Support Split'}
                  </button>
                </div>
              </article>
            );
          })}
        </section>
      )}

      {/* Transparent Dual Revenue-Split Ledger */}
      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Best from Waste Revenue-Split Ledger
            </h2>
            <p className="text-xs text-slate-500">
              Every transaction allocates 75% to the citizen waste collector/craft maker and 25% to the platform developer
            </p>
          </div>
          <div className="text-xs font-mono tabular-nums text-slate-600">
            Split Rule: 75% User / 25% Developer
          </div>
        </div>

        {orders.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-500">
            No upcycled craft orders recorded yet. Purchase an item above to verify the live 75% / 25% split.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs text-slate-500 font-medium">
                  <th className="py-2.5 px-4">Order &amp; Product</th>
                  <th className="py-2.5 px-3">Ghat Origin</th>
                  <th className="py-2.5 px-3">Maker (75%)</th>
                  <th className="py-2.5 px-3 text-right">Citizen ₹</th>
                  <th className="py-2.5 px-3 text-right">Developer ₹</th>
                  <th className="py-2.5 px-3 text-right">Gross ₹</th>
                  <th className="py-2.5 px-3">Status</th>
                  <th className="py-2.5 px-4 text-right">Fulfillment</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {orders.map((ord) => {
                  const canManage =
                    !ord.isBaselinePreview &&
                    Boolean(
                      isAdmin || (currentUserId && ord.creatorId === currentUserId)
                    );
                  return (
                    <tr key={ord.id} className="hover:bg-slate-50/70">
                      <td className="py-3 px-4">
                        <div className="font-medium text-slate-900">
                          {ord.productTitle} × {ord.quantity}
                        </div>
                        <div className="text-slate-500">
                          Buyer: {ord.buyerName} ({ord.shippingCity}) ·{' '}
                          <span className="font-mono tabular-nums">
                            {ord.wasteRepurposedKg} kg
                          </span>
                        </div>
                      </td>
                      <td className="py-3 px-3 text-slate-600">{ord.ghatOrigin}</td>
                      <td className="py-3 px-3 text-slate-700">{ord.creatorName}</td>
                      <td className="py-3 px-3 text-right font-mono tabular-nums font-semibold text-emerald-700">
                        ₹{ord.userShareInr.toLocaleString()}
                      </td>
                      <td className="py-3 px-3 text-right font-mono tabular-nums font-semibold text-teal-800">
                        ₹{ord.developerShareInr.toLocaleString()}
                      </td>
                      <td className="py-3 px-3 text-right font-mono tabular-nums font-semibold text-slate-900">
                        ₹{ord.totalAmountInr.toLocaleString()}
                      </td>
                      <td className="py-3 px-3 font-medium">
                        {ord.orderStatus === 'Fulfilled' ? (
                          <span className="text-emerald-700 inline-flex items-center gap-1">
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            Fulfilled
                          </span>
                        ) : ord.orderStatus === 'Dispatched' ? (
                          <span className="text-sky-700 inline-flex items-center gap-1">
                            <Truck className="w-3.5 h-3.5" />
                            Dispatched
                          </span>
                        ) : (
                          <span className="text-amber-700 inline-flex items-center gap-1">
                            <Sparkles className="w-3.5 h-3.5" />
                            Confirmed
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-4 text-right">
                        {canManage && ord.orderStatus === 'Confirmed' && (
                          <button
                            type="button"
                            onClick={() => onAdvanceOrderStatus(ord, 'Dispatched')}
                            className="px-2.5 py-1 text-[11px] font-medium bg-slate-900 text-white rounded hover:bg-slate-800 whitespace-nowrap"
                          >
                            Mark Dispatched
                          </button>
                        )}
                        {canManage && ord.orderStatus === 'Dispatched' && (
                          <button
                            type="button"
                            onClick={() => onAdvanceOrderStatus(ord, 'Fulfilled')}
                            className="px-2.5 py-1 text-[11px] font-medium bg-emerald-700 text-white rounded hover:bg-emerald-800 whitespace-nowrap"
                          >
                            Mark Fulfilled
                          </button>
                        )}
                        {(!canManage || ord.orderStatus === 'Fulfilled') && (
                          <span className="text-slate-400">
                            {ord.isBaselinePreview ? 'Sample' : 'Recorded'}
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
};
