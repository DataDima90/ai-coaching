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
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Button } from '@/components/ui/button';
import { Loader2, Copy, Check, Link } from 'lucide-react';

interface InviteDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSuccess: () => void;
}

export function InviteDialog({ open, onOpenChange, onSuccess }: InviteDialogProps) {
  const [email, setEmail] = useState('');
  const [name, setName] = useState('');
  const [role, setRole] = useState<'berater' | 'admin'>('berater');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [inviteLink, setInviteLink] = useState<string | null>(null);
  const [invitedName, setInvitedName] = useState<string>('');
  const [copied, setCopied] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const trimmedEmail = email.trim();
    const trimmedName = name.trim();

    if (!trimmedEmail || !trimmedEmail.includes('@')) {
      setError('Gültige E-Mail erforderlich');
      return;
    }
    if (!trimmedName || trimmedName.length < 2) {
      setError('Name erforderlich (mind. 2 Zeichen)');
      return;
    }

    setSubmitting(true);

    try {
      const response = await fetch('/api/admin/invite', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: trimmedEmail, name: trimmedName, role }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || 'Einladung fehlgeschlagen');
      }

      // Show the invite link
      setInviteLink(data.inviteLink);
      setInvitedName(trimmedName);
      onSuccess(); // Refresh the list
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Einladung fehlgeschlagen');
    } finally {
      setSubmitting(false);
    }
  };

  const handleCopy = async () => {
    if (inviteLink) {
      await navigator.clipboard.writeText(inviteLink);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  const handleClose = () => {
    setEmail('');
    setName('');
    setRole('berater');
    setError(null);
    setInviteLink(null);
    setInvitedName('');
    setCopied(false);
    onOpenChange(false);
  };

  const handleNewInvite = () => {
    setEmail('');
    setName('');
    setRole('berater');
    setError(null);
    setInviteLink(null);
    setInvitedName('');
    setCopied(false);
  };

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Team-Mitglied einladen</DialogTitle>
          <DialogDescription>
            {inviteLink
              ? `Einladung für ${invitedName} erstellt. Teile den Link.`
              : 'Erstelle eine Einladung für ein neues Team-Mitglied.'}
          </DialogDescription>
        </DialogHeader>

        {inviteLink ? (
          // Success state with invite link
          <div className="space-y-4">
            <div className="flex items-center gap-2 p-3 bg-green-500/10 rounded-lg">
              <Check className="w-5 h-5 text-green-500 shrink-0" />
              <p className="text-sm font-medium text-green-700 dark:text-green-400">
                Einladung erfolgreich erstellt!
              </p>
            </div>

            <div className="space-y-2">
              <Label>Einladungslink</Label>
              <div className="flex gap-2">
                <Input
                  value={inviteLink}
                  readOnly
                  className="font-mono text-xs"
                />
                <Button
                  type="button"
                  variant="outline"
                  size="icon"
                  onClick={handleCopy}
                  className="shrink-0"
                >
                  {copied ? (
                    <Check className="w-4 h-4 text-green-500" />
                  ) : (
                    <Copy className="w-4 h-4" />
                  )}
                </Button>
              </div>
              <p className="text-xs text-muted-foreground">
                Sende diesen Link an {invitedName}. Er kann damit sein Passwort setzen.
              </p>
            </div>

            <DialogFooter className="gap-2 sm:gap-0">
              <Button type="button" variant="outline" onClick={handleNewInvite}>
                Weitere Person einladen
              </Button>
              <Button type="button" onClick={handleClose}>
                Fertig
              </Button>
            </DialogFooter>
          </div>
        ) : (
          // Form state
          <form onSubmit={handleSubmit}>
            <div className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="invite-email">E-Mail *</Label>
                <Input
                  id="invite-email"
                  type="email"
                  placeholder="max.mustermann@2bahead.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  disabled={submitting}
                  required
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="invite-name">Name *</Label>
                <Input
                  id="invite-name"
                  type="text"
                  placeholder="Max Mustermann"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  disabled={submitting}
                  required
                />
              </div>

              <div className="space-y-2">
                <Label>Berechtigung *</Label>
                <div className="flex gap-3">
                  <button
                    type="button"
                    onClick={() => setRole('berater')}
                    disabled={submitting}
                    className={`flex-1 px-4 py-2 rounded-lg border text-sm font-medium transition-colors ${
                      role === 'berater'
                        ? 'border-primary bg-primary/10 text-primary'
                        : 'border-border hover:border-primary/50'
                    }`}
                  >
                    Standard
                  </button>
                  <button
                    type="button"
                    onClick={() => setRole('admin')}
                    disabled={submitting}
                    className={`flex-1 px-4 py-2 rounded-lg border text-sm font-medium transition-colors ${
                      role === 'admin'
                        ? 'border-primary bg-primary/10 text-primary'
                        : 'border-border hover:border-primary/50'
                    }`}
                  >
                    Admin
                  </button>
                </div>
                <p className="text-xs text-muted-foreground">
                  Standard: Kann Kundenprojekte bearbeiten. Admin: Kann zusätzlich das Team verwalten.
                </p>
              </div>

              {error && (
                <div className="text-sm text-destructive bg-destructive/10 px-3 py-2 rounded-lg">
                  {error}
                </div>
              )}
            </div>

            <DialogFooter className="mt-6">
              <Button type="button" variant="outline" onClick={handleClose} disabled={submitting}>
                Abbrechen
              </Button>
              <Button type="submit" disabled={submitting}>
                {submitting ? (
                  <>
                    <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                    Wird erstellt...
                  </>
                ) : (
                  <>
                    <Link className="w-4 h-4 mr-2" />
                    Einladung erstellen
                  </>
                )}
              </Button>
            </DialogFooter>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}
