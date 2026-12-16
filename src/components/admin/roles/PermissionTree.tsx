import React, { useState, useMemo, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  ChevronDown,
  ChevronRight,
  Check,
  Search,
  Minus,
  Maximize2,
  Minimize2,
  ShieldCheck,
  CheckSquare,
  Square,
} from 'lucide-react';
import useRoleStore from '../../../store/useRoleStore';
import { buildRbacTree, ModuleNode, SubmoduleNode, ActionItem } from './rbacTreeBuilder';

interface PermissionTreeProps {
  selectedPermissions: string[];
  onChange: (permissions: string[]) => void;
}

const PermissionTree: React.FC<PermissionTreeProps> = ({ selectedPermissions, onChange }) => {
  const { permissions } = useRoleStore();
  const [searchTerm, setSearchTerm] = useState('');
  const [expandedModules, setExpandedModules] = useState<Record<string, boolean>>({});
  const [expandedSubmodules, setExpandedSubmodules] = useState<Record<string, boolean>>({});

  // Build 3-level tree: Module -> Submodule -> Action
  const { modules, diagnostics } = useMemo(() => buildRbacTree(permissions), [permissions]);

  useEffect(() => {
    if (permissions && permissions.length > 0) {
      console.info('[RBAC Permission Tree Diagnostics]', {
        'Modules Loaded': diagnostics.modulesLoaded,
        'Submodules Loaded': diagnostics.submodulesLoaded,
        'Permissions Loaded': diagnostics.permissionsLoaded,
        'Missing Permissions': diagnostics.missingPermissions,
        'Duplicate Permissions': diagnostics.duplicatePermissions,
        'Permission Mapping Completed': diagnostics.permissionMappingCompleted,
      });
    }
  }, [diagnostics, permissions]);

  // Initialize expanded state for modules & submodules
  useEffect(() => {
    if (modules.length > 0 && Object.keys(expandedModules).length === 0) {
      const initModState: Record<string, boolean> = {};
      const initSubState: Record<string, boolean> = {};
      modules.forEach((mod) => {
        initModState[mod.id] = true; // Default expand all modules
        mod.submodules.forEach((sub) => {
          initSubState[sub.id] = true; // Default expand all submodules
        });
      });
      setExpandedModules(initModState);
      setExpandedSubmodules(initSubState);
    }
  }, [modules]);

  // Filter modules/submodules/actions based on search term
  const filteredModules = useMemo(() => {
    if (!searchTerm.trim()) return modules;
    const term = searchTerm.trim().toLowerCase();

    return modules
      .map((mod) => {
        const modMatches = mod.name.toLowerCase().includes(term);
        const matchingSubmodules = mod.submodules
          .map((sub) => {
            const subMatches = sub.name.toLowerCase().includes(term);
            const matchingActions = sub.actions.filter(
              (act) =>
                act.key.toLowerCase().includes(term) ||
                act.actionName.toLowerCase().includes(term) ||
                act.description.toLowerCase().includes(term),
            );

            if (modMatches || subMatches || matchingActions.length > 0) {
              return {
                ...sub,
                actions: subMatches || modMatches ? sub.actions : matchingActions,
              };
            }
            return null;
          })
          .filter((s): s is SubmoduleNode => s !== null);

        if (modMatches || matchingSubmodules.length > 0) {
          return {
            ...mod,
            submodules: modMatches ? mod.submodules : matchingSubmodules,
          };
        }
        return null;
      })
      .filter((m): m is ModuleNode => m !== null);
  }, [modules, searchTerm]);

  // Helper stats for module
  const getModuleStats = (mod: ModuleNode) => {
    let total = 0;
    let selected = 0;
    mod.submodules.forEach((sub) => {
      sub.actions.forEach((act) => {
        total++;
        if (selectedPermissions.includes(act.key)) selected++;
      });
    });
    return {
      total,
      selected,
      isAll: selected === total && total > 0,
      isSome: selected > 0 && selected < total,
    };
  };

  // Helper stats for submodule
  const getSubmoduleStats = (sub: SubmoduleNode) => {
    const total = sub.actions.length;
    const selected = sub.actions.filter((act) => selectedPermissions.includes(act.key)).length;
    return {
      total,
      selected,
      isAll: selected === total && total > 0,
      isSome: selected > 0 && selected < total,
    };
  };

  // Toggle single action permission key with view dependency check
  const handleToggleAction = (actionKey: string, submoduleActions: ActionItem[]) => {
    let newSelection = [...selectedPermissions];
    if (newSelection.includes(actionKey)) {
      newSelection = newSelection.filter((k) => k !== actionKey);
    } else {
      newSelection.push(actionKey);
      // Auto-select VIEW permission if user checks EDIT/CREATE/DELETE/EXPORT/etc.
      if (
        actionKey.endsWith('_EDIT') ||
        actionKey.endsWith('_CREATE') ||
        actionKey.endsWith('_DELETE') ||
        actionKey.endsWith('_EXPORT') ||
        actionKey.endsWith('_APPROVE') ||
        actionKey.endsWith('_ASSIGN')
      ) {
        const viewAction = submoduleActions.find(
          (a) =>
            a.key.endsWith('_VIEW') ||
            a.key.endsWith('_VIEW_ALL') ||
            a.key.toLowerCase().includes('view'),
        );
        if (viewAction && !newSelection.includes(viewAction.key)) {
          newSelection.push(viewAction.key);
        }
      }
    }
    onChange(newSelection);
  };

  // Toggle Submodule (Select All / Deselect All within submodule)
  const handleToggleSubmodule = (sub: SubmoduleNode, checkAll: boolean) => {
    const subKeys = sub.actions.map((a) => a.key);
    let newSelection = [...selectedPermissions];
    if (checkAll) {
      subKeys.forEach((key) => {
        if (!newSelection.includes(key)) newSelection.push(key);
      });
    } else {
      newSelection = newSelection.filter((key) => !subKeys.includes(key));
    }
    onChange(newSelection);
  };

  // Toggle Module (Select All / Deselect All within entire module)
  const handleToggleModule = (mod: ModuleNode, checkAll: boolean) => {
    const modKeys: string[] = [];
    mod.submodules.forEach((sub) => sub.actions.forEach((a) => modKeys.push(a.key)));
    let newSelection = [...selectedPermissions];

    if (checkAll) {
      modKeys.forEach((key) => {
        if (!newSelection.includes(key)) newSelection.push(key);
      });
    } else {
      newSelection = newSelection.filter((key) => !modKeys.includes(key));
    }
    onChange(newSelection);
  };

  const handleExpandAll = () => {
    const nextMod: Record<string, boolean> = {};
    const nextSub: Record<string, boolean> = {};
    modules.forEach((m) => {
      nextMod[m.id] = true;
      m.submodules.forEach((s) => (nextSub[s.id] = true));
    });
    setExpandedModules(nextMod);
    setExpandedSubmodules(nextSub);
  };

  const handleCollapseAll = () => {
    setExpandedModules({});
    setExpandedSubmodules({});
  };

  return (
    <div className="flex flex-col h-full space-y-4">
      {/* Top Search & Controls Bar - Clean Professional Light Theme */}
      <div className="flex flex-wrap items-center justify-between gap-3 bg-gray-50/80 p-3 rounded-surface border border-gray-200/80">
        <div className="relative flex-1 min-w-[220px]">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-ink-faint" />
          <input
            type="text"
            placeholder="Search permissions by name or keyword..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="ui-input pl-10"
          />
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <button
            type="button"
            onClick={handleExpandAll}
            className="ui-btn ui-btn-secondary h-8 min-h-8 px-3 gap-1.5"
            title="Expand all sections"
          >
            <Maximize2 className="w-3.5 h-3.5 text-ink-faint" />
            Expand All
          </button>
          <button
            type="button"
            onClick={handleCollapseAll}
            className="ui-btn ui-btn-secondary h-8 min-h-8 px-3 gap-1.5"
            title="Collapse all sections"
          >
            <Minimize2 className="w-3.5 h-3.5 text-ink-faint" />
            Collapse All
          </button>
          <button
            type="button"
            onClick={() => onChange(permissions.map((p) => p.key))}
            className="ui-btn ui-btn-primary h-8 min-h-8 px-3 gap-1.5"
          >
            <CheckSquare className="w-3.5 h-3.5" />
            Select All
          </button>
          <button
            type="button"
            onClick={() => onChange([])}
            className="ui-btn border-red-200 bg-red-50 text-red-700 hover:bg-red-100 h-8 min-h-8 px-3 gap-1.5"
          >
            <Square className="w-3.5 h-3.5" />
            Clear All
          </button>
        </div>
      </div>

      {/* Expandable Permission Group Sections */}
      <div className="flex-1 overflow-y-auto pr-1 space-y-4 max-h-[540px] scrollbar-thin">
        {filteredModules.length === 0 ? (
          <div className="p-10 text-center text-xs font-medium text-ink-faint bg-gray-50 rounded-surface border border-dashed border-gray-200">
            No permission modules matching "{searchTerm}".
          </div>
        ) : (
          filteredModules.map((mod) => {
            const modStats = getModuleStats(mod);
            const isModExpanded = expandedModules[mod.id] ?? true;

            return (
              <div
                key={mod.id}
                className="ui-surface ui-solid overflow-hidden"
              >
                {/* Level 1: Expandable Section Header */}
                <div
                  className={`px-4 py-3 flex items-center justify-between cursor-pointer transition-colors border-b select-none ${
                    modStats.selected > 0
                      ? 'bg-emerald-50/70 border-emerald-100'
                      : 'bg-gray-50/90 border-gray-100 hover:bg-gray-100/60'
                  }`}
                  onClick={() =>
                    setExpandedModules((prev) => ({ ...prev, [mod.id]: !isModExpanded }))
                  }
                >
                  <div className="flex items-center gap-3">
                    <div
                      onClick={(e) => {
                        e.stopPropagation();
                        handleToggleModule(mod, !modStats.isAll);
                      }}
                      className={`w-4 h-4 rounded-control border flex items-center justify-center transition-all ${
                        modStats.isAll
                          ? 'bg-emerald-700 border-emerald-700 text-white'
                          : modStats.isSome
                            ? 'bg-emerald-100 border-emerald-500 text-emerald-700'
                            : 'bg-white border-gray-300 hover:border-emerald-500'
                      }`}
                    >
                      {modStats.isAll && <Check className="w-3 h-3" strokeWidth={3} />}
                      {modStats.isSome && !modStats.isAll && <Minus className="w-3 h-3" strokeWidth={3} />}
                    </div>
                    <span className="text-xs font-semibold text-gray-800">
                      {mod.name}
                    </span>
                    <span
                      className={`text-xs font-semibold px-2 py-0.5 rounded-full ${
                        modStats.selected > 0
                          ? 'bg-emerald-100 text-emerald-700'
                          : 'bg-gray-200/70 text-gray-600'
                      }`}
                    >
                      {modStats.selected} / {modStats.total}
                    </span>
                  </div>

                  <div className="flex items-center gap-2">
                    {isModExpanded ? (
                      <ChevronDown className="w-4 h-4 text-ink-faint" />
                    ) : (
                      <ChevronRight className="w-4 h-4 text-ink-faint" />
                    )}
                  </div>
                </div>

                {/* Level 2 & 3: Submodules & Action Cards Grid */}
                <AnimatePresence initial={false}>
                  {isModExpanded && (
                    <motion.div
                      initial={{ height: 0, opacity: 0 }}
                      animate={{ height: 'auto', opacity: 1 }}
                      exit={{ height: 0, opacity: 0 }}
                      transition={{ duration: 0.2 }}
                      className="p-3.5 space-y-3 bg-gray-50/40"
                    >
                      {mod.submodules.map((sub) => {
                        const subStats = getSubmoduleStats(sub);
                        const isSubExpanded = expandedSubmodules[sub.id] ?? true;

                        return (
                          <div
                            key={sub.id}
                            className="ui-surface ui-solid overflow-hidden"
                          >
                            {/* Submodule Bar Header */}
                            <div
                              className={`px-3.5 py-2.5 flex items-center justify-between cursor-pointer transition-colors border-b select-none ${
                                subStats.selected > 0
                                  ? 'bg-emerald-50/40 border-emerald-100/60'
                                  : 'bg-gray-50/60 border-gray-100 hover:bg-gray-100/40'
                              }`}
                              onClick={() =>
                                setExpandedSubmodules((prev) => ({
                                  ...prev,
                                  [sub.id]: !isSubExpanded,
                                }))
                              }
                            >
                              <div className="flex items-center gap-2.5">
                                <div
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    handleToggleSubmodule(sub, !subStats.isAll);
                                  }}
                                  className={`w-3.5 h-3.5 rounded border flex items-center justify-center transition-all ${
                                    subStats.isAll
                                      ? 'bg-emerald-700 border-emerald-700 text-white'
                                      : subStats.isSome
                                        ? 'bg-emerald-100 border-emerald-500 text-emerald-700'
                                        : 'bg-white border-gray-300 hover:border-emerald-500'
                                  }`}
                                >
                                  {subStats.isAll && <Check className="w-2.5 h-2.5" strokeWidth={3} />}
                                  {subStats.isSome && !subStats.isAll && (
                                    <Minus className="w-2.5 h-2.5" strokeWidth={3} />
                                  )}
                                </div>
                                <span className="text-xs font-semibold text-gray-800">
                                  {sub.name}
                                </span>
                                <span className="text-xs font-medium text-ink-faint">
                                  ({subStats.selected} / {subStats.total})
                                </span>
                              </div>

                              {isSubExpanded ? (
                                <ChevronDown className="w-3.5 h-3.5 text-ink-faint" />
                              ) : (
                                <ChevronRight className="w-3.5 h-3.5 text-ink-faint" />
                              )}
                            </div>

                            {/* Action Cards Checkbox Grid */}
                            <AnimatePresence initial={false}>
                              {isSubExpanded && (
                                <motion.div
                                  initial={{ height: 0, opacity: 0 }}
                                  animate={{ height: 'auto', opacity: 1 }}
                                  exit={{ height: 0, opacity: 0 }}
                                  className="p-3 border-t border-gray-100 bg-white"
                                >
                                  <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2.5">
                                    {sub.actions.map((act) => {
                                      const isChecked = selectedPermissions.includes(act.key);

                                      return (
                                        <div
                                          key={act.key}
                                          onClick={() => handleToggleAction(act.key, sub.actions)}
                                          className={`p-2.5 rounded-control border flex items-start gap-2.5 cursor-pointer transition-all ${
                                            isChecked
                                              ? 'bg-emerald-50/80 border-emerald-200 text-emerald-950 ring-1 ring-emerald-500/30'
                                              : 'bg-white border-gray-200/80 hover:border-emerald-300 hover:bg-gray-50/60'
                                          }`}
                                        >
                                          <div
                                            className={`mt-0.5 w-4 h-4 rounded-control border flex items-center justify-center transition-all shrink-0 ${
                                              isChecked
                                                ? 'bg-emerald-700 border-emerald-700 text-white'
                                                : 'bg-white border-gray-300'
                                            }`}
                                          >
                                            {isChecked && <Check className="w-3 h-3" strokeWidth={3} />}
                                          </div>
                                          <div className="min-w-0 flex-1">
                                            <div
                                              className={`text-xs font-semibold leading-tight ${
                                                isChecked ? 'text-emerald-800' : 'text-gray-800'
                                              }`}
                                            >
                                              {act.actionName}
                                            </div>
                                            <div
                                              className="text-xs text-ink-faint font-medium truncate mt-0.5"
                                              title={act.description}
                                            >
                                              {act.description}
                                            </div>
                                          </div>
                                        </div>
                                      );
                                    })}
                                  </div>
                                </motion.div>
                              )}
                            </AnimatePresence>
                          </div>
                        );
                      })}
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
};

export default PermissionTree;
