'use client';

import { useState } from 'react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Loader2, AlertTriangle } from 'lucide-react';
import { Berater } from '@/types/berater';

interface DeleteBeraterDialogProps {
  berater: Berater | null;
  onOpenChange: (open: boolean) => void;
  onSuccess: () => void;
}

export function DeleteBeraterDialog({ berater, onOpenChange, onSuccess }: DeleteBeraterDialogProps) {
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleDelete = async () => {
    if (!berater) return;

    setError(null);
    setDeleting(true);

    try {
      const response = await fetch(`/api/admin/beraters/${berater.id}`, {
        method: 'DELETE',
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || 'Löschen fehlgeschlagen');
      }

      onSuccess();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Löschen fehlgeschlagen');
    } finally {
      setDeleting(false);
    }
  };

  const handleOpenChange = (open: boolean) => {
    if (!open) {
      setError(null);
    }
    onOpenChange(open);
  };

  return (
    <Dialog open={!!berater} onOpenChange={handleOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <AlertTriangle className="w-5 h-5 text-destructive" />
            Team-Mitglied löschen
          </DialogTitle>
          <DialogDescription>
            Bist du sicher, dass du dieses Team-Mitglied löschen möchtest? Diese Aktion kann nicht rückgängig gemacht werden.
          </DialogDescription>
        </DialogHeader>

        {berater && (
          <div className="py-4">
            <div className="bg-muted/50 rounded-lg p-4">
              <p className="font-medium">{berater.name}</p>
              <p className="text-sm text-muted-foreground">{berater.email}</p>
              <p className="text-xs text-muted-foreground mt-1">
                Berechtigung: {berater.role === 'admin' ? 'Admin' : 'Standard'}
              </p>
            </div>

            <p className="text-sm text-muted-foreground mt-4">
              Der Benutzer wird aus dem System entfernt. Zugewiesene Kundenprojekte werden freigegeben.
            </p>
          </div>
        )}

        {error && (
          <div className="text-sm text-destructive bg-destructive/10 px-3 py-2 rounded-lg">
            {error}
          </div>
        )}

        <DialogFooter>
          <Button
            type="button"
            variant="outline"
            onClick={() => handleOpenChange(false)}
            disabled={deleting}
          >
            Abbrechen
          </Button>
          <Button
            type="button"
            variant="destructive"
            onClick={handleDelete}
            disabled={deleting}
          >
            {deleting ? (
              <>
                <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                Wird gelöscht...
              </>
            ) : (
              'Endgültig löschen'
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
