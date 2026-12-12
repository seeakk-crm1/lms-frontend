import React, { useCallback, useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Check, Search } from 'lucide-react';
import { OVERLAY_Z_INDEX } from '../../constants/overlayZIndex';

export interface AnchoredMenuOption {
  value: string;
  label: string;
  color?: string;
}

export interface AnchoredMenuTriggerProps {
  ref: React.RefObject<HTMLButtonElement | null>;
  type: 'button';
  onClick: (event: React.MouseEvent<HTMLButtonElement>) => void;
  onKeyDown: (event: React.KeyboardEvent<HTMLButtonElement>) => void;
  'aria-haspopup': 'listbox';
  'aria-expanded': boolean;
  'aria-controls': string | undefined;
}

interface AnchoredMenuProps {
  /** Accessible name of the option list, also shown as the menu heading. */
  label: string;
  options: AnchoredMenuOption[];
  value?: string;
  onSelect: (value: string) => void;
  /** When given, a "Clear" button is shown while a value is selected. */
  onClear?: () => void;
  /** Search appears when there are more options than this. */
  searchThreshold?: number;
  zIndex?: number;
  children: (trigger: AnchoredMenuTriggerProps, isOpen: boolean) => React.ReactNode;
}

const VIEWPORT_MARGIN = 8;
const TRIGGER_GAP = 4;
const MIN_WIDTH = 240;
const MAX_HEIGHT = 340;

/**
 * Single-select menu anchored to a button and rendered in a portal, so scrolling
 * containers (e.g. tables) never clip it. Focus stays on one element and the
 * highlighted option is exposed through `aria-activedescendant`.
 */
