import React, { useState, useEffect } from 'react';
import { ElevatedCard } from '../../components/ui/ElevatedCard';
import { Badge } from '../../components/ui/Badge';
import { Loader2, ShieldCheck } from 'lucide-react';
import API from '../../services/api';

export const AuditLogsPage: React.FC = () => {
  const [logs, setLogs] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchAuditLogs = async () => {
      setLoading(true);
      try {
        const res = await API.get('/admin/audit-logs');
        setLogs(res.data?.data || res.data?.logs || []);
      } catch (err) {
        console.error('Error loading audit logs:', err);
      } finally {
        setLoading(false);
      }
    };
    fetchAuditLogs();
  }, []);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-black text-slate-900 tracking-tight">Security & System Audit Logs</h1>
        <p className="text-xs font-semibold text-slate-500 mt-1">Immutable security event stream of system modifications and access logs</p>
      </div>

      <ElevatedCard hoverable={false}>
        {loading ? (
          <div className="py-12 text-center text-xs font-bold text-slate-500 flex items-center justify-center gap-2">
            <Loader2 className="w-4 h-4 animate-spin text-emerald-600" /> Loading audit event stream...
          </div>
        ) : logs.length === 0 ? (
          <div className="py-12 text-center space-y-2 text-slate-500">
            <ShieldCheck className="w-8 h-8 text-slate-300 mx-auto" />
            <p className="text-xs font-bold text-slate-700">No system audit events logged yet.</p>
            <p className="text-[11px] text-slate-400">Actions performed across the platform (student updates, attendance, fee payments) are logged automatically here.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-100 text-slate-400 uppercase font-bold py-3 bg-slate-50/50">
                  <th className="py-3 px-4">Event ID</th>
                  <th className="py-3 px-4">Actor</th>
                  <th className="py-3 px-4">Action</th>
                  <th className="py-3 px-4">Resource Target</th>
                  <th className="py-3 px-4">Timestamp</th>
                  <th className="py-3 px-4 text-right">IP Address</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 font-medium text-slate-700">
                {logs.map((l) => (
                  <tr key={l._id || l.eventId} className="hover:bg-slate-50">
                    <td className="py-3.5 px-4 font-bold text-slate-900">{l.eventId}</td>
                    <td className="py-3.5 px-4 font-semibold text-slate-800">{l.actor}</td>
                    <td className="py-3.5 px-4"><Badge variant="blue">{l.action}</Badge></td>
                    <td className="py-3.5 px-4">{l.resource}</td>
                    <td className="py-3.5 px-4 text-slate-500">{l.createdAt ? new Date(l.createdAt).toLocaleString() : 'Recent'}</td>
                    <td className="py-3.5 px-4 text-right font-mono text-slate-500">{l.ip || '127.0.0.1'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </ElevatedCard>
    </div>
  );
};
