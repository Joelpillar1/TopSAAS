import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Search, X } from 'lucide-react';
import type { Product } from '../types';
import { ProductLogo } from './ProductLogo';
import { getWebsiteFavicon } from '../utils/logo';

interface ProductSearchModalProps {
  products: Product[];
  /** Products owned by paid subscribers; always ranked ahead of free listings. */
  paidProductIds?: ReadonlySet<string>;
  onSelectProduct: (product: Product) => void;
}

const MAX_RESULTS = 8;
const OPEN_SEARCH_EVENT = 'topsaas:open-product-search';

/** Open the global app search without re-rendering the whole page. */
export function openProductSearchModal() {
  if (typeof window === 'undefined') return;
  // Pause heavy ambient effects (snowfall) before the modal even mounts so
  // the click, focus and first keystrokes never queue behind their work.
  document.documentElement.classList.add('search-modal-open');
  window.dispatchEvent(new Event(OPEN_SEARCH_EVENT));
}

interface SearchEntry {
  product: Product;
  name: string;
  haystack: string;
  paid: boolean;
}

const isPaidProduct = (product: Product, paidProductIds?: ReadonlySet<string>): boolean => {
  if (paidProductIds?.has(product.id)) return true;
  return Boolean(
    product.verified ||
    product.autoRelaunchPaid ||
    product.autoRelaunch ||
    product.featured ||
    product.isSponsored ||
    (product.sponsorTier && product.sponsorTier !== 'none' && product.sponsorTier !== 'trial')
  );
};

const sortByRank = (list: Product[]): Product[] =>
  list.sort((a, b) => (a.rank ?? 0) - (b.rank ?? 0));

