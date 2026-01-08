
import React, { useState, useEffect } from 'react';
import { authService } from '../services/authService';
import { UserProfile } from '../types';
import { X, Users, CheckCircle2, XCircle, Clock } from 'lucide-react';

interface Props {
  isOpen: boolean;
  onClose: () => void;
}

export const AdminPanel: React.FC<Props> = ({ isOpen, onClose }) => {
  const [pendingUsers, setPendingUsers] = useState<UserProfile[]>([]);

  useEffect(() => {
    if (isOpen) setPendingUsers(authService.getPendingUsers());
  }, [isOpen]);

  if (!isOpen) return null;

  const handleAction = (username: string, status: 'approved' | 'rejected') => {
    authService.approveUser(username, status);
    setPendingUsers(prev => prev.filter(u => u.username !== username));
  };

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/80 backdrop-blur-md p-4">
      <div className="bg-[#121924] border border-slate-700 w-full max-w-2xl rounded-2xl shadow-2xl overflow-hidden">
        <div className="p-6 border-b border-slate-800 flex justify-between items-center bg-slate-900/50">
          <h2 className="text-xl font-black text-white flex items-center gap-3">
            <Users className="text-emerald-500" />
            后台账号审批中心
          </h2>
          <button onClick={onClose} className="p-2 text-slate-500 hover:text-white transition-colors"><X className="w-5 h-5" /></button>
        </div>

        <div className="p-6 max-h-[60vh] overflow-y-auto custom-scrollbar">
          {pendingUsers.length === 0 ? (
            <div className="text-center py-20 text-slate-500 space-y-4">
              <CheckCircle2 className="w-12 h-12 mx-auto opacity-20" />
              <p>暂无待处理的注册申请</p>
            </div>
          ) : (
            <div className="space-y-3">
              {pendingUsers.map(user => (
                <div key={user.username} className="flex items-center justify-between p-4 bg-slate-900/40 border border-slate-800 rounded-xl hover:border-slate-700 transition-all group">
                  <div className="flex items-center gap-4">
                    <div className="w-10 h-10 rounded-full bg-slate-800 flex items-center justify-center text-emerald-500 font-black">
                      {user.username[0].toUpperCase()}
                    </div>
                    <div>
                      <div className="text-white font-bold">{user.username}</div>
                      <div className="text-[10px] text-slate-500 flex items-center gap-1">
                        <Clock className="w-3 h-3" /> {new Date(user.createdAt).toLocaleString()}
                      </div>
                    </div>
                  </div>
                  <div className="flex gap-2">
                    <button 
                      onClick={() => handleAction(user.username, 'rejected')}
                      className="p-2 text-rose-500 hover:bg-rose-500/10 rounded-lg transition-colors"
                      title="驳回申请"
                    >
                      <XCircle className="w-6 h-6" />
                    </button>
                    <button 
                      onClick={() => handleAction(user.username, 'approved')}
                      className="p-2 text-emerald-500 hover:bg-emerald-500/10 rounded-lg transition-colors"
                      title="批准申请"
                    >
                      <CheckCircle2 className="w-6 h-6" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
