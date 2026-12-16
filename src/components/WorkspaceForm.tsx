import React, { ChangeEvent, FormEvent } from 'react';
import { X, ImagePlus, Building2, Users, Globe2, Languages, Coins, Loader2, ChevronRight, CheckCircle2, Sparkles, Calendar, Calculator, LucideIcon } from 'lucide-react';
import SearchableSelect from './SearchableSelect';
import { WorkspaceFormData, WorkspaceMetaLists } from '../pages/WorkspaceSetup';
import BrandLogo from './BrandLogo';

interface InputWrapperProps {
    label: string;
    icon?: LucideIcon;
    children: React.ReactNode;
}

const InputWrapper: React.FC<InputWrapperProps> = ({ label, icon: Icon, children }) => (
    <div className="mb-5">
        <label className="ui-label flex items-center gap-1.5 mb-2">
            {Icon && <Icon size={16} className="text-ink-faint" />}
            {label}
        </label>
        {children}
    </div>
);

interface WorkspaceFormProps {
    formData: WorkspaceFormData;
    handleChange: (e: ChangeEvent<HTMLInputElement | HTMLSelectElement> | { target: { name: string; value: any } }) => void;
    setFormData: React.Dispatch<React.SetStateAction<WorkspaceFormData>>;
    handleSubmit: (e: FormEvent) => void;
    loading: boolean;
    lists: WorkspaceMetaLists;
}

