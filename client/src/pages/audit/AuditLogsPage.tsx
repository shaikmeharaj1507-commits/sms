import React from 'react';
import { ElevatedCard } from '../../components/ui/ElevatedCard';
import { Badge } from '../../components/ui/Badge';

export const AuditLogsPage: React.FC = () => {
  const logs = [
    { id: 'LOG-801', actor: 'Dr. Ramesh Admin', action: 'CREATE_STUDENT', resource: 'Student STU-1005 (Karan Singh)', timestamp: '2026-09-24 23:14:02', ip: '127.0.0.1' },
    { id: 'LOG-802', actor: 'Dr. Sunita Rao', action: 'MARK_ATTENDANCE', resource: 'Class Grade 10-A (42 Present)', timestamp: '2026-09-24 22:50:11', ip: '127.0.0.1' },
    { id: 'LOG-803', actor: 'Vikram Mehta', action: 'COLLECT_FEE', resource: 'Invoice INV-401 ($1,200.00)', timestamp: '2026-09-24 21:30:45', ip: '127.0.0.1' },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-black text-slate-900 tracking-tight">Security & System Audit Logs</h1>
        <p className="text-xs font-semibold text-slate-500 mt-1">Immutable security event stream of system modifications and access logs</p>
      </div>

      <ElevatedCard hoverable={false}>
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
                <tr key={l.id} className="hover:bg-slate-50">
                  <td className="py-3.5 px-4 font-bold text-slate-900">{l.id}</td>
                  <td className="py-3.5 px-4 font-semibold text-slate-800">{l.actor}</td>
                  <td className="py-3.5 px-4"><Badge variant="blue">{l.action}</Badge></td>
                  <td className="py-3.5 px-4">{l.resource}</td>
                  <td className="py-3.5 px-4 text-slate-500">{l.timestamp}</td>
                  <td className="py-3.5 px-4 text-right font-mono text-slate-500">{l.ip}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </ElevatedCard>
    </div>
  );
};
