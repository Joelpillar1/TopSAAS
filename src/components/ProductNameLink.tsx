import React from 'react';
import { Product } from '../types';
import { playSound } from '../utils/sound';
import { formatOutboundUrl, trackOutboundClick } from '../utils/referral';

interface ProductNameLinkProps {
  product: Product;
  soundEnabled: boolean;
  campaign: string;
  className: string;
  fallbackClassName?: string;
  onTrackClick?: (productId: string, url: string) => void;
  fallbackHref?: string;
  onFallbackClick?: () => void;
}

/**
 * Renders the app name as a direct outbound link to `product.url` while stopping
 * propagation so clicking elsewhere on the parent card still opens product details.
 */
export const ProductNameLink: React.FC<ProductNameLinkProps> = ({
  product,
  soundEnabled,
  campaign,
  className,
  fallbackClassName,
  onTrackClick,
  fallbackHref,
  onFallbackClick,
}) => {
  const outboundHref = product.url
    ? formatOutboundUrl(product.url, {
        campaign,
        productId: product.id,
        productName: product.name,
      })
    : '';

  if (outboundHref) {
    return (
      <a
        href={outboundHref}
        target="_blank"
        rel="noopener"
        onClick={(e) => {
          e.stopPropagation();
          playSound('click', soundEnabled);
          trackOutboundClick(product.id, product.url, product.name, onTrackClick);
        }}
        onKeyDown={(e) => e.stopPropagation()}
        title={`Visit ${product.name}`}
        className={className}
      >
        {product.name}
      </a>
    );
  }

  if (fallbackHref && onFallbackClick) {
    return (
      <a
        href={fallbackHref}
        onClick={(e) => {
          if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
          e.preventDefault();
          e.stopPropagation();
          onFallbackClick();
        }}
        onKeyDown={(e) => e.stopPropagation()}
        className={fallbackClassName || className}
      >
        {product.name}
      </a>
    );
  }

  return <span className={fallbackClassName || className}>{product.name}</span>;
};
