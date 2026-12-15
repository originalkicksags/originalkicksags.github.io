import { useEffect, useState } from 'react';
import { AlertCircle, Trash2, X } from 'lucide-react';
import type { Customer } from '../../types/store';
import { SCHEMA_LIMITS, validateCustomerInput } from '../../utils/ledger';

export interface CustomerSubmitData {
  name: string;
  phone: string;
  creditLimit: number;
  notes: string;
}

interface CustomerModalProps {
  open: boolean;
  editingCustomer: Customer | null;
  onClose: () => void;
  onSubmit: (data: CustomerSubmitData, existingId?: string) => Promise<void> | void;
  onDelete?: (customer: Customer) => Promise<void> | void;
}

export function CustomerModal({
  open,
  editingCustomer,
  onClose,
  onSubmit,
  onDelete,
}: CustomerModalProps) {
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [creditLimitStr, setCreditLimitStr] = useState('5000');
  const [notes, setNotes] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (open) {
      if (editingCustomer) {
        setName(editingCustomer.name);
        setPhone(editingCustomer.phone);
        setCreditLimitStr(String(editingCustomer.creditLimit));
        setNotes(editingCustomer.notes);
      } else {
        setName('');
        setPhone('');
        setCreditLimitStr('5000');
        setNotes('');
      }
      setError(null);
      setSubmitting(false);
    }
  }, [open, editingCustomer]);

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const creditLimit = Number.parseFloat(creditLimitStr);
    const validationError = validateCustomerInput({
      name,
      phone,
      creditLimit,
      notes,
    });
    if (validationError) {
      setError(validationError);
      return;
    }

    setError(null);
    setSubmitting(true);
    try {
      await onSubmit(
        {
          name: name.trim(),
          phone: phone.trim(),
          creditLimit,
          notes: notes.trim(),
        },
        editingCustomer?.id,
      );
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo guardar el cliente.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/45 flex items-center justify-center p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="customer-modal-title"
    >
      <div className="bg-white border border-slate-200 rounded-xl w-full max-w-md my-auto overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-4">
          <div>
            <h2
              id="customer-modal-title"
              className="font-display text-base font-semibold text-slate-900"
            >
              {editingCustomer ? 'Editar cliente' : 'Nuevo cliente'}
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Define contacto y límite de crédito directo de la tienda
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar ventana de cliente"
            className="p-1.5 text-slate-400 hover:text-slate-700 rounded-lg hover:bg-slate-100 cursor-pointer"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4" noValidate>
          {error && (
            <div
              role="alert"
              className="flex items-start gap-2.5 p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-800"
            >
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-red-600" aria-hidden="true" />
              <span>{error}</span>
            </div>
          )}

          <div className="space-y-1.5">
            <label htmlFor="cust-name" className="block text-xs font-medium text-slate-700">
              Nombre completo
            </label>
            <input
              id="cust-name"
              type="text"
              maxLength={SCHEMA_LIMITS.customerNameMax}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Ej. Diego Herrera"
              className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-blue-600"
              required
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label htmlFor="cust-phone" className="block text-xs font-medium text-slate-700">
                Teléfono / WhatsApp
              </label>
              <input
                id="cust-phone"
                type="tel"
                maxLength={SCHEMA_LIMITS.customerPhoneMax}
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="55 4820 1930"
                className="w-full px-3 py-2 text-sm font-mono tabular-nums bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-blue-600"
                required
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="cust-limit" className="block text-xs font-medium text-slate-700">
                Límite de crédito (MXN)
              </label>
              <input
                id="cust-limit"
                type="number"
                min={0}
                max={SCHEMA_LIMITS.creditLimitMax}
                step="100"
                value={creditLimitStr}
                onChange={(e) => setCreditLimitStr(e.target.value)}
                className="w-full px-3 py-2 text-sm font-mono tabular-nums bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-blue-600"
                required
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="cust-notes" className="block text-xs font-medium text-slate-700">
              Notas de crédito (opcional)
            </label>
            <textarea
              id="cust-notes"
              rows={2}
              maxLength={SCHEMA_LIMITS.customerNotesMax}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Ej. Abona cada quincena, prefiere recibo por WhatsApp..."
              className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-blue-600 resize-none"
            />
          </div>

          <div className="flex items-center justify-between gap-2.5 pt-3 border-t border-slate-200">
            <div>
              {editingCustomer && onDelete && editingCustomer.currentBalance === 0 && (
                <button
                  type="button"
                  onClick={async () => {
                    await onDelete(editingCustomer);
                    onClose();
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-red-700 hover:bg-red-50 rounded-lg transition-colors cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                  Eliminar
                </button>
              )}
            </div>

            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg transition-colors cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="px-4 py-2 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-lg transition-colors cursor-pointer disabled:opacity-50"
              >
                {submitting ? 'Guardando...' : editingCustomer ? 'Guardar cambios' : 'Crear cliente'}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
