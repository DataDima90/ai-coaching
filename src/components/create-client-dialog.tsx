'use client';

import { useState } from 'react';
import { ClientWithBerater } from '@/types/client';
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

interface CreateClientDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onClientCreated: (client: ClientWithBerater) => void;
}

export function CreateClientDialog({
  open,
  onOpenChange,
  onClientCreated,
}: CreateClientDialogProps) {
  const [name, setName] = useState('');
  const [industry, setIndustry] = useState('');
  const [contactName, setContactName] = useState('');
  const [contactRole, setContactRole] = useState('');
  const [contactEmail, setContactEmail] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    // Validate inputs
    const trimmedName = name.trim();
    const trimmedIndustry = industry.trim();
    const trimmedContactName = contactName.trim();
    const trimmedContactRole = contactRole.trim();
    const trimmedContactEmail = contactEmail.trim();

    if (!trimmedName) {
      setError('Unternehmensname ist erforderlich');
      return;
    }
    if (!trimmedIndustry) {
      setError('Branche ist erforderlich');
      return;
    }
    if (!trimmedContactName) {
      setError('Ansprechpartner Name ist erforderlich');
      return;
    }
    if (!trimmedContactRole) {
      setError('Ansprechpartner Rolle ist erforderlich');
      return;
    }
    if (!trimmedContactEmail || !trimmedContactEmail.includes('@')) {
      setError('Gueltige E-Mail des Ansprechpartners erforderlich');
      return;
    }

    setSubmitting(true);

    try {
      const response = await fetch('/api/clients', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: trimmedName,
          industry: trimmedIndustry,
          primaryContact: {
            name: trimmedContactName,
            role: trimmedContactRole,
            email: trimmedContactEmail,
          },
        }),
      });

      if (!response.ok) {
        const data = await response.json().catch(() => ({}));
        throw new Error(data.error || 'Kundenprojekt konnte nicht erstellt werden');
      }

      const newClient = await response.json();
      onClientCreated(newClient);

      // Reset form
      setName('');
      setIndustry('');
      setContactName('');
      setContactRole('');
      setContactEmail('');
      setError(null);
      onOpenChange(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Kundenprojekt konnte nicht erstellt werden');
    } finally {
      setSubmitting(false);
    }
  };

  const handleOpenChange = (isOpen: boolean) => {
    if (!isOpen) {
      // Reset form when closing
      setName('');
      setIndustry('');
      setContactName('');
      setContactRole('');
      setContactEmail('');
      setError(null);
    }
    onOpenChange(isOpen);
  };

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Neues Kundenprojekt</DialogTitle>
          <DialogDescription>
            Lege ein neues Kundenprojekt an, um mit der AI-gestuetzten Use-Case-Analyse zu beginnen.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit}>
          <div className="space-y-4">
            {/* Company Info */}
            <div className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="name">Unternehmensname *</Label>
                <Input
                  id="name"
                  placeholder="z.B. Siemens AG"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  disabled={submitting}
                  required
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="industry">Branche *</Label>
                <Input
                  id="industry"
                  placeholder="z.B. Fertigung, Gesundheit, Finanzen"
                  value={industry}
                  onChange={(e) => setIndustry(e.target.value)}
                  disabled={submitting}
                  required
                />
              </div>
            </div>

            {/* Divider */}
            <div className="border-t border-border pt-4">
              <p className="text-sm font-medium text-muted-foreground mb-3">Ansprechpartner</p>
            </div>

            {/* Contact Info */}
            <div className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="contactName">Name *</Label>
                <Input
                  id="contactName"
                  placeholder="z.B. Max Mustermann"
                  value={contactName}
                  onChange={(e) => setContactName(e.target.value)}
                  disabled={submitting}
                  required
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="contactRole">Rolle *</Label>
                <Input
                  id="contactRole"
                  placeholder="z.B. Head of IT, CTO, Projektleiter"
                  value={contactRole}
                  onChange={(e) => setContactRole(e.target.value)}
                  disabled={submitting}
                  required
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="contactEmail">E-Mail *</Label>
                <Input
                  id="contactEmail"
                  type="email"
                  placeholder="max.mustermann@firma.de"
                  value={contactEmail}
                  onChange={(e) => setContactEmail(e.target.value)}
                  disabled={submitting}
                  required
                />
              </div>
            </div>

            {error && (
              <div className="text-sm text-destructive bg-destructive/10 px-3 py-2 rounded-lg">
                {error}
              </div>
            )}
          </div>

          <DialogFooter className="mt-6">
            <Button type="button" variant="outline" onClick={() => handleOpenChange(false)} disabled={submitting}>
              Abbrechen
            </Button>
            <Button type="submit" disabled={submitting}>
              {submitting ? 'Wird erstellt...' : 'Kundenprojekt anlegen'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
