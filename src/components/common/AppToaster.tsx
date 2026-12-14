import { Toaster } from 'react-hot-toast';

/** Every toast of the app: a white card where only the icon carries colour. */
const AppToaster = () => (
  <Toaster
    position="top-center"
    containerStyle={{ zIndex: 12000 }}
    toastOptions={{
      position: 'top-center',
      className: 'text-sm font-medium',
      style: {
        maxWidth: 420,
        borderRadius: 'var(--radius-surface)',
        background: '#ffffff',
        color: 'var(--color-gray-900)',
        padding: '10px 14px',
        boxShadow: 'var(--shadow-float)',
        border: '1px solid var(--color-gray-200)',
      },
      success: { iconTheme: { primary: 'var(--color-emerald-700)', secondary: '#fff' } },
      error: { iconTheme: { primary: 'var(--color-red-600)', secondary: '#fff' } },
    }}
  />
);

export default AppToaster;
