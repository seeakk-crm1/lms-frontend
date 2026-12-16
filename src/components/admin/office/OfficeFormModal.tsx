import React, { useEffect, useMemo } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Controller, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Building2, Loader2, Save, X } from 'lucide-react';
import { Country, State, City } from 'country-state-city';
import type {
  Office,
  OfficeFormValues,
} from '../../../types/admin/office/office.types';

const schema = z.object({
  name: z.string().trim().min(1, 'Office name is required').max(100, 'Office name too long'),
  address: z.string().optional(),
  country: z.string().trim().optional(),
  state: z.string().trim().optional(),
  district: z.string().trim().optional(),
  city: z.string().trim().optional(),
  isActive: z.boolean(),
});

interface Props {
  isOpen: boolean;
  office: Office | null;
  isSubmitting: boolean;
  onClose: () => void;
  onSubmit: (payload: OfficeFormValues) => Promise<void> | void;
}

const OfficeFormModal: React.FC<Props> = ({
  isOpen,
  office,
  isSubmitting,
  onClose,
  onSubmit,
}) => {
  const {
    control,
    register,
    setValue,
    watch,
    reset,
    handleSubmit,
    formState: { errors, isValid },
  } = useForm<OfficeFormValues>({
    resolver: zodResolver(schema),
    mode: 'onChange',
    defaultValues: {
      name: '',
      address: '',
      country: '',
      state: '',
      district: '',
      city: '',
      isActive: true,
    },
  });

  useEffect(() => {
    if (!isOpen) return;
    reset({
      name: office?.name || '',
      address: office?.address || '',
      country: office?.country || '',
      state: office?.state || '',
      district: office?.district || '',
      city: office?.city || '',
      isActive: office?.isActive ?? true,
    });
  }, [isOpen, office, reset]);

  const selectedCountryCode = watch('country');
  const selectedStateCode = watch('state');
  const selectedCity = watch('city');

  const countries = useMemo(() => Country.getAllCountries(), []);
  const states = useMemo(
    () => (selectedCountryCode ? State.getStatesOfCountry(selectedCountryCode) : []),
    [selectedCountryCode],
  );
  const cities = useMemo(
    () =>
      selectedCountryCode && selectedStateCode
        ? City.getCitiesOfState(selectedCountryCode, selectedStateCode)
        : [],
    [selectedCountryCode, selectedStateCode],
  );

  // When editing, the saved city may not appear in the dropdown until state is loaded.
  // Add it as a fallback option so the value is always visible on the select.
  const cityOptions = useMemo(() => {
    const list = cities.map((c) => c.name);
    if (selectedCity && selectedCity.trim() !== '' && !list.includes(selectedCity)) {
      return [selectedCity, ...list];
    }
    return list;
  }, [cities, selectedCity]);

  const handleCountryChange = (value: string) => {
    setValue('country', value, { shouldValidate: true, shouldDirty: true });
    setValue('state', '', { shouldValidate: true, shouldDirty: true });
    setValue('city', '', { shouldValidate: true, shouldDirty: true });
  };

  const handleStateChange = (value: string) => {
    setValue('state', value, { shouldValidate: true, shouldDirty: true });
    setValue('city', '', { shouldValidate: true, shouldDirty: true });
  };

  return (
    <AnimatePresence>
      {isOpen ? (
        <div className="fixed inset-0 z-[120] flex items-end sm:items-center justify-center p-0 sm:p-4">
          <motion.button
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="absolute inset-0 bg-emerald-950/50"
            aria-label="Close modal overlay"
          />

          <motion.div
            initial={{ opacity: 0, scale: 0.95, y: 10 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 10 }}
            className="border border-white/80 bg-white/97 shadow-float rounded-t-3xl sm:rounded-surface relative w-full max-w-4xl overflow-hidden h-[95vh] sm:max-h-[92vh] sm:h-auto flex flex-col"
          >
            <div className="px-4 sm:px-6 py-3 sm:py-4 border-b border-line flex items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="ui-icon-tile-soft w-11 h-11">
                  <Building2 className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="text-lg sm:text-xl font-semibold text-ink">
                    {office ? 'Edit Office Location' : 'Add Office Location'}
                  </h2>
                  <p className="text-xs text-ink-faint mt-1">
                    Configure office hierarchy and status.
                  </p>
                </div>
              </div>

              <button
                onClick={onClose}
                className="ui-btn ui-btn-secondary shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form
              onSubmit={handleSubmit(async (values) => {
                await onSubmit({
                  name: values.name.trim(),
                  address: values.address?.trim(),
                  country: values.country,
                  state: values.state,
                  district: values.district,
                  city: values.city,
                  isActive: values.isActive,
                });
              })}
              className="p-4 sm:p-6 space-y-5 overflow-y-auto custom-scrollbar"
            >
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                <div>
                  <label className="ui-label">Office Name</label>
                  <input
                    {...register('name')}
                    placeholder="Main Branch"
                    className={`ui-input mt-1 ${
                      errors.name ? 'border-red-200' : 'border-line'
                    }`}
                  />
                  {errors.name ? <p className="text-xs text-red-700 font-semibold mt-1">{errors.name.message}</p> : null}
                </div>

                <div>
                  <label className="ui-label">Address</label>
                  <input
                    {...register('address')}
                    placeholder="Street / Landmark"
                    className="ui-input mt-1"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
                {/* Country */}
                <div>
                  <label className="ui-label">Country</label>
                  <Controller
                    control={control}
                    name="country"
                    render={({ field }) => (
                      <motion.select
                        value={field.value || ''}
                        onChange={(e) => handleCountryChange(e.target.value)}
                        initial={{ opacity: 0.9 }}
                        animate={{ opacity: 1 }}
                        className={`ui-input mt-1 ${
                          errors.country ? 'border-red-200' : 'border-line'
                        }`}
                      >
                        <option value="">Select country</option>
                        {countries.map((item) => (
                          <option key={item.isoCode} value={item.isoCode}>
                            {item.name}
                          </option>
                        ))}
                      </motion.select>
                    )}
                  />
                  {errors.country ? <p className="text-xs text-red-700 font-semibold mt-1">{errors.country.message}</p> : null}
                </div>

                {/* State */}
                <div>
                  <label className="ui-label">State</label>
                  <Controller
                    control={control}
                    name="state"
                    render={({ field }) => (
                      <motion.select
                        value={field.value || ''}
                        onChange={(e) => handleStateChange(e.target.value)}
                        initial={{ opacity: 0.9 }}
                        animate={{ opacity: 1 }}
                        disabled={!selectedCountryCode}
                        className={`ui-input mt-1 disabled:opacity-60 ${
                          errors.state ? 'border-red-200' : 'border-line'
                        }`}
                      >
                        <option value="">Select state</option>
                        {states.map((item) => (
                          <option key={item.isoCode} value={item.isoCode}>
                            {item.name}
                          </option>
                        ))}
                      </motion.select>
                    )}
                  />
                  {errors.state ? <p className="text-xs text-red-700 font-semibold mt-1">{errors.state.message}</p> : null}
                </div>

                {/* City */}
                <div>
                  <label className="ui-label">City</label>
                  <Controller
                    control={control}
                    name="city"
                    render={({ field }) => (
                      <motion.select
                        value={field.value || ''}
                        onChange={(e) => field.onChange(e.target.value)}
                        initial={{ opacity: 0.9 }}
                        animate={{ opacity: 1 }}
                        disabled={!selectedStateCode}
                        className={`ui-input mt-1 disabled:opacity-60 ${
                          errors.city ? 'border-red-200' : 'border-line'
                        }`}
                      >
                        <option value="">Select city</option>
                        {cityOptions.map((name) => (
                          <option key={name} value={name}>
                            {name}
                          </option>
                        ))}
                      </motion.select>
                    )}
                  />
                  {errors.city ? <p className="text-xs text-red-700 font-semibold mt-1">{errors.city.message}</p> : null}
                </div>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                <div>
                  <label className="ui-label">Status</label>
                  <div className="mt-1 p-1 rounded-control border border-line bg-gray-50 flex gap-1">
                    <Controller
                      control={control}
                      name="isActive"
                      render={({ field }) => (
                        <>
                          <button
                            type="button"
                            onClick={() => field.onChange(true)}
                            className={`flex-1 py-2 rounded-control text-xs font-semibold transition-all ${
                              field.value ? 'bg-white text-emerald-700' : 'text-ink-faint'
                            }`}
                          >
                            Active
                          </button>
                          <button
                            type="button"
                            onClick={() => field.onChange(false)}
                            className={`flex-1 py-2 rounded-control text-xs font-semibold transition-all ${
                              !field.value ? 'bg-white text-amber-700' : 'text-ink-faint'
                            }`}
                          >
                            Inactive
                          </button>
                        </>
                      )}
                    />
                  </div>
                </div>
              </div>

              <div className="pt-1 flex flex-col sm:flex-row gap-3 sticky bottom-0 bg-white pb-1">
                <button
                  type="button"
                  onClick={onClose}
                  className="ui-btn ui-btn-secondary w-full sm:flex-1"
                >
                  Cancel
                </button>
                <motion.button
                  whileHover={{ y: -1, boxShadow: '0 10px 20px -12px rgba(16, 185, 129, 0.55)' }}
                  whileTap={{ scale: 0.99 }}
                  type="submit"
                  disabled={isSubmitting || !isValid}
                  className="ui-btn ui-btn-primary w-full sm:flex-1 gap-2"
                >
                  {isSubmitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                  {office ? 'Update Office' : 'Create Office'}
                </motion.button>
              </div>
            </form>
          </motion.div>
        </div>
      ) : null}
    </AnimatePresence>
  );
};

export default React.memo(OfficeFormModal);
