import { useEffect, useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { useToast } from "@/hooks/use-toast";
import { SETTINGS_KEYS } from "@shared/schema";
import { readMileageRates, validateMileageRates } from "@shared/mileage";
import { Car, Plus, Trash2 } from "lucide-react";

type Row = { key: number; effectiveFrom: string; rate: string };
let nextKey = 0;
const toRows = (stored: string | undefined): Row[] =>
  readMileageRates(stored).map(r => ({ key: nextKey++, effectiveFrom: r.effectiveFrom, rate: String(r.rate) }));

export default function MileageRatesCard({ stored, ready }: { stored: string | undefined; ready: boolean }) {
  const { toast } = useToast();
  const [rows, setRows] = useState<Row[]>(() => toRows(stored));
  const [dirty, setDirty] = useState(false);
  const [deleting, setDeleting] = useState<Row | null>(null);

  // Load saved rates; unsaved edits survive until this value itself changes.
  useEffect(() => { setRows(toRows(stored)); setDirty(false); }, [stored]);

  const edit = (next: Row[]) => { setRows(next); setDirty(true); };
  const result = validateMileageRates(rows.map(r => ({
    effectiveFrom: r.effectiveFrom, rate: r.rate.trim() === "" ? 0 : Number(r.rate),
  })));

  const save = useMutation({
    mutationFn: async () => {
      if (!result.ok) throw new Error(result.error);
      const res = await apiRequest("PATCH", "/api/settings", {
        [SETTINGS_KEYS.MILEAGE_RATES]: JSON.stringify(result.rates),
      });
      return res.json();
    },
    onSuccess: (saved: Record<string, string>) => {
      queryClient.setQueryData(["/api/settings"], saved);
      setRows(toRows(saved[SETTINGS_KEYS.MILEAGE_RATES]));
      setDirty(false);
      toast({ title: "Mileage rates saved" });
    },
    onError: () => toast({ title: "Failed to save mileage rates", variant: "destructive" }),
  });

  return (
    <Card className="p-6">
      <div className="flex items-center gap-2 mb-1">
        <Car className="w-4 h-4 text-muted-foreground" />
        <h2 className="text-sm font-semibold text-foreground">Mileage Rates</h2>
      </div>
      <p className="text-xs text-muted-foreground mb-4">
        Each expense uses the rate in effect on its date. The latest rate continues until you add a new one.
        Changing rates does not change mileage already entered on a report.
      </p>

      <div className="max-w-md space-y-2">
        <div className="grid grid-cols-[1fr_1fr_32px] gap-2 text-xs font-medium text-muted-foreground">
          <span>Effective from</span>
          <span>Dollars per mile</span>
          <span />
        </div>
        {rows.map((row, idx) => (
          <div key={row.key} className="grid grid-cols-[1fr_1fr_32px] gap-2 items-center">
            <Input
              type="date"
              aria-label="Effective from"
              value={row.effectiveFrom}
              onChange={e => edit(rows.map(r => r.key === row.key ? { ...r, effectiveFrom: e.target.value } : r))}
              data-testid={`input-rate-date-${idx}`}
            />
            <Input
              type="number" min={0} step={0.005}
              aria-label="Dollars per mile"
              value={row.rate}
              onChange={e => edit(rows.map(r => r.key === row.key ? { ...r, rate: e.target.value } : r))}
              data-testid={`input-rate-${idx}`}
            />
            <button
              type="button"
              className="p-1.5 rounded text-muted-foreground hover:text-destructive disabled:opacity-30"
              onClick={() => setDeleting(row)}
              disabled={rows.length === 1}
              title="Delete rate"
              data-testid={`button-delete-rate-${idx}`}
            >
              <Trash2 className="w-4 h-4" />
            </button>
          </div>
        ))}
        <Button
          type="button" variant="outline" size="sm" className="gap-1.5"
          onClick={() => edit([...rows, { key: nextKey++, effectiveFrom: "", rate: "" }])}
          data-testid="button-add-rate"
        >
          <Plus className="w-3.5 h-3.5" /> Add Rate
        </Button>
      </div>

      <div className="mt-4 flex items-center gap-3">
        <Button
          size="sm"
          onClick={() => save.mutate()}
          disabled={!ready || !dirty || !result.ok || save.isPending}
          data-testid="button-save-rates"
        >
          {save.isPending ? "Saving…" : "Save Rates"}
        </Button>
        {dirty && (
          <span className={`text-xs ${result.ok ? "text-muted-foreground" : "text-destructive"}`} data-testid="text-rate-status">
            {result.ok ? "Unsaved changes" : result.error}
          </span>
        )}
      </div>

      <AlertDialog open={deleting !== null} onOpenChange={open => { if (!open) setDeleting(null); }}>
        <AlertDialogContent className="max-h-[calc(100vh-2rem)] overflow-y-auto">
          <AlertDialogHeader>
            <AlertDialogTitle>Delete this mileage rate?</AlertDialogTitle>
            <AlertDialogDescription>
              {deleting?.effectiveFrom || "This new entry"}{deleting?.rate ? ` at $${deleting.rate} per mile` : ""} will
              be removed when you save. Mileage already entered will not change.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => { edit(rows.filter(r => r.key !== deleting?.key)); setDeleting(null); }}
              data-testid="button-confirm-delete-rate"
            >
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </Card>
  );
}
