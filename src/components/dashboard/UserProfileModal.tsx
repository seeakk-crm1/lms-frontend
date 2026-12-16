import React, { useState, useEffect, useRef } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { useForm, Controller } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import { X, User as UserIcon, Mail, Phone, Lock, Eye, EyeOff, KeyRound, Check, Shield, Camera, Trash2, Loader2 } from 'lucide-react';
import { toast } from 'react-hot-toast';
import useAuthStore from '../../store/useAuthStore';
import api from '../../services/api';
import { getPrimaryRoleName } from '../../utils/permissions';
import PhoneInput from '../common/PhoneInput';
import { validatePhoneStr } from '../../utils/phoneUtils';
import { getImageUrl } from '../../utils/getImageUrl';
import { uploadUserProfileImage, removeUserProfileImage } from '../../services/users.api';

const schema = z
  .object({
    name: z.string().trim().min(2, 'Name must be at least 2 characters'),
    username: z.string().trim().min(3, 'Username must be at least 3 characters').optional().or(z.literal('')),
    phone: z.string().trim().superRefine((val, ctx) => {
      if (!val) return;
      const res = validatePhoneStr(val);
      if (!res.isValid) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: res.message || 'Invalid phone number.',
        });
      }
    }).optional().or(z.literal('')),
    password: z.string().optional().or(z.literal('')),
    confirmPassword: z.string().optional().or(z.literal('')),
  })
  .refine(
    (data) => {
      if (data.password && data.password.length > 0) {
        return data.password.length >= 8 && data.password === data.confirmPassword;
      }
      return true;
    },
    {
      message: 'Passwords must match and be at least 8 characters long',
      path: ['confirmPassword'],
    }
  );

type FormValues = z.infer<typeof schema>;

interface UserProfileModalProps {
  open: boolean;
  onClose: () => void;
  initialTab?: 'profile' | 'security';
}

