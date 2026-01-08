
import React, { useState } from 'react';
import { authService } from '../services/authService';
import { UserProfile } from '../types';
import { X, LogIn, UserPlus, ShieldCheck, Loader2 } from 'lucide-react';

interface Props {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: (user: UserProfile) => void;
}

export const AuthDialog: React.FC<Props> = ({ isOpen, onClose, onSuccess }) => {
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');

    try {
      if (mode === 'login') {
        const res = authService.login(username, password);
        if (res.success) {
          onSuccess(res.profile!);
          onClose();
        } else {
          setError(res.message);
        }
      } else {
        const res = authService.register(username, password);
        if (res.success) {
          alert(res.message);
          setMode('login');
        } else {
          setError(res.message);
        }
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/80 backdrop-blur-md p-4">
      <div className="bg-[#121924] border border-slate-700 w-full max-sm rounded-2xl shadow-2xl overflow-hidden animate-in zoom-in-95 duration-200">
        <div className="p-6 border-b border-slate-800 flex justify-between items-center bg-slate-900/50">
          <h2 className="text-xl font-black text-white flex items-center gap-3">
            <LogIn className="text-blue-500" />
            {mode === 'login' ? '用户登录' : '注册申请'}
          </h2>
          <button onClick={onClose} className="p-2 text-slate-500 hover:text-white transition-colors"><X className="w-5 h-5" /></button>
        </div>

        <form onSubmit={handleSubmit} className="p-8 space-y-6">
          {error && (
            <div className="p-3 bg-rose-500/10 border border-rose-500/30 text-rose-400 text-xs rounded-lg flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 shrink-0" /> {error}
            </div>
          )}

          <div className="space-y-4">
            <div>
              <label className="text-[10px] text-slate-500 font-bold uppercase block mb-1.5 tracking-widest">账号 ID</label>
              <input 
                type="text" required value={username} onChange={e => setUsername(e.target.value)}
                className="w-full bg-[#060b14] border border-slate-700 rounded-xl px-4 py-3 text-sm text-white focus:border-blue-500 outline-none transition-all placeholder:text-slate-700"
                placeholder="请输入用户名"
              />
            </div>
            <div>
              <label className="text-[10px] text-slate-500 font-bold uppercase block mb-1.5 tracking-widest">访问密码</label>
              <input 
                type="password" required value={password} onChange={e => setPassword(e.target.value)}
                className="w-full bg-[#060b14] border border-slate-700 rounded-xl px-4 py-3 text-sm text-white focus:border-blue-500 outline-none transition-all placeholder:text-slate-700"
                placeholder="请输入密码"
              />
            </div>
          </div>

          <button 
            type="submit" disabled={loading}
            className="w-full py-4 rounded-xl font-black text-sm uppercase tracking-widest flex items-center justify-center gap-2 transition-all shadow-xl active:scale-95 bg-blue-600 hover:bg-blue-500 text-white"
          >
            {loading ? <Loader2 className="w-5 h-5 animate-spin" /> : mode === 'login' ? '立即登录' : '提交申请'}
          </button>

          <div className="text-center">
            <button 
              type="button" onClick={() => setMode(mode === 'login' ? 'register' : 'login')}
              className="text-xs text-slate-500 hover:text-blue-400 transition-colors"
            >
              {mode === 'login' ? '还没有账号？点击申请注册' : '已有账号？点击返回登录'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