export const ProductSearchModal: React.FC<ProductSearchModalProps> = ({
  products,
  paidProductIds,
  onSelectProduct,
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement | null>(null);

  const closeModal = useCallback(() => {
    setIsOpen(false);
    setQuery('');
    setActiveIndex(0);
  }, []);

  useEffect(() => {
    const handleOpen = () => {
      setQuery('');
      setActiveIndex(0);
      setIsOpen(true);
    };
    window.addEventListener(OPEN_SEARCH_EVENT, handleOpen);
    return () => window.removeEventListener(OPEN_SEARCH_EVENT, handleOpen);
  }, []);

  // Focus before paint and own the scroll lock through a root class (avoids
  // layout shifts and conflicts with the mobile drawer's scroll lock).
  useLayoutEffect(() => {
    if (!isOpen) return;
    const root = document.documentElement;
    root.classList.add('search-modal-open');
    inputRef.current?.focus({ preventScroll: true });
    return () => {
      root.classList.remove('search-modal-open');
    };
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') closeModal();
    };
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [isOpen, closeModal]);

  // Precompute normalized search fields once per product list instead of lowercasing every keystroke.
  const searchIndex = useMemo(() => {
    const entries: SearchEntry[] = products.map((product) => {
      const name = product.name?.toLowerCase() || '';
      const tagline = product.tagline?.toLowerCase() || '';
      const category = String(product.category || '').toLowerCase();
      return {
        product,
        name,
        haystack: `${name}\n${tagline}\n${category}`,
        paid: isPaidProduct(product, paidProductIds),
      };
    });
    const popular = [...entries]
      .sort((a, b) => {
        if (a.paid !== b.paid) return a.paid ? -1 : 1;
        return (a.product.rank ?? 0) - (b.product.rank ?? 0);
      })
      .slice(0, MAX_RESULTS)
      .map((entry) => entry.product);
    return { entries, popular };
  }, [products, paidProductIds]);

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return searchIndex.popular;

    const paidStarts: Product[] = [];
    const paidContains: Product[] = [];
    const freeStarts: Product[] = [];
    const freeContains: Product[] = [];

    for (const entry of searchIndex.entries) {
      const startsWith = entry.name.startsWith(q);
      if (!startsWith && !entry.haystack.includes(q)) continue;
      if (entry.paid) {
        (startsWith ? paidStarts : paidContains).push(entry.product);
      } else {
        (startsWith ? freeStarts : freeContains).push(entry.product);
      }
    }

    return [
      ...sortByRank(paidStarts),
      ...sortByRank(paidContains),
      ...sortByRank(freeStarts),
      ...sortByRank(freeContains),
    ].slice(0, MAX_RESULTS);
  }, [searchIndex, query]);

  if (!isOpen) return null;

  const handleSelect = (product: Product) => {
    closeModal();
    onSelectProduct(product);
  };

  const handleQueryChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    setQuery(event.target.value);
    // Reset highlight in the same render as the text so the row highlight
    // never lags a frame behind the filtered results.
    setActiveIndex(0);
  };

  const activeResultIndex = Math.min(activeIndex, Math.max(results.length - 1, 0));

  const handleKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      setActiveIndex((index) => Math.min(index + 1, Math.max(results.length - 1, 0)));
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      setActiveIndex((index) => Math.max(index - 1, 0));
    } else if (event.key === 'Enter') {
      event.preventDefault();
      const product = results[activeResultIndex];
      if (product) handleSelect(product);
    }
  };

  return createPortal(
    <div
      className="fixed inset-0 z-[120] flex touch-manipulation items-start justify-center bg-black/40 px-4 pt-[12vh] sm:pt-[16vh]"
      onClick={closeModal}
      role="presentation"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Search apps"
        onClick={(event) => event.stopPropagation()}
        style={{ contain: 'layout style' }}
        className="w-full max-w-xl overflow-hidden rounded-2xl border border-neutral-200/90 bg-surface shadow-[0_24px_60px_rgba(0,0,0,0.25)]"
      >
        <div className="relative flex items-center border-b border-neutral-100">
          <Search className="pointer-events-none absolute left-4 h-4 w-4 text-neutral-400" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={handleQueryChange}
            onKeyDown={handleKeyDown}
            placeholder="Search apps on TopSAAS..."
            autoComplete="off"
            autoCorrect="off"
            autoCapitalize="none"
            spellCheck={false}
            enterKeyHint="search"
            className="w-full bg-transparent py-3.5 pl-11 pr-10 text-sm text-neutral-950 placeholder:text-neutral-400 focus:outline-hidden"
          />
          <button
            type="button"
            onClick={closeModal}
            aria-label="Close search"
            className="absolute right-3 flex h-7 w-7 items-center justify-center rounded-lg text-neutral-400 hover:bg-neutral-100 hover:text-neutral-700 cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="max-h-[52vh] touch-pan-y overflow-y-auto overscroll-contain py-2">
          {results.length === 0 ? (
            <p className="px-4 py-6 text-center text-[13px] text-neutral-500">
              No apps match &ldquo;{query.trim()}&rdquo;.
            </p>
          ) : (
            <>
              <p className="px-4 pb-1.5 pt-1 text-[10.5px] font-bold uppercase tracking-wide text-neutral-400">
                {query.trim() ? 'Results' : 'Popular apps'}
              </p>
              {results.map((product, index) => (
                <button
                  key={product.id}
                  type="button"
                  onClick={() => handleSelect(product)}
                  className={`flex w-full items-center gap-3 px-4 py-2.5 text-left transition-colors cursor-pointer ${
                    index === activeResultIndex ? 'bg-neutral-100' : 'hover:bg-neutral-100'
                  }`}
                >
                  <ProductLogo
                    src={product.logoUrl || getWebsiteFavicon(product.url)}
                    alt={product.name}
                    className="h-8 w-8 rounded-lg object-cover"
                    containerClassName="relative flex h-8 w-8 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-neutral-100"
                    iconClassName="h-4 w-4 text-neutral-400"
                  />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[13.5px] font-bold text-neutral-950">
                      {product.name}
                    </span>
                    <span className="block truncate text-[12px] text-neutral-500">{product.tagline}</span>
                  </span>
                  <span className="shrink-0 rounded-full border border-neutral-200 px-2 py-0.5 text-[10.5px] font-semibold text-neutral-500">
                    {product.category}
                  </span>
                </button>
              ))}
            </>
          )}
        </div>
      </div>
    </div>,
    document.body
  );
};
