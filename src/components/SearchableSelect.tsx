import React, { useState, useRef, useEffect, useMemo, ChangeEvent } from 'react';
import { Check, ChevronDown, Search } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';

export interface Option {
    value: string;
    label: string;
    color?: string;
}

interface SearchableSelectProps {
    options: Option[];
    value: string;
    onChange: (e: { target: { name: string; value: string } }) => void;
    placeholder: string;
    name: string;
    allowClear?: boolean;
    clearLabel?: string;
    size?: 'sm' | 'md';
    className?: string;
}

const SearchableSelect: React.FC<SearchableSelectProps> = ({
    options,
    value,
    onChange,
    placeholder,
    name,
    allowClear = false,
    clearLabel = 'None',
    size = 'md',
    className = '',
}) => {
    const [isOpen, setIsOpen] = useState(false);
    const [searchTerm, setSearchTerm] = useState('');
    const wrapperRef = useRef<HTMLDivElement>(null);

    // Options are expected to be { value, label } objects
    const selectedOption = options.find(opt => opt.value === value);

    const filteredOptions = useMemo(() => {
        if (!searchTerm) return options;
        return options.filter(opt =>
            opt.label.toLowerCase().includes(searchTerm.toLowerCase()) ||
            opt.value.toLowerCase().includes(searchTerm.toLowerCase())
        );
    }, [searchTerm, options]);

    const clearOption = useMemo<Option | null>(() => {
        if (!allowClear) return null;
        return { value: '', label: clearLabel };
    }, [allowClear, clearLabel]);

    const visibleOptions = useMemo(() => {
        const base = filteredOptions;
        if (!clearOption) return base;
        // Show clear option first (especially helpful after selection)
        return [clearOption, ...base];
    }, [clearOption, filteredOptions]);

    useEffect(() => {
        function handleClickOutside(event: MouseEvent) {
            if (wrapperRef.current && !wrapperRef.current.contains(event.target as Node)) {
                setIsOpen(false);
            }
        }
        document.addEventListener("mousedown", handleClickOutside);
        return () => document.removeEventListener("mousedown", handleClickOutside);
    }, [wrapperRef]);

    const isCompact = size === 'sm';

    return (
        <div ref={wrapperRef} className={`relative w-full ${className}`}>
            <div
                className={`w-full ${
                    isCompact
                        ? 'h-9 px-3 py-1.5 text-sm rounded-control'
                        : 'px-3 py-2 text-sm rounded-control'
                } bg-white border ${
                    isOpen ? 'border-emerald-600 ring-2 ring-emerald-500/20' : 'border-gray-300 hover:border-gray-400'
                } text-gray-900 transition-colors cursor-pointer flex justify-between items-center`}
                onClick={() => {
                    setIsOpen(!isOpen);
                    setSearchTerm(''); // Reset search on open
                }}
            >
                <span className={`flex min-w-0 items-center gap-2 ${selectedOption ? "text-gray-900" : "text-gray-500"}`}>
                    {selectedOption?.color ? (
                        <span
                            className="h-2 w-2 shrink-0 rounded-full border border-gray-200"
                            style={{ backgroundColor: selectedOption.color }}
                        />
                    ) : null}
                    <span className="truncate">{selectedOption ? selectedOption.label : placeholder}</span>
                </span>
                <ChevronDown size={isCompact ? 14 : 16} className={`text-gray-500 shrink-0 ml-1 transition-transform ${isOpen ? 'rotate-180' : ''}`} />
            </div>

            <AnimatePresence>
                {isOpen && (
                    <motion.div
                        initial={{ opacity: 0, y: -5 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -5 }}
                        transition={{ duration: 0.15 }}
                        className="absolute z-50 w-full mt-1.5 ui-float overflow-hidden flex flex-col max-h-[250px]"
                    >
                        <div className="flex items-center px-3 py-2.5 border-b border-line bg-white sticky top-0 z-10 shrink-0">
                            <Search size={16} className="text-gray-500 mr-2" />
                            <input
                                type="text"
                                className="w-full bg-transparent border-none focus:outline-none text-sm text-gray-900"
                                placeholder={`Search...`}
                                value={searchTerm}
                                onChange={(e: ChangeEvent<HTMLInputElement>) => setSearchTerm(e.target.value)}
                                onClick={(e) => e.stopPropagation()}
                                autoFocus
                            />
                        </div>
                        <div className="overflow-y-auto p-1 flex-1" style={{ scrollbarWidth: 'thin' }}>
                            {visibleOptions.length > 0 ? (
                                visibleOptions.map((opt) => (
                                    <div
                                        key={`${opt.value || '__clear__'}:${opt.label}`}
                                        className={`px-2.5 py-2 text-sm rounded-control cursor-pointer flex justify-between items-center transition-colors ${value === opt.value ? 'bg-brand-soft text-emerald-900 font-medium' : 'text-gray-700 hover:bg-accent-faint'}`}
                                        onClick={() => {
                                            onChange({ target: { name, value: opt.value } });
                                            setIsOpen(false);
                                        }}
                                    >
                                        <span className="flex min-w-0 items-center gap-2 truncate pr-4">
                                            {opt.color ? (
                                                <span
                                                    className="h-2.5 w-2.5 shrink-0 rounded-full border border-gray-200"
                                                    style={{ backgroundColor: opt.color }}
                                                />
                                            ) : null}
                                            <span className="truncate">{opt.label}</span>
                                        </span>
                                        {value === opt.value && <Check size={16} className="text-emerald-700 flex-shrink-0" />}
                                    </div>
                                ))
                            ) : (
                                <div className="px-3 py-4 text-sm text-gray-500 text-center font-medium">No options found for "{searchTerm}"</div>
                            )}
                        </div>
                    </motion.div>
                )}
            </AnimatePresence>
        </div>
    );
};

export default SearchableSelect;
