import React from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X, Trash2, AlertTriangle, UserMinus } from 'lucide-react';

interface DeleteUserModalProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: () => void;
  userName: string;
}

const DeleteUserModal: React.FC<DeleteUserModalProps> = ({ 
  isOpen, 
  onClose, 
  onConfirm, 
  userName 
}) => {
  return (
    <AnimatePresence>
      {isOpen && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-emerald-950/45 lg:backdrop-blur-[3px]">
          <motion.div
            initial={{ opacity: 0, scale: 0.95, y: 20 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 20 }}
            className="border border-white/80 bg-white/97 shadow-float rounded-surface w-full max-w-md overflow-hidden relative"
          >
            {/* Background pattern */}
            <div className="absolute top-0 right-0 w-32 h-32 bg-red-50 rounded-full -mr-16 -mt-16 blur-3xl opacity-50" />
            
            <div className="p-8">
              <div className="flex items-center justify-between mb-6">
                <div className="w-12 h-12 rounded-surface bg-red-50 flex items-center justify-center text-red-700">
                  <UserMinus className="w-6 h-6" />
                </div>
                <button 
                  onClick={onClose}
                  className="ui-icon-btn"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="space-y-3">
                <h2 className="text-2xl font-semibold text-ink tracking-tight">
                  Delete User Account?
                </h2>
                <p className="text-sm text-ink-faint leading-relaxed">
                  Are you sure you want to permanently delete <span className="text-red-700 font-semibold">"{userName}"</span>? 
                  This will remove their access to the system and all associated performance data will be archived.
                </p>
              </div>

              <div className="mt-8 p-4 bg-amber-50 rounded-surface border border-amber-100 flex gap-3">
                <AlertTriangle className="w-5 h-5 text-amber-700 shrink-0 mt-0.5" />
                <p className="text-xs text-amber-700 font-semibold leading-normal">
                  Warning: This action is irreversible. The user will be immediately logged out and all active sessions will be terminated.
                </p>
              </div>

              <div className="mt-10 flex flex-col sm:flex-row gap-3">
                <button
                  onClick={onClose}
                  className="flex-1 py-3 text-sm font-semibold text-ink-faint hover:text-ink transition-colors"
                >
                  Cancel
                </button>
                <button
                  onClick={() => {
                    onConfirm();
                    onClose();
                  }}
                  className="ui-btn ui-btn-danger gap-2"
                >
                  <Trash2 className="w-4 h-4" />
                  Permanent Delete
                </button>
              </div>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};

export default DeleteUserModal;
