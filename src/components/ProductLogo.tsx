import React, { useEffect, useState } from 'react';
import { Globe } from 'lucide-react';

// Remember logos that already finished loading so remounted instances (for
// example search results as the query changes) paint them immediately instead
// of flashing the globe placeholder first.
const loadedLogoSrcs = new Set<string>();

interface ProductLogoProps {
  src?: string | null;
  alt?: string;
  className?: string;
  iconClassName?: string;
  containerClassName?: string;
  badge?: React.ReactNode;
  /** Intrinsic size hints so the browser reserves space before the image loads. */
  width?: number;
  height?: number;
}

export const ProductLogo: React.FC<ProductLogoProps> = ({
  src,
  alt = 'Product Logo',
  className = 'h-full w-full object-cover',
  iconClassName = 'h-3.5 w-3.5 text-black shrink-0',
  containerClassName = 'relative flex items-center justify-center overflow-hidden rounded-md border border-neutral-200 bg-surface shadow-2xs',
  badge,
  width = 64,
  height = 64,
}) => {
  const [hasError, setHasError] = useState(false);
  const [isLoaded, setIsLoaded] = useState(() => Boolean(src && loadedLogoSrcs.has(src)));

  useEffect(() => {
    setHasError(false);
    setIsLoaded(Boolean(src && loadedLogoSrcs.has(src)));
  }, [src]);

  const resolvedContainerClassName = /(^|\s)relative(\s|$)/.test(containerClassName)
    ? containerClassName
    : `relative ${containerClassName}`;

  return (
    <div className={resolvedContainerClassName}>
      {/* While loading or if error / unreachable, show a generic globe */}
      {(!src || hasError || !isLoaded) && (
        <div className="absolute inset-0 flex items-center justify-center bg-surface z-0">
          <Globe className={iconClassName} />
        </div>
      )}

      {src && !hasError && (
        <img
          key={src}
          src={src}
          alt={alt}
          width={width}
          height={height}
          draggable={false}
          onLoad={() => {
            loadedLogoSrcs.add(src);
            setIsLoaded(true);
          }}
          onError={() => setHasError(true)}
          className={`${className} relative z-10 ${isLoaded ? 'opacity-100' : 'opacity-0'} transition-opacity duration-150`}
          referrerPolicy="no-referrer"
        />
      )}

      {badge}
    </div>
  );
};
