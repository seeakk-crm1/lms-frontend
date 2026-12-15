import React, { useMemo, useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { Save, Loader2, Search } from 'lucide-react';
import { useLeadDynamicsQuery } from './useLeadDynamicsQuery';
import { useFieldHighlightsQuery } from './useFieldHighlightsQuery';
import { useFieldHighlightsMutation } from './useFieldHighlightsMutation';
import { createEmptyLeadFormValues } from '../../../store/leadStore';

const FIELD_LABEL_MAP: Record<string, string> = {
  name: 'Lead Name',
  phone: 'Mobile',
  email: 'Email',
  companyName: 'Company Name',
  address: 'Address',
  assignedToId: 'Assigned To',
  sourceId: 'Lead Source',
  lifecycleId: 'Lead Life Cycle',
  stageId: 'Lead Stage',
  leadRemarks: 'Remarks',
  nextFollowUpAt: 'Next Follow-up Date',
  nextFollowUpType: 'Follow-up Type',
  followUpDescription: 'Follow-up Note',
  reasonId: 'LOB Reason',
  remarks: 'LOB Remarks',
  totalAmount: 'Total Amount',
};

const getBuiltInFields = () => {
  const emptyValues = createEmptyLeadFormValues();
  // Filter out internal/nested structures like dynamicValues
  const keys = Object.keys(emptyValues).filter(key => key !== 'dynamicValues');
  
  return keys.map(key => {
    // Map the UI state key 'leadRemarks' to the backend key 'remarks' for tracking
    // and map UI state key 'remarks' to the backend key 'lobRemarks'
    let mappedId = key;
    if (key === 'leadRemarks') mappedId = 'remarks';
    if (key === 'remarks') mappedId = 'lobRemarks';

    const label = FIELD_LABEL_MAP[key] || key
      .replace(/([A-Z])/g, ' $1')
      .replace(/^./, (str) => str.toUpperCase());
      
    return { id: mappedId, name: label };
  });
};

export const FieldHighlightConfigTab: React.FC = () => {
  const { data: dynamicFieldsData, isLoading: isLoadingFields } = useLeadDynamicsQuery();
  const { data: highlightConfigs, isLoading: isLoadingConfigs } = useFieldHighlightsQuery();
  const mutation = useFieldHighlightsMutation();

  const [search, setSearch] = useState('');
  const [localState, setLocalState] = useState<Record<string, boolean>>({});

  const dynamicFields = useMemo(() => dynamicFieldsData?.data || [], [dynamicFieldsData]);

  const allFields = useMemo(() => {
    return [
      ...getBuiltInFields(),
      ...dynamicFields.map(f => ({ id: f.id, name: f.name }))
    ];
  }, [dynamicFields]);

  useEffect(() => {
    if (highlightConfigs) {
      const state: Record<string, boolean> = {};
      highlightConfigs.forEach(c => {
        state[c.fieldKey] = c.isEnabled;
      });
      setLocalState(state);
    }
  }, [highlightConfigs]);

  const filteredFields = useMemo(() => {
    return allFields.filter(f => f.name.toLowerCase().includes(search.toLowerCase()));
  }, [allFields, search]);

  const handleToggle = (key: string) => {
    setLocalState(prev => ({
      ...prev,
      [key]: !prev[key]
    }));
  };

  const handleSave = () => {
    const payload = Object.entries(localState).map(([fieldKey, isEnabled]) => ({
      fieldKey,
      isEnabled
    }));
    mutation.mutate(payload);
  };

  if (isLoadingFields || isLoadingConfigs) {
    return (
      <div className="flex items-center justify-center p-12">
        <Loader2 className="w-8 h-8 text-emerald-800 animate-spin" />
      </div>
    );
  }

  return (
    <div className="ui-surface overflow-hidden flex flex-col mt-6">
      <div className="p-4 border-b border-line flex flex-col sm:flex-row items-center gap-4 justify-between">
        <div className="relative w-full sm:w-64">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-ink-faint" />
          <input
            type="text"
            placeholder="Search fields..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="ui-input pl-9"
          />
        </div>
        <motion.button
          onClick={handleSave}
          disabled={mutation.isPending}
          className="ui-btn ui-btn-primary w-full sm:w-auto"
        >
          {mutation.isPending ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
          Save Configuration
        </motion.button>
      </div>

      <div className="p-4 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {filteredFields.map(field => {
          const isEnabled = !!localState[field.id];
          return (
            <div
              key={field.id}
              onClick={() => handleToggle(field.id)}
              className={`p-4 rounded-surface border-2 cursor-pointer transition-colors ${
                isEnabled 
                  ? 'border-emerald-600 bg-accent-faint' 
                  : 'border-line bg-white hover:border-accent/40'
              }`}
            >
              <div className="flex items-center justify-between">
                <span className={`font-medium text-sm ${isEnabled ? 'text-emerald-800' : 'text-gray-700'}`}>
                  {field.name}
                </span>
                <div className={`w-5 h-5 rounded-full border-2 flex items-center justify-center transition-colors ${
                  isEnabled ? 'border-emerald-600 bg-brand' : 'border-gray-300'
                }`}>
                  {isEnabled && <div className="w-2 h-2 bg-white rounded-full" />}
                </div>
              </div>
            </div>
          );
        })}
        {filteredFields.length === 0 && (
          <div className="col-span-full py-12 text-center text-ink-faint text-sm">
            No fields found matching "{search}"
          </div>
        )}
      </div>
    </div>
  );
};

export default FieldHighlightConfigTab;
