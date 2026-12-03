import { ReactNode } from 'react';

interface StatCardProps {
  icon: ReactNode;
  title: string;
  value: string;
  change?: number;
  colorClass?: string;
  subtitle?: string;
}

export default function StatCard({ icon, title, value, change, colorClass = 'text-indigo-600', subtitle }: StatCardProps) {
  const isPositive = change !== undefined && change >= 0;
  return (
    <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-5 flex items-start gap-4">
      <div className={`p-2.5 rounded-lg bg-gray-50 ${colorClass}`}>{icon}</div>
      <div className="flex-1 min-w-0">
        <p className="text-sm text-gray-500 font-medium">{title}</p>
        <p className="text-2xl font-bold text-gray-900 mt-0.5">{value}</p>
        {change !== undefined && (
          <p className={`text-xs mt-1 font-medium ${isPositive ? 'text-green-600' : 'text-red-500'}`}>
            {isPositive ? '▲' : '▼'} {Math.abs(change).toFixed(1)}% vs last month
          </p>
        )}
        {subtitle && <p className="text-xs text-gray-400 mt-1">{subtitle}</p>}
      </div>
    </div>
  );
}