const WorkspaceForm: React.FC<WorkspaceFormProps> = ({ formData, handleChange, setFormData, handleSubmit, loading, lists }) => {

    const timeZones = lists?.timeZones || [];
    const languages = lists?.languages || [];
    const currencies = lists?.currencies || [];

    const timeZoneOptions = timeZones.map(tz => ({ value: tz, label: tz.replace(/_/g, ' ') }));
    const languageOptions = languages.map(lng => ({ value: lng.code, label: (lng as any).label || (lng as any).name }));
    const currencyOptions = currencies.map(cur => ({ value: cur.code, label: (cur as any).label || (cur as any).name }));

    const handleLogoSelect = (event: ChangeEvent<HTMLInputElement>) => {
        const file = event.target.files?.[0];
        if (!file) return;

        if (!file.type.startsWith('image/')) {
            event.target.value = '';
            return;
        }

        const maxBytes = 1024 * 1024; // 1MB raw file keeps data URL reasonably small
        if (file.size > maxBytes) {
            event.target.value = '';
            return;
        }

        const reader = new FileReader();
        reader.onload = () => {
            const result = typeof reader.result === 'string' ? reader.result : '';
            setFormData(prev => ({ ...prev, logoUrl: result }));
        };
        reader.readAsDataURL(file);
    };

    return (
        <div className="md:w-[58%] p-8 sm:p-12 pl-8 sm:pl-14 flex flex-col justify-center bg-white relative">

            {/* Mobile Brand Logo (Visible only on small screens) */}
            <div className="flex justify-end mb-6 md:hidden">
                <BrandLogo alt="Seeakk" className="flex-shrink-0" />
            </div>

            <h1 className="ui-page-title mb-2">Configure Your Workspace</h1>
            <p className="text-ink-faint text-sm mb-8 font-medium">Tailor your Seeakk experience by providing a few details about your team.</p>

            <form onSubmit={handleSubmit} className="w-full max-w-[460px]">
                <InputWrapper label="Company Name" icon={Building2}>
                    <input
                        type="text"
                        name="companyName"
                        value={formData.companyName}
                        onChange={handleChange}
                        placeholder="e.g. Acme Corporation"
                        className="ui-input"
                        required
                    />
                </InputWrapper>

                <InputWrapper label="Company Logo" icon={ImagePlus}>
                    <div className="flex items-center gap-3">
                        <input
                            type="file"
                            accept="image/*"
                            onChange={handleLogoSelect}
                            className="block w-full text-xs font-medium text-gray-600 file:mr-3 file:rounded-control file:border-0 file:bg-emerald-50 file:px-3 file:py-2 file:font-semibold file:text-emerald-700 hover:file:bg-emerald-100"
                        />
                        {formData.logoUrl ? (
                            <button
                                type="button"
                                onClick={() => setFormData(prev => ({ ...prev, logoUrl: '' }))}
                                className="ui-icon-btn"
                                title="Remove logo"
                            >
                                <X size={14} />
                            </button>
                        ) : null}
                    </div>
                    {formData.logoUrl ? (
                        <div className="ui-surface ui-solid mt-2 h-14 w-14 overflow-hidden">
                            <img src={formData.logoUrl} alt="Company logo preview" className="h-full w-full object-contain" />
                        </div>
                    ) : (
                        <p className="mt-1 text-xs text-ink-faint">Optional. PNG/JPG/WebP up to 1MB.</p>
                    )}
                </InputWrapper>

                <InputWrapper label="Employee Count" icon={Users}>
                    <select
                        name="employeeCount"
                        value={formData.employeeCount}
                        onChange={handleChange}
                        className="ui-input appearance-none"
                        required
                    >
                        <option value="" disabled>How many people are in your team?</option>
                        <option value="1-10">1 - 10 employees</option>
                        <option value="11-50">11 - 50 employees</option>
                        <option value="51-200">51 - 200 employees</option>
                        <option value="201-500">201 - 500 employees</option>
                        <option value="500+">500+ employees</option>
                    </select>
                </InputWrapper>

                <InputWrapper label="Time Zone (IANA)" icon={Globe2}>
                    <SearchableSelect
                        name="timeZone"
                        options={timeZoneOptions}
                        value={formData.timeZone}
                        onChange={handleChange}
                        placeholder="Search for a time zone..."
                    />
                </InputWrapper>

                <div className="flex flex-col sm:flex-row gap-4 mb-2">
                    <div className="flex-1 min-w-0">
                        <InputWrapper label="Language (ISO-639)" icon={Languages}>
                            <SearchableSelect
                                name="language"
                                options={languageOptions}
                                value={formData.language}
                                onChange={handleChange}
                                placeholder="Search language..."
                            />
                        </InputWrapper>
                    </div>
                    <div className="flex-1 min-w-0">
                        <InputWrapper label="Currency (ISO-4217)" icon={Coins}>
                            <SearchableSelect
                                name="currencyLocale"
                                options={currencyOptions}
                                value={formData.currencyLocale}
                                onChange={handleChange}
                                placeholder="Search currency..."
                            />
                        </InputWrapper>
                    </div>
                </div>

                {/* Billing & Subscription Selection */}
                <div className="flex flex-col sm:flex-row gap-4 mb-2">
                    <div className="flex-1 min-w-0">
                        <InputWrapper label="Number of Users" icon={Users}>
                            <input
                                type="number"
                                name="requestedUsers"
                                min="1"
                                value={formData.requestedUsers}
                                onChange={handleChange}
                                className="ui-input"
                                required
                            />
                        </InputWrapper>
                    </div>
                    <div className="flex-1 min-w-0">
                        <InputWrapper label="Number of Months" icon={Calendar}>
                            <input
                                type="number"
                                name="requestedMonths"
                                min="1"
                                value={formData.requestedMonths}
                                onChange={handleChange}
                                className="ui-input"
                                required
                            />
                        </InputWrapper>
                    </div>
                </div>

                {/* Live Price Calculation Summary */}
                <div className="mb-4 bg-emerald-50 border border-emerald-100 rounded-control p-4 flex items-start gap-3">
                    <Calculator className="text-emerald-700 mt-0.5 flex-shrink-0" size={18} />
                    <div>
                        <h4 className="text-sm font-semibold text-ink mb-1">Subscription Summary</h4>
                        <div className="text-xs text-gray-600 font-medium space-y-1">
                            <p>
                                {formData.requestedUsers} Users × {formData.requestedMonths} Months × {lists?.billing?.currency === 'INR' ? '₹' : (lists?.billing?.currency || '')}{lists?.billing?.pricePerUserPerMonth || 499}
                            </p>
                            <p className="text-emerald-700 font-semibold text-sm mt-1">
                                Total: {lists?.billing?.currency === 'INR' ? '₹' : (lists?.billing?.currency || '')}{(formData.requestedUsers || 1) * (formData.requestedMonths || 1) * (lists?.billing?.pricePerUserPerMonth || 499)}
                            </p>
                        </div>
                    </div>
                </div>

                {/* Special Checkbox inside a bordered box */}
                <div className="ui-surface ui-solid mt-8 border-2 p-1 relative flex items-center overflow-hidden">
                    <label className="flex items-center gap-3 py-3 px-4 flex-1 cursor-pointer group">
                        <div className="relative flex items-center">
                            <input
                                type="checkbox"
                                name="loadSampleData"
                                checked={formData.loadSampleData}
                                onChange={handleChange}
                                className="h-4 w-4 cursor-pointer accent-emerald-700"
                            />
                            <CheckCircle2 className={`absolute pointer-events-none w-4 h-4 text-white left-0.5 opacity-0 ${formData.loadSampleData ? 'opacity-100' : ''}`} />
                        </div>
                        <span className="text-sm font-semibold text-gray-700 group-hover:text-emerald-700 transition-colors">Load sample data for exploration</span>
                    </label>

                    <button
                        type="submit"
                        disabled={loading}
                        className="ui-btn ui-btn-primary gap-2 relative"
                    >
                        {loading ? <Loader2 size={16} className="animate-spin" /> : 'Get Started'}
                        {!loading && <ChevronRight size={16} />}

                        {/* Decorator icon hanging off edge from screenshot */}
                        <div className="absolute -right-3 -top-3 w-8 h-8 rounded-full bg-indigo-500 flex items-center justify-center text-white border-2 border-white rotate-12">
                            <Sparkles size={14} />
                        </div>
                    </button>
                </div>

            </form>
        </div>
    );
};

export default WorkspaceForm;