const UserProfileModal: React.FC<UserProfileModalProps> = ({ open, onClose, initialTab = 'profile' }) => {
  const { user, updateUser } = useAuthStore();
  const [activeTab, setActiveTab] = useState<'profile' | 'security'>('profile');
  const [isUploadingImage, setIsUploadingImage] = useState(false);
  const [imgError, setImgError] = useState(false);
  const imageInputRef = useRef<HTMLInputElement>(null);

  const avatarUrl = getImageUrl(user?.profileImageUrl);

  useEffect(() => {
    setImgError(false);
  }, [user?.profileImageUrl]);

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !user?.id) return;
    setIsUploadingImage(true);
    try {
      const res = await uploadUserProfileImage(user.id, file);
      if (res?.profileImageUrl) {
        updateUser({ profileImageUrl: res.profileImageUrl });
        toast.success('Profile photo updated successfully!');
      }
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Failed to upload profile photo.');
    } finally {
      setIsUploadingImage(false);
      if (imageInputRef.current) imageInputRef.current.value = '';
    }
  };

  const handleRemoveImage = async () => {
    if (!user?.id || !user.profileImageUrl) return;
    setIsUploadingImage(true);
    try {
      await removeUserProfileImage(user.id);
      updateUser({ profileImageUrl: null });
      toast.success('Profile photo removed.');
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Failed to remove profile photo.');
    } finally {
      setIsUploadingImage(false);
    }
  };
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [passwordStrength, setPasswordStrength] = useState<{ score: number; label: string; color: string }>({
    score: 0,
    label: 'Too Weak',
    color: 'bg-red-500',
  });

  const {
    register,
    handleSubmit,
    reset,
    watch,
    control,
    formState: { errors },
  } = useForm<FormValues>({
    resolver: zodResolver(schema) as any,
    defaultValues: {
      name: '',
      username: '',
      phone: '',
      password: '',
      confirmPassword: '',
    },
  });

  const passwordVal = watch('password') || '';

  // Password strength checker
  useEffect(() => {
    if (!passwordVal) {
      setPasswordStrength({ score: 0, label: 'Too Weak', color: 'bg-red-500' });
      return;
    }

    let score = 0;
    if (passwordVal.length >= 8) score += 1;
    if (/[0-9]/.test(passwordVal)) score += 1;
    if (/[A-Z]/.test(passwordVal) && /[a-z]/.test(passwordVal)) score += 1;
    if (/[^A-Za-z0-9]/.test(passwordVal)) score += 1;

    let label = 'Weak';
    let color = 'bg-red-500';

    if (score === 3) {
      label = 'Medium';
      color = 'bg-amber-500';
    } else if (score === 4) {
      label = 'Strong';
      color = 'bg-emerald-500';
    }

    setPasswordStrength({ score, label, color });
  }, [passwordVal]);

  // Load initial values when modal opens
  useEffect(() => {
    if (open && user) {
      reset({
        name: user.name || '',
        username: user.username || '',
        phone: user.phone || '',
        password: '',
        confirmPassword: '',
      });
      setActiveTab(initialTab);
      setShowPassword(false);
      setShowConfirmPassword(false);
    }
  }, [open, user, reset, initialTab]);

  const submitHandler = handleSubmit(async (values) => {
    setIsSubmitting(true);
    try {
      const payload: any = {
        name: values.name.trim(),
        username: values.username?.trim() || undefined,
        phone: values.phone?.trim() || undefined,
      };

      if (values.password && values.password.length >= 8) {
        payload.password = values.password;
      }

      const response = await api.put('/auth/me', payload);
      
      // Update local state in zustand store
      if (response.data?.user) {
        updateUser(response.data.user);
      }

      toast.success(response.data?.message || 'Profile updated successfully!');
      handleClose();
    } catch (error: any) {
      toast.error(error?.response?.data?.message || 'Failed to update profile.');
    } finally {
      setIsSubmitting(false);
    }
  });

  const handleClose = () => {
    reset();
    onClose();
  };

  const initials = user?.name
    ? user.name.split(' ').map((n) => n[0]).join('').slice(0, 2).toUpperCase()
    : user?.email?.slice(0, 2).toUpperCase() || 'US';
  const roleLabel = getPrimaryRoleName(user);
  const activeTabMeta =
    activeTab === 'profile'
      ? {
          title: 'Profile details',
          description: 'Manage your workspace identity and contact information.',
        }
      : {
          title: 'Security settings',
          description: 'Keep your account protected with a stronger password.',
        };

  return (
    <AnimatePresence>
      {open ? (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18, ease: 'easeOut' }}
          className="fixed inset-0 z-[90] flex items-center justify-center p-4 bg-emerald-950/45 lg:backdrop-blur-[3px]"
          onClick={handleClose}
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 20 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 20 }}
            transition={{ type: 'spring', stiffness: 320, damping: 30, mass: 0.9 }}
            className="ui-surface ui-solid relative flex h-[min(88vh,760px)] w-full max-w-3xl flex-col overflow-hidden"
            onClick={(event) => event.stopPropagation()}
          >
            <button
              type="button"
              onClick={handleClose}
              className="ui-icon-btn absolute right-4 top-4 z-20 sm:right-5 sm:top-5"
              aria-label="Close modal"
            >
              <X className="h-4 w-4" />
            </button>

            <form onSubmit={submitHandler} className="flex min-h-0 flex-1 flex-col">
              <div className="shrink-0 border-b border-line px-5 py-5 sm:px-7 sm:py-6">
                <div className="flex flex-col gap-5 lg:flex-row lg:items-start lg:justify-between">
                  <div className="flex items-center gap-4 pr-8">
                    <div className="relative shrink-0 group">
                      <input
                        ref={imageInputRef}
                        type="file"
                        accept="image/jpeg,image/png,image/webp"
                        className="hidden"
                        onChange={handleImageUpload}
                      />
                      <div className="flex h-16 w-16 items-center justify-center ui-avatar text-xl font-semibold  shadow-card overflow-hidden relative border-2 border-white">
                        {avatarUrl && !imgError ? (
                          <img
                            src={avatarUrl}
                            alt={user?.name || 'User Profile'}
                            className="w-full h-full object-cover"
                            onError={() => setImgError(true)}
                          />
                        ) : (
                          initials
                        )}
                        {isUploadingImage && (
                          <div className="absolute inset-0 flex items-center justify-center text-white bg-emerald-950/45 lg:backdrop-blur-[3px]">
                            <Loader2 className="h-5 w-5 animate-spin" />
                          </div>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={() => imageInputRef.current?.click()}
                        disabled={isUploadingImage}
                        className="ui-btn ui-btn-primary w-9 px-0 absolute -bottom-1 -right-1"
                        title="Upload new profile photo"
                      >
                        <Camera size={13} />
                      </button>
                    </div>
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-emerald-700">
                        Account settings
                      </p>
                      <h2 className="mt-1 truncate text-2xl font-semibold tracking-tight text-ink">
                        {user?.name || 'User Profile'}
                      </h2>
                      <p className="mt-1 truncate text-sm font-medium text-ink-faint">{user?.email}</p>
                      <div className="mt-3 inline-flex items-center gap-2 rounded-full border border-emerald-100 bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700">
                        <Shield size={12} />
                        {roleLabel}
                      </div>
                    </div>
                  </div>

                  <div className="space-y-3 lg:min-w-[260px] lg:max-w-[320px]">
                    <div>
                      <h3 className="text-xl font-semibold tracking-tight text-ink">{activeTabMeta.title}</h3>
                      <p className="mt-2 text-sm font-medium leading-6 text-ink-faint">
                        {activeTabMeta.description}
                      </p>
                    </div>

                    <div className="inline-flex rounded-surface border border-line bg-gray-50 p-1.5">
                      <button
                        type="button"
                        onClick={() => setActiveTab('profile')}
                        className={`relative inline-flex items-center gap-2 rounded-control px-4 py-2.5 text-sm font-semibold transition-all ${
                          activeTab === 'profile'
                            ? 'bg-white text-ink'
                            : 'text-ink-faint hover:text-ink'
                        }`}
                      >
                        <UserIcon className="h-4 w-4" />
                        Profile
                        {activeTab === 'profile' ? (
                          <motion.div
                            layoutId="activeAccountTab"
                            className="ui-surface absolute inset-0 -z-10"
                          />
                        ) : null}
                      </button>
                      <button
                        type="button"
                        onClick={() => setActiveTab('security')}
                        className={`relative inline-flex items-center gap-2 rounded-control px-4 py-2.5 text-sm font-semibold transition-all ${
                          activeTab === 'security'
                            ? 'bg-white text-ink'
                            : 'text-ink-faint hover:text-ink'
                        }`}
                      >
                        <Shield className="h-4 w-4" />
                        Security
                        {activeTab === 'security' ? (
                          <motion.div
                            layoutId="activeAccountTab"
                            className="ui-surface absolute inset-0 -z-10"
                          />
                        ) : null}
                      </button>
                    </div>
                  </div>
                </div>
              </div>

              <div className="flex-1 overflow-y-auto px-5 py-5 custom-scrollbar sm:px-7 sm:py-6">
                <AnimatePresence mode="wait" initial={false}>
                  <motion.div
                    key={activeTab}
                    initial={{ opacity: 0, y: 12 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -8 }}
                    transition={{ duration: 0.18, ease: 'easeOut' }}
                    className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_260px]"
                  >
                    {activeTab === 'profile' ? (
                      <>
                        <div className="space-y-5">
                          <section className="ui-surface p-5">
                            <p className="text-xs font-semibold text-emerald-700">
                              Personal details
                            </p>
                            <div className="mt-5 grid gap-4 md:grid-cols-2">
                              <div className="space-y-2 md:col-span-2">
                                <label className="ui-label">
                                  Full name
                                </label>
                                <div className="group flex items-center gap-3 rounded-surface border border-line bg-gray-50/70 px-4 py-3 transition-all focus-within:border-emerald-300 focus-within:bg-white">
                                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-surface bg-white text-ink-faint ring-1 ring-gray-200">
                                    <UserIcon className="h-4 w-4" />
                                  </div>
                                  <input
                                    {...register('name')}
                                    type="text"
                                    placeholder="John Doe"
                                    className="w-full border-0 bg-transparent p-0 text-sm font-semibold text-ink outline-none placeholder:text-ink-faint"
                                  />
                                </div>
                                {errors.name ? (
                                  <p className="text-xs font-semibold text-rose-700">{errors.name.message}</p>
                                ) : null}
                              </div>

                              <div className="space-y-2">
                                <label className="ui-label">
                                  Username
                                </label>
                                <div className="group flex items-center gap-3 rounded-surface border border-line bg-gray-50/70 px-4 py-3 transition-all focus-within:border-emerald-300 focus-within:bg-white">
                                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-surface bg-white text-ink-faint ring-1 ring-gray-200">
                                    <span className="text-sm font-semibold">@</span>
                                  </div>
                                  <input
                                    {...register('username')}
                                    type="text"
                                    placeholder="johndoe"
                                    className="w-full border-0 bg-transparent p-0 text-sm font-semibold text-ink outline-none placeholder:text-ink-faint"
                                  />
                                </div>
                                {errors.username ? (
                                  <p className="text-xs font-semibold text-rose-700">{errors.username.message}</p>
                                ) : null}
                              </div>

                              <div className="space-y-2">
                                <label className="ui-label">
                                  Phone number
                                </label>
                                <Controller
                                  name="phone"
                                  control={control}
                                  render={({ field }) => (
                                    <PhoneInput
                                      value={field.value || ''}
                                      onChange={field.onChange}
                                      error={Boolean(errors.phone)}
                                    />
                                  )}
                                />
                                {errors.phone ? (
                                  <p className="text-xs font-semibold text-rose-700">{errors.phone.message}</p>
                                ) : null}
                              </div>
                            </div>
                          </section>

                          <section className="ui-surface p-5">
                            <p className="text-xs text-ink-faint">
                              Locked workspace identity
                            </p>
                            <div className="mt-4 space-y-2">
                              <label className="ui-label">
                                Email address
                              </label>
                              <div className="flex items-center gap-3 rounded-surface border border-line bg-gray-50 px-4 py-3">
                                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-surface bg-white text-ink-faint ring-1 ring-gray-200">
                                  <Mail className="h-4 w-4" />
                                </div>
                                <input
                                  type="email"
                                  value={user?.email || ''}
                                  disabled
                                  className="w-full cursor-not-allowed border-0 bg-transparent p-0 text-sm font-semibold text-ink-faint outline-none"
                                />
                                <div className="inline-flex items-center gap-1 rounded-full bg-gray-200 px-2.5 py-1 text-xs font-medium text-gray-600">
                                  <Lock className="h-3 w-3" />
                                  Locked
                                </div>
                              </div>
                            </div>
                            <p className="mt-3 text-sm font-medium leading-6 text-ink-faint">
                              Your email is managed by the workspace administrator to keep login identity consistent.
                            </p>
                          </section>
                        </div>

                        <div className="space-y-5">
                          <section className="rounded-surface border border-emerald-100 bg-emerald-50/70 p-5">
                            <p className="text-xs font-semibold text-emerald-700">
                              Account summary
                            </p>
                            <div className="mt-4 space-y-4">
                              <div>
                                <p className="text-xs font-semibold text-ink-soft">Display name</p>
                                <p className="mt-1 text-sm font-semibold text-emerald-950">{user?.name || 'Not set'}</p>
                              </div>
                              <div>
                                <p className="text-xs font-semibold text-ink-soft">Role</p>
                                <p className="mt-1 text-sm font-semibold text-emerald-950">{roleLabel}</p>
                              </div>
                              <div>
                                <p className="text-xs font-semibold text-ink-soft">Account email</p>
                                <p className="mt-1 break-all text-sm font-semibold text-emerald-950">{user?.email || 'Unavailable'}</p>
                              </div>
                            </div>
                          </section>

                          <section className="rounded-surface border border-line bg-gray-50/80 p-5">
                            <p className="text-xs text-ink-faint">
                              Best practice
                            </p>
                            <ul className="mt-4 space-y-3 text-sm font-medium leading-6 text-gray-600">
                              <li className="flex gap-2">
                                <Check className="mt-1 h-4 w-4 shrink-0 text-emerald-700" />
                                Keep your name aligned with your official workspace record.
                              </li>
                              <li className="flex gap-2">
                                <Check className="mt-1 h-4 w-4 shrink-0 text-emerald-700" />
                                Add a valid phone number for faster internal coordination.
                              </li>
                              <li className="flex gap-2">
                                <Check className="mt-1 h-4 w-4 shrink-0 text-emerald-700" />
                                Use a clear username that teammates can recognize quickly.
                              </li>
                            </ul>
                          </section>
                        </div>
                      </>
                    ) : (
                      <>
                        <div className="space-y-5">
                          <section className="ui-surface p-5">
                            <p className="text-xs font-semibold text-violet-600">
                              Password update
                            </p>
                            <div className="mt-5 space-y-4">
                              <div className="space-y-2">
                                <label className="ui-label">
                                  New password
                                </label>
                                <div className="group flex items-center gap-3 rounded-surface border border-line bg-gray-50/70 px-4 py-3 transition-all focus-within:border-violet-300 focus-within:bg-white">
                                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-surface bg-white text-ink-faint ring-1 ring-gray-200">
                                    <KeyRound className="h-4 w-4" />
                                  </div>
                                  <input
                                    {...register('password')}
                                    type={showPassword ? 'text' : 'password'}
                                    placeholder="••••••••"
                                    className="w-full border-0 bg-transparent p-0 text-sm font-semibold text-ink outline-none placeholder:text-ink-faint"
                                  />
                                  <button
                                    type="button"
                                    onClick={() => setShowPassword(!showPassword)}
                                    className="rounded-full p-2 text-ink-faint transition-colors hover:bg-gray-100 hover:text-gray-600"
                                  >
                                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                                  </button>
                                </div>
                                {errors.password ? (
                                  <p className="text-xs font-semibold text-rose-700">{errors.password.message}</p>
                                ) : null}
                              </div>

                              <div className="space-y-2">
                                <label className="ui-label">
                                  Confirm password
                                </label>
                                <div className="group flex items-center gap-3 rounded-surface border border-line bg-gray-50/70 px-4 py-3 transition-all focus-within:border-violet-300 focus-within:bg-white">
                                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-surface bg-white text-ink-faint ring-1 ring-gray-200">
                                    <Lock className="h-4 w-4" />
                                  </div>
                                  <input
                                    {...register('confirmPassword')}
                                    type={showConfirmPassword ? 'text' : 'password'}
                                    placeholder="••••••••"
                                    className="w-full border-0 bg-transparent p-0 text-sm font-semibold text-ink outline-none placeholder:text-ink-faint"
                                  />
                                  <button
                                    type="button"
                                    onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                                    className="rounded-full p-2 text-ink-faint transition-colors hover:bg-gray-100 hover:text-gray-600"
                                  >
                                    {showConfirmPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                                  </button>
                                </div>
                                {errors.confirmPassword ? (
                                  <p className="text-xs font-semibold text-rose-700">{errors.confirmPassword.message}</p>
                                ) : null}
                              </div>
                            </div>
                          </section>

                          <section className="rounded-surface border border-violet-100 bg-violet-50/60 p-5">
                            <div className="flex items-center justify-between gap-4">
                              <p className="text-xs font-semibold text-violet-600">
                                Password strength
                              </p>
                              <span
                                className={`text-xs font-semibold ${
                                  passwordStrength.score > 2
                                    ? 'text-emerald-700'
                                    : passwordStrength.score > 1
                                      ? 'text-amber-700'
                                      : 'text-rose-700'
                                }`}
                              >
                                {passwordVal ? passwordStrength.label : 'Add a password'}
                              </span>
                            </div>

                            <div className="mt-4 flex h-2 overflow-hidden rounded-full bg-white">
                              <div
                                className={`transition-all duration-300 ${
                                  passwordVal ? passwordStrength.color : 'bg-gray-200'
                                }`}
                                style={{ width: `${passwordVal ? Math.max(passwordStrength.score * 25, 8) : 18}%` }}
                              />
                            </div>

                            <ul className="mt-5 grid gap-2 text-sm font-medium text-violet-900 sm:grid-cols-2">
                              <li className="flex items-center gap-2">
                                <Check className={`h-4 w-4 ${passwordVal.length >= 8 ? 'text-emerald-700' : 'text-gray-300'}`} />
                                Minimum 8 characters
                              </li>
                              <li className="flex items-center gap-2">
                                <Check className={`h-4 w-4 ${/[0-9]/.test(passwordVal) ? 'text-emerald-700' : 'text-gray-300'}`} />
                                Includes a number
                              </li>
                              <li className="flex items-center gap-2">
                                <Check className={`h-4 w-4 ${/[A-Z]/.test(passwordVal) && /[a-z]/.test(passwordVal) ? 'text-emerald-700' : 'text-gray-300'}`} />
                                Upper and lowercase
                              </li>
                              <li className="flex items-center gap-2">
                                <Check className={`h-4 w-4 ${/[^A-Za-z0-9]/.test(passwordVal) ? 'text-emerald-700' : 'text-gray-300'}`} />
                                Special character
                              </li>
                            </ul>
                          </section>
                        </div>

                        <div className="space-y-5">
                          <section className="rounded-surface border border-line bg-gray-50/80 p-5">
                            <p className="text-xs text-ink-faint">
                              Security checklist
                            </p>
                            <ul className="mt-4 space-y-3 text-sm font-medium leading-6 text-gray-600">
                              <li className="flex gap-2">
                                <Shield className="mt-1 h-4 w-4 shrink-0 text-violet-600" />
                                Avoid reusing passwords from personal apps or other work accounts.
                              </li>
                              <li className="flex gap-2">
                                <Shield className="mt-1 h-4 w-4 shrink-0 text-violet-600" />
                                Update your password immediately if you suspect account sharing or exposure.
                              </li>
                              <li className="flex gap-2">
                                <Shield className="mt-1 h-4 w-4 shrink-0 text-violet-600" />
                                Strong passwords reduce the risk of unauthorized workspace access.
                              </li>
                            </ul>
                          </section>

                          <section className="rounded-surface border border-violet-100 bg-violet-50/60 p-5">
                            <div className="flex items-start gap-3">
                              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-surface bg-white text-violet-600 ring-1 ring-violet-100">
                                <KeyRound className="h-5 w-5" />
                              </div>
                              <div>
                                <p className="text-sm font-semibold text-ink">Secure your access</p>
                                <p className="mt-2 text-sm font-medium leading-6 text-gray-600">
                                  A strong password is the simplest way to protect revenue, approvals, and lead activity tied to your account.
                                </p>
                              </div>
                            </div>
                          </section>
                        </div>
                      </>
                    )}
                  </motion.div>
                </AnimatePresence>
              </div>

              <div className="shrink-0 border-t border-line bg-white px-5 py-4 sm:px-7">
                <div className="flex flex-col-reverse gap-2.5 sm:flex-row sm:items-center sm:justify-end">
                  <button
                    type="button"
                    onClick={handleClose}
                    className="ui-btn ui-btn-secondary"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={isSubmitting}
                    className="ui-btn ui-btn-primary"
                  >
                    {isSubmitting ? 'Saving changes...' : activeTab === 'security' ? 'Update security' : 'Save profile'}
                  </button>
                </div>
              </div>
            </form>
          </motion.div>
        </motion.div>
      ) : null}
    </AnimatePresence>
  );
};

export default UserProfileModal;
