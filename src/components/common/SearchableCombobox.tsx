import React, { useState, useEffect, useRef } from 'react';
import { Search, ChevronDown, Check, User, X } from 'lucide-react';
import { getImageUrl } from '../../utils/getImageUrl';

export interface ComboboxItem {
  id: string;
  name: string;
  subtext?: string;
  code?: string;
  avatarUrl?: string | null;
  searchString?: string;
}

export interface SearchableComboboxProps {
  items: ComboboxItem[];
  value: string;
  onChange: (id: string) => void;
  placeholder: string;
  searchPlaceholder: string;
  emptyText: string;
  icon?: React.ReactNode;
}

export const SearchableCombobox: React.FC<SearchableComboboxProps> = ({
  items,
  value,
  onChange,
  placeholder,
  searchPlaceholder,
  emptyText,
  icon,
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const containerRef = useRef<HTMLDivElement>(null);

  const selectedItem = items.find((item) => item.id === value);

  const filteredItems = items.filter((item) => {
    if (!searchQuery.trim()) return true;
    const q = searchQuery.toLowerCase();
    const nameMatch = item.name.toLowerCase().includes(q);
    const subtextMatch = item.subtext ? item.subtext.toLowerCase().includes(q) : false;
    const codeMatch = item.code ? item.code.toLowerCase().includes(q) : false;
    const customMatch = item.searchString ? item.searchString.toLowerCase().includes(q) : false;
    return nameMatch || subtextMatch || codeMatch || customMatch;
  });

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  return (
    <div ref={containerRef} className="relative w-full">
      <button
        type="button"
        onClick={() => setIsOpen(!isOpen)}
        className={`w-full px-3.5 py-2.5 bg-white border ${
          isOpen ? 'border-emerald-500 ring-2 ring-emerald-500/20 bg-white' : 'border-line'
        } rounded-control text-left flex items-center justify-between gap-2 transition-colors hover:bg-white`}
      >
        <div className="flex items-center gap-2.5 overflow-hidden">
          {selectedItem?.avatarUrl ? (
            <img
              src={getImageUrl(selectedItem.avatarUrl)}
              alt={selectedItem.name}
              className="w-6 h-6 rounded-full object-cover shrink-0"
            />
          ) : (
            <div className="text-ink-faint shrink-0">{icon || <User className="w-4 h-4" />}</div>
          )}
          <span className={`text-xs sm:text-sm font-semibold truncate ${selectedItem ? 'text-ink font-medium' : 'text-ink-faint'}`}>
            {selectedItem ? (
              <span className="flex items-center gap-2">
                <span>{selectedItem.name}</span>
                {selectedItem.subtext && <span className="text-ink-faint font-normal text-xs">({selectedItem.subtext})</span>}
              </span>
            ) : (
              placeholder
            )}
          </span>
        </div>
        <div className="flex items-center gap-1 shrink-0">
          {selectedItem && (
            <button aria-label="Clear selection"
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onChange('');
              }}
              className="ui-icon-btn h-8 w-8"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
          <ChevronDown className={`w-4 h-4 text-ink-faint transition-transform ${isOpen ? 'rotate-180' : ''}`} />
        </div>
      </button>

      {isOpen && (
        <div className="absolute z-50 left-0 right-0 mt-1 bg-white border border-line rounded-surface shadow-float overflow-hidden max-h-64 flex flex-col">
          <div className="p-2 border-b border-line bg-canvas">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-ink-faint absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                autoFocus
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={searchPlaceholder}
                className="ui-input pl-8 pr-3"
              />
            </div>
          </div>

          <div className="overflow-y-auto flex-1 p-1 custom-scrollbar">
            {filteredItems.length === 0 ? (
              <div className="p-4 text-center text-xs text-ink-faint font-medium">{emptyText}</div>
            ) : (
              filteredItems.map((item) => {
                const isSelected = item.id === value;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      onChange(item.id);
                      setIsOpen(false);
                      setSearchQuery('');
                    }}
                    className={`w-full px-3 py-2 text-left rounded-control text-xs flex items-center justify-between transition-colors ${
                      isSelected ? 'bg-accent-faint text-emerald-900 font-medium' : 'hover:bg-accent-faint text-gray-700 font-medium'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 overflow-hidden">
                      {item.avatarUrl ? (
                        <img
                          src={getImageUrl(item.avatarUrl)}
                          alt={item.name}
                          className="w-6 h-6 rounded-full object-cover shrink-0"
                        />
                      ) : (
                        <div className="w-6 h-6 rounded-full bg-gray-100 flex items-center justify-center text-ink-faint text-xs font-medium shrink-0">
                          {item.name.charAt(0)}
                        </div>
                      )}
                      <div className="truncate">
                        <p className="truncate text-xs font-medium text-ink">{item.name}</p>
                        {item.subtext && <p className="truncate text-xs text-ink-faint font-normal">{item.subtext}</p>}
                      </div>
                    </div>
                    {isSelected && <Check className="w-4 h-4 text-emerald-700 shrink-0" />}
                  </button>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
};
