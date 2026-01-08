
import React, { useEffect } from 'react';
import { X, CheckCircle, AlertTriangle, Info } from 'lucide-react';
import { AppNotification } from '../types';

interface ToastProps {
  notifications: AppNotification[];
  onDismiss: (id: string) => void;
}

export const ToastContainer: React.FC<ToastProps> = ({ notifications, onDismiss }) => {
  return (
    <div className="fixed bottom-4 right-4 z-50 flex flex-col gap-2 pointer-events-none">
      {notifications.map((n) => (
        <ToastItem key={n.id} notification={n} onDismiss={onDismiss} />
      ))}
    </div>
  );
};

const ToastItem: React.FC<{ notification: AppNotification; onDismiss: (id: string) => void }> = ({ notification, onDismiss }) => {
  useEffect(() => {
    const timer = setTimeout(() => {
      onDismiss(notification.id);
    }, 5000); 

    return () => clearTimeout(timer);
  }, [notification.id, onDismiss]);

  const getIcon = () => {
    switch (notification.type) {
      case 'success': return <CheckCircle className="w-5 h-5 text-emerald-400" />;
      case 'warning': return <AlertTriangle className="w-5 h-5 text-amber-400" />;
      default: return <Info className="w-5 h-5 text-emerald-400" />;
    }
  };

  const getBgColor = () => {
     switch (notification.type) {
      case 'success': return 'bg-slate-800 border-emerald-500/30';
      case 'warning': return 'bg-slate-800 border-amber-500/30';
      default: return 'bg-slate-800 border-emerald-500/30';
    }
  };

  return (
    <div className={`pointer-events-auto flex items-start gap-3 p-4 rounded-lg border shadow-xl w-80 transform transition-all animate-in slide-in-from-right-10 fade-in duration-300 ${getBgColor()}`}>
      <div className="shrink-0 mt-0.5">{getIcon()}</div>
      <div className="flex-1">
        <h4 className="text-sm font-semibold text-white">{notification.title}</h4>
        <p className="text-xs text-slate-400 mt-1">{notification.message}</p>
      </div>
      <button 
        onClick={() => onDismiss(notification.id)}
        className="text-slate-500 hover:text-white transition-colors"
      >
        <X className="w-4 h-4" />
      </button>
    </div>
  );
};
