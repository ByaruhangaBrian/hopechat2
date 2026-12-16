'use client';

import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Switch } from '@/components/ui/switch';
import { TableProperties, Plus, Pencil, Trash2, ExternalLink, Info, Copy, AlertCircle, ShieldCheck } from 'lucide-react';
import { SpreadsheetForm } from './spreadsheet-form';
import { BusinessSpreadsheet } from '@/types';
import { ConfirmationModal } from '@/components/ui/confirmation-modal';

export function SpreadsheetManager({ globalBotEmail }: { globalBotEmail?: string }) {
  const [spreadsheets, setSpreadsheets] = useState<BusinessSpreadsheet[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<BusinessSpreadsheet | null>(null);
  const [deleting, setDeleting] = useState(false);

  const fetchSpreadsheets = async () => {
    try {
      const res = await fetch('/api/integrations/google-sheets/spreadsheets');
      const data = await res.json();
      setSpreadsheets(data.spreadsheets || []);
    } catch (err) {
      toast.error('Failed to load spreadsheets');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchSpreadsheets();
  }, []);

  const resetForm = () => {
    setEditingId(null);
    setShowForm(false);
  };

  const openEdit = (sheet: BusinessSpreadsheet) => {
    setEditingId(sheet.id);
    setShowForm(true);
  };

  const editingSheet = editingId ? spreadsheets.find((s) => s.id === editingId) || null : null;

  const setExact = async (sheet: BusinessSpreadsheet) => {
    try {
      const res = await fetch('/api/integrations/google-sheets/spreadsheets', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: sheet.id, match_type: 'exact' }),
      });
      if (!res.ok) throw new Error('Could not update the spreadsheet');
      toast.success(`"${sheet.name}" now needs an exact match`);
      fetchSpreadsheets();
    } catch (err: any) {
      toast.error(err.message);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    const target = deleteTarget;
    const index = spreadsheets.findIndex((s) => s.id === target.id);

    setDeleting(true);
    // Optimistic removal — the card disappears instantly; restored on failure.
    setSpreadsheets((prev) => prev.filter((s) => s.id !== target.id));
    setDeleteTarget(null);

    try {
      const res = await fetch(`/api/integrations/google-sheets/spreadsheets?id=${target.id}`, { method: 'DELETE' });
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        throw new Error(body.error || 'Delete failed');
      }
      toast.success('Spreadsheet removed');
    } catch (err: any) {
      setSpreadsheets((prev) => {
        if (prev.some((s) => s.id === target.id)) return prev;
        const next = [...prev];
        next.splice(index < 0 ? next.length : index, 0, target);
        return next;
      });
      setDeleteTarget(target);
      toast.error(err.message);
    } finally {
      setDeleting(false);
    }
  };

  const handleToggle = async (sheet: BusinessSpreadsheet) => {
    try {
      const res = await fetch('/api/integrations/google-sheets/spreadsheets', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: sheet.id, is_enabled: !sheet.is_enabled }),
      });
      if (!res.ok) throw new Error('Toggle failed');
      fetchSpreadsheets();
    } catch (err: any) {
      toast.error(err.message);
    }
  };

  if (loading) return <div className="text-muted-foreground">Loading spreadsheets...</div>;

  return (
    <div className="space-y-6">
      <Card className="bg-card border-border">
        <CardHeader>
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <TableProperties className="size-5 text-emerald-500" />
              <CardTitle className="text-foreground">Connected Spreadsheets</CardTitle>
              <span className="text-xs bg-muted text-muted-foreground px-2 py-0.5 rounded-full font-medium">
                {spreadsheets.length}
              </span>
            </div>
            {!showForm && (
              <Button variant="outline" size="sm" onClick={() => setShowForm(true)} className="gap-1.5">
                <Plus className="size-4" /> Add Spreadsheet
              </Button>
            )}
          </div>
          <CardDescription>
            Add Google Sheets that HopeChat AI can search and return results to your customers on WhatsApp.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {globalBotEmail && (
            <div className="flex items-center gap-2 bg-muted/50 border border-border rounded-lg px-3 py-2 text-sm text-muted-foreground">
              <Info className="size-4 text-blue-400 shrink-0" />
              <span>Share each sheet as <strong>Viewer</strong> with: </span>
              <code className="text-xs bg-muted px-1.5 py-0.5 rounded font-mono">{globalBotEmail}</code>
              <Button
                variant="ghost"
                size="sm"
                className="h-6 px-1.5 text-xs"
                onClick={() => { navigator.clipboard.writeText(globalBotEmail); toast.success('Copied'); }}
              >
                <Copy className="size-3" />
              </Button>
            </div>
          )}

          {spreadsheets.length === 0 && !showForm && (
            <div className="flex flex-col items-center justify-center py-12 text-center border-2 border-dashed border-border rounded-xl bg-muted/20">
              <TableProperties className="size-10 text-muted-foreground/40 mb-3" />
              <p className="text-sm font-medium text-muted-foreground mb-1">No spreadsheets connected yet</p>
              <p className="text-xs text-muted-foreground/60 max-w-sm">
                Add a spreadsheet so HopeChat AI can look up orders, inventory, pricing, or any business data for your customers.
              </p>
            </div>
          )}

          {spreadsheets.map((sheet) => (
            <div
              key={sheet.id}
              className="border border-border rounded-xl p-4 space-y-3 hover:border-[oklch(0.5_0.15_170)]/30 transition-colors"
            >
              <div className="flex items-start justify-between gap-4">
                <div className="space-y-1 min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <h4 className="font-bold text-foreground truncate">{sheet.name}</h4>
                    <Switch
                      checked={sheet.is_enabled}
                      onCheckedChange={() => handleToggle(sheet)}
                      className="scale-75"
                    />
                  </div>
                  {sheet.description && (
                    <p className="text-xs text-muted-foreground">{sheet.description}</p>
                  )}
                  <div className="flex flex-wrap items-center gap-1.5 pt-1">
                    {sheet.phone_column ? (
                      <span className="inline-flex items-center gap-1 text-[10px] font-semibold px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border border-emerald-500/20">
                        <ShieldCheck className="size-3" /> Private: phone-checked
                      </span>
                    ) : (
                      <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-muted text-muted-foreground border border-border">
                        Anyone with the {sheet.reference_column} can see it
                      </span>
                    )}
                    {sheet.match_type === 'contains' && (
                      <span className="inline-flex items-center gap-1 text-[10px] font-semibold px-2 py-0.5 rounded-full bg-amber-500/10 text-amber-700 dark:text-amber-300 border border-amber-500/20">
                        Partial matches allowed
                        <button type="button" className="underline ml-1" onClick={() => setExact(sheet)}>Use exact match</button>
                      </span>
                    )}
                    {sheet.last_check_ok === false && (
                      <span className="inline-flex items-center gap-1 text-[10px] font-semibold px-2 py-0.5 rounded-full bg-red-500/10 text-red-600 border border-red-500/20">
                        <AlertCircle className="size-3" /> Last check failed. Open Edit to fix
                      </span>
                    )}
                  </div>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <Button variant="ghost" size="icon" className="size-8" onClick={() => openEdit(sheet)} title="Edit">
                    <Pencil className="size-3.5" />
                  </Button>
                  <Button variant="ghost" size="icon" className="size-8 text-red-400 hover:text-red-500" onClick={() => setDeleteTarget(sheet)} title="Delete">
                    <Trash2 className="size-3.5" />
                  </Button>
                </div>
              </div>

              <div className="grid grid-cols-2 md:grid-cols-4 gap-3 text-xs">
                <div className="bg-muted/40 rounded-lg p-2.5">
                  <span className="text-muted-foreground block mb-0.5">Reference Column</span>
                  <span className="font-semibold text-foreground">{sheet.reference_column}</span>
                </div>
                <div className="bg-muted/40 rounded-lg p-2.5">
                  <span className="text-muted-foreground block mb-0.5">Return Columns</span>
                  <span className="font-semibold text-foreground">{sheet.return_columns || 'All'}</span>
                </div>
                <div className="bg-muted/40 rounded-lg p-2.5">
                  <span className="text-muted-foreground block mb-0.5">Sheet Tab</span>
                  <span className="font-semibold text-foreground">{sheet.sheet_name}</span>
                </div>
                <div className="bg-muted/40 rounded-lg p-2.5">
                  <span className="text-muted-foreground block mb-0.5">Spreadsheet</span>
                  <a
                    href={`https://docs.google.com/spreadsheets/d/${sheet.spreadsheet_id}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="font-semibold text-[oklch(0.5_0.15_170)] hover:underline inline-flex items-center gap-1"
                  >
                    Open <ExternalLink className="size-3" />
                  </a>
                </div>
              </div>
            </div>
          ))}

          {showForm && (
            <SpreadsheetForm
              key={editingId || 'new'}
              initial={editingSheet}
              globalBotEmail={globalBotEmail}
              onCancel={resetForm}
              onSaved={() => { resetForm(); fetchSpreadsheets(); }}
            />
          )}
        </CardContent>
      </Card>

      <Card className="bg-card border-border">
        <CardHeader>
          <CardTitle className="text-foreground text-base">How It Works</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3 text-sm text-muted-foreground">
          <div className="flex gap-3">
            <div className="size-6 rounded-full bg-[oklch(0.5_0.15_170)]/10 text-[oklch(0.5_0.15_170)] flex items-center justify-center shrink-0 font-bold text-xs">1</div>
            <div>
              <span className="font-semibold text-foreground">Add your spreadsheets</span>
              <p className="text-xs mt-0.5">Connect one or more Google Sheets. Give each a name and description so the AI knows what data is in each one.</p>
            </div>
          </div>
          <div className="flex gap-3">
            <div className="size-6 rounded-full bg-[oklch(0.5_0.15_170)]/10 text-[oklch(0.5_0.15_170)] flex items-center justify-center shrink-0 font-bold text-xs">2</div>
            <div>
              <span className="font-semibold text-foreground">Share with the bot</span>
              <p className="text-xs mt-0.5">Share each Google Sheet as a <strong>Viewer</strong> with the bot email shown above. The AI reads data but never writes or modifies anything.</p>
            </div>
          </div>
          <div className="flex gap-3">
            <div className="size-6 rounded-full bg-[oklch(0.5_0.15_170)]/10 text-[oklch(0.5_0.15_170)] flex items-center justify-center shrink-0 font-bold text-xs">3</div>
            <div>
              <span className="font-semibold text-foreground">Customers ask, AI answers</span>
              <p className="text-xs mt-0.5">When a customer asks &quot;Where&apos;s my order?&quot; or &quot;How much is item X?&quot;, the AI finds the right spreadsheet, looks up the data, and replies — all inside WhatsApp.</p>
            </div>
          </div>

          <div className="mt-4 p-3 rounded-lg bg-amber-500/5 border border-amber-500/20 flex gap-2.5">
            <AlertCircle className="size-4 text-amber-500 shrink-0 mt-0.5" />
            <div className="text-xs text-amber-700 dark:text-amber-300 leading-relaxed">
              <strong>Tip:</strong> Use a unique reference column (e.g. &quot;Order ID&quot; or &quot;Student ID&quot;, not &quot;Name&quot;). For private data such as results or balances, also pick a <strong>phone column</strong> so each customer only ever sees their own row.
            </div>
          </div>
        </CardContent>
      </Card>

      <ConfirmationModal
        open={!!deleteTarget}
        onOpenChange={(open) => !open && setDeleteTarget(null)}
        title="Delete Spreadsheet"
        description={`Are you sure you want to delete "${deleteTarget?.name}"? The AI will no longer be able to look up data in this spreadsheet. This cannot be undone.`}
        confirmText="Delete"
        onConfirm={handleDelete}
        variant="destructive"
        loading={deleting}
      />
    </div>
  );
}
