import type { User } from 'firebase/auth';
import {
  BarChart3,
  Cloud,
  LogOut,
  Receipt,
  Users,
  Wallet,
} from 'lucide-react';
import type { AppSection } from '../types/store';

interface SidebarProps {
  activeSection: AppSection;
  onSelectSection: (section: AppSection) => void;
  debtorCount: number;
  user: User;
  onSignOut: () => void;
}

const NAV_ITEMS: { id: AppSection; label: string; icon: typeof BarChart3 }[] = [
  { id: 'dashboard', label: 'Dashboard', icon: BarChart3 },
  { id: 'ventas', label: 'Ventas', icon: Receipt },
  { id: 'clientes', label: 'Clientes y saldos', icon: Users },
  { id: 'abonos', label: 'Abonos', icon: Wallet },
];

export function Sidebar({
  activeSection,
  onSelectSection,
  debtorCount,
  user,
  onSignOut,
}: SidebarProps) {
  return (
    <>
      {/* Desktop Left Sidebar */}
      <aside className="hidden lg:flex lg:flex-col lg:w-64 lg:shrink-0 lg:fixed lg:inset-y-0 bg-white border-r border-slate-200 z-20">
        <div className="h-16 px-6 flex items-center border-b border-slate-200">
          <span className="font-display text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap">
            Original Kicks
          </span>
        </div>

        <nav aria-label="Navegación principal" className="flex-1 px-3 py-5 space-y-1">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = activeSection === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectSection(item.id)}
                aria-current={isActive ? 'page' : undefined}
                className={`w-full flex items-center justify-between gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors cursor-pointer whitespace-nowrap ${
                  isActive
                    ? 'bg-slate-900 text-white'
                    : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
                }`}
              >
                <span className="flex items-center gap-3 min-w-0">
                  <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span className="truncate">{item.label}</span>
                </span>
                {item.id === 'clientes' && debtorCount > 0 && (
                  <span
                    className={`font-mono tabular-nums text-xs ${
                      isActive ? 'text-slate-300' : 'text-amber-700'
                    }`}
                  >
                    {debtorCount}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        {/* Authenticated Store Account Footer */}
        <div className="p-4 border-t border-slate-200 space-y-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-lg bg-blue-50 text-blue-700 font-display text-xs font-semibold flex items-center justify-center shrink-0">
              OK
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-xs font-semibold text-slate-900 truncate">
                {user.email || user.displayName}
              </p>
              <p className="text-xs text-slate-500 truncate flex items-center gap-1">
                <Cloud className="w-3 h-3 shrink-0 text-blue-600" aria-hidden="true" />
                Nube sincronizada
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onSignOut}
            className="w-full inline-flex items-center justify-center gap-2 px-3 py-2 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
          >
            <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
            Cerrar sesión
          </button>
        </div>
      </aside>

      {/* Compact Mobile Bottom Navigation Bar */}
      <nav
        aria-label="Navegación móvil"
        className="lg:hidden fixed bottom-0 inset-x-0 h-14 bg-white border-t border-slate-200 z-30 grid grid-cols-4"
      >
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const isActive = activeSection === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelectSection(item.id)}
              aria-current={isActive ? 'page' : undefined}
              className={`flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium transition-colors cursor-pointer ${
                isActive ? 'text-slate-900' : 'text-slate-500'
              }`}
            >
              <Icon className={`w-4 h-4 ${isActive ? 'text-blue-700' : ''}`} aria-hidden="true" />
              <span className="truncate max-w-[78px]">
                {item.id === 'clientes' ? 'Clientes' : item.label}
              </span>
            </button>
          );
        })}
      </nav>
    </>
  );
}
