import { createContext, useCallback, useContext, useRef, useState } from 'react';
import { Icon } from './Icon.jsx';

const ToastContext = createContext(null);
export const useToast = () => useContext(ToastContext);

export function ToastProvider({ children }) {
  const [toast, setToast] = useState(null);
  const timer = useRef();
  const show = useCallback((text, tone = 'good') => {
    clearTimeout(timer.current);
    setToast({ text, tone, key: Date.now() });
    timer.current = setTimeout(() => setToast(null), 4000);
  }, []);
  return (
    <ToastContext value={show}>
      {children}
      <div className="toast-area" role="status">
        {toast && (
          <div className="toast" key={toast.key} data-tone={toast.tone}>
            <Icon name={toast.tone === 'good' ? 'check' : 'alert'} size={18} />{toast.text}
          </div>
        )}
      </div>
    </ToastContext>
  );
}