const AnchoredMenu: React.FC<AnchoredMenuProps> = ({
  label,
  options,
  value = '',
  onSelect,
  onClear,
  searchThreshold = 7,
  zIndex = OVERLAY_Z_INDEX.DROPDOWN,
  children,
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [activeIndex, setActiveIndex] = useState(-1);
  const [position, setPosition] = useState<React.CSSProperties | null>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const clearRef = useRef<HTMLButtonElement>(null);
  const listId = useId();

  const isSearchable = options.length > searchThreshold;
  const showClear = Boolean(onClear && value);

  const visibleOptions = useMemo(() => {
    const term = searchTerm.trim().toLowerCase();
    return term ? options.filter((option) => option.label.toLowerCase().includes(term)) : options;
  }, [options, searchTerm]);

  const close = useCallback((returnFocus: boolean) => {
    setIsOpen(false);
    setPosition(null);
    if (returnFocus) triggerRef.current?.focus({ preventScroll: true });
  }, []);

  const open = () => {
    setSearchTerm('');
    setActiveIndex(Math.max(0, options.findIndex((option) => option.value === value)));
    setIsOpen(true);
  };

  const updatePosition = useCallback(() => {
    const trigger = triggerRef.current;
    if (!trigger) return;
    const rect = trigger.getBoundingClientRect();
    if (rect.bottom < 0 || rect.top > window.innerHeight || rect.right < 0 || rect.left > window.innerWidth) {
      close(false);
      return;
    }

    const width = Math.min(Math.max(MIN_WIDTH, rect.width), window.innerWidth - VIEWPORT_MARGIN * 2);
    const left = Math.max(VIEWPORT_MARGIN, Math.min(rect.left, window.innerWidth - width - VIEWPORT_MARGIN));
    const spaceBelow = window.innerHeight - rect.bottom - TRIGGER_GAP - VIEWPORT_MARGIN;
    const spaceAbove = rect.top - TRIGGER_GAP - VIEWPORT_MARGIN;
    const openAbove = spaceBelow < 220 && spaceAbove > spaceBelow;

    setPosition({
      left,
      width,
      maxHeight: Math.min(MAX_HEIGHT, openAbove ? spaceAbove : spaceBelow),
      ...(openAbove
        ? { bottom: window.innerHeight - rect.top + TRIGGER_GAP }
        : { top: rect.bottom + TRIGGER_GAP }),
    });
  }, [close]);

  useLayoutEffect(() => {
    if (!isOpen) return;
    updatePosition();

    const handleScroll = (event: Event) => {
      if (menuRef.current?.contains(event.target as Node)) return;
      updatePosition();
    };
    window.addEventListener('resize', updatePosition);
    window.addEventListener('scroll', handleScroll, true);
    return () => {
      window.removeEventListener('resize', updatePosition);
      window.removeEventListener('scroll', handleScroll, true);
    };
  }, [isOpen, updatePosition]);

  useEffect(() => {
    if (!isOpen) return;
    const handlePointerDown = (event: PointerEvent) => {
      const target = event.target as Node;
      if (menuRef.current?.contains(target) || triggerRef.current?.contains(target)) return;
      close(false);
    };
    document.addEventListener('pointerdown', handlePointerDown, true);
    return () => document.removeEventListener('pointerdown', handlePointerDown, true);
  }, [close, isOpen]);

  const isPositioned = position !== null;
  useEffect(() => {
    if (!isOpen || !isPositioned) return;
    (searchRef.current ?? listRef.current)?.focus({ preventScroll: true });
  }, [isOpen, isPositioned]);

  useEffect(() => {
    if (!isPositioned || activeIndex < 0) return;
    document.getElementById(`${listId}-${activeIndex}`)?.scrollIntoView({ block: 'nearest' });
  }, [activeIndex, isPositioned, listId]);

  const selectOption = (option: AnchoredMenuOption) => {
    onSelect(option.value);
    close(true);
  };

  const handleMenuKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    // Portal events still bubble through the React tree (table headers, rows, drawers).
    event.stopPropagation();
    if (event.nativeEvent.isComposing) return;

    if (event.key === 'Escape') {
      event.preventDefault();
      close(true);
      return;
    }

    const isOnClear = event.target === clearRef.current;
    if (event.key === 'Tab') {
      if (showClear && !isOnClear && !event.shiftKey) {
        event.preventDefault();
        clearRef.current?.focus();
      } else if (isOnClear && event.shiftKey) {
        event.preventDefault();
        (searchRef.current ?? listRef.current)?.focus();
      } else {
        event.preventDefault();
        close(true);
      }
      return;
    }
    if (isOnClear) return;

    const count = visibleOptions.length;
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      if (count === 0) return;
      const step = event.key === 'ArrowDown' ? 1 : -1;
      setActiveIndex((current) => (current + step + count) % count);
    } else if (event.key === 'Enter' || (event.key === ' ' && !isSearchable)) {
      event.preventDefault();
      const option = visibleOptions[activeIndex];
      if (option) selectOption(option);
    } else if (!isSearchable && (event.key === 'Home' || event.key === 'End')) {
      event.preventDefault();
      setActiveIndex(event.key === 'Home' ? 0 : count - 1);
    }
  };

  const activeDescendant = visibleOptions[activeIndex] ? `${listId}-${activeIndex}` : undefined;

  return (
    <>
      {children(
        {
          ref: triggerRef,
          type: 'button',
          onClick: (event) => {
            event.stopPropagation();
            if (isOpen) close(true);
            else open();
          },
          onKeyDown: (event) => {
            if (!isOpen && (event.key === 'ArrowDown' || event.key === 'ArrowUp')) {
              event.preventDefault();
              open();
            }
          },
          'aria-haspopup': 'listbox',
          'aria-expanded': isOpen,
          'aria-controls': isOpen ? listId : undefined,
        },
        isOpen,
      )}

      {isOpen &&
        createPortal(
          <div
            ref={menuRef}
            onClick={(event) => event.stopPropagation()}
            onKeyDown={handleMenuKeyDown}
            style={{ zIndex, ...(position ?? { top: 0, left: 0, visibility: 'hidden' }) }}
            className="fixed flex flex-col overflow-hidden rounded-xl border border-gray-200 bg-white text-left font-medium normal-case tracking-normal text-gray-700 shadow-xl"
          >
            <div className="flex min-h-10 shrink-0 items-center justify-between gap-2 border-b border-gray-100 bg-gray-50 px-3 py-1.5">
              <span className="truncate text-xs font-semibold text-gray-600">{label}</span>
              {showClear && (
                <button
                  ref={clearRef}
                  type="button"
                  onClick={() => {
                    onClear?.();
                    close(true);
                  }}
                  className="shrink-0 cursor-pointer rounded-md px-2 py-1 text-xs font-semibold text-emerald-700 hover:bg-emerald-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500"
                  aria-label={`Clear ${label}`}
                >
                  Clear
                </button>
              )}
            </div>

            {isSearchable && (
              <div className="flex shrink-0 items-center gap-2 border-b border-gray-100 px-3 py-2">
                <Search className="h-3.5 w-3.5 shrink-0 text-gray-400" aria-hidden="true" />
                <input
                  ref={searchRef}
                  type="text"
                  role="combobox"
                  aria-autocomplete="list"
                  aria-expanded="true"
                  aria-controls={listId}
                  aria-activedescendant={activeDescendant}
                  aria-label={`Search ${label}`}
                  autoComplete="off"
                  placeholder="Search..."
                  value={searchTerm}
                  onChange={(event) => {
                    setSearchTerm(event.target.value);
                    setActiveIndex(0);
                  }}
                  className="w-full border-none bg-transparent text-sm text-gray-900 placeholder:text-gray-400 focus:outline-none"
                />
              </div>
            )}

            <div
              ref={listRef}
              id={listId}
              role="listbox"
              aria-label={label}
              aria-activedescendant={isSearchable ? undefined : activeDescendant}
              tabIndex={isSearchable ? -1 : 0}
              className="min-h-0 flex-1 overflow-y-auto p-1 focus:outline-none"
            >
              {visibleOptions.map((option, index) => {
                const isSelected = option.value === value;
                return (
                  <div
                    key={option.value}
                    id={`${listId}-${index}`}
                    role="option"
                    aria-selected={isSelected}
                    onMouseEnter={() => setActiveIndex(index)}
                    onClick={() => selectOption(option)}
                    className={`flex min-h-9 cursor-pointer items-center gap-2 rounded-lg px-3 py-1.5 text-sm ${
                      isSelected ? 'font-semibold text-emerald-700' : 'text-gray-700'
                    } ${index === activeIndex ? 'bg-emerald-50 ring-1 ring-inset ring-emerald-200' : ''}`}
                  >
                    {option.color && (
                      <span
                        className="h-2.5 w-2.5 shrink-0 rounded-full border border-gray-200"
                        style={{ backgroundColor: option.color }}
                        aria-hidden="true"
                      />
                    )}
                    <span className="min-w-0 flex-1 break-words">{option.label}</span>
                    {isSelected && <Check className="h-4 w-4 shrink-0 text-emerald-600" aria-hidden="true" />}
                  </div>
                );
              })}
            </div>
            {visibleOptions.length === 0 && (
              <p role="status" className="px-3 pb-4 pt-2 text-center text-sm text-gray-500">
                {searchTerm.trim() ? `No options found for "${searchTerm.trim()}"` : 'No options available'}
              </p>
            )}
          </div>,
          document.body,
        )}
    </>
  );
};

export default AnchoredMenu;
