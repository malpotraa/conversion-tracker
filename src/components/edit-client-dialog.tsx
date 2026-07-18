"use client";

import { useEffect, useState } from "react";
import { toast } from "sonner";
import { api, ApiError } from "@/lib/client-api";
import { CLIENT_TYPES } from "@/lib/schemas";
import type { ClientDetail } from "@/lib/types";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Input, Label, Textarea } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Select } from "@/components/ui/select";
import { Spinner } from "@/components/ui/bits";

export function EditClientDialog({
  open,
  onOpenChange,
  client,
  onSaved,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  client: ClientDetail;
  onSaved: () => void;
}) {
  const [name, setName] = useState(client.name);
  const [clientType, setClientType] = useState(client.clientType);
  const [accountLead, setAccountLead] = useState(client.accountLead);
  const [website, setWebsite] = useState(client.website ?? "");
  const [domains, setDomains] = useState(client.secondaryDomains.join(", "));
  const [notes, setNotes] = useState(client.notes ?? "");
  const [serverSideStatus, setServerSideStatus] = useState<string>(client.serverSideStatus);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (open) {
      setName(client.name);
      setClientType(client.clientType);
      setAccountLead(client.accountLead);
      setWebsite(client.website ?? "");
      setDomains(client.secondaryDomains.join(", "));
      setNotes(client.notes ?? "");
      setServerSideStatus(client.serverSideStatus);
    }
  }, [open, client]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await api(`/api/clients/${client.id}`, {
        method: "PATCH",
        body: JSON.stringify({
          name: name.trim(),
          clientType: clientType.trim(),
          accountLead: accountLead.trim(),
          website: website.trim() || null,
          secondaryDomains: domains
            .split(",")
            .map((d) => d.trim())
            .filter(Boolean),
          notes: notes.trim() || null,
          serverSideStatus,
        }),
      });
      toast.success("Client updated");
      onOpenChange(false);
      onSaved();
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Could not save changes.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent title="Edit client" wide>
        <form onSubmit={submit} className="space-y-4">
          <div>
            <Label htmlFor="ec-name">Client name</Label>
            <Input id="ec-name" value={name} onChange={(e) => setName(e.target.value)} />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label>Client type</Label>
              <Select
                value={clientType}
                onValueChange={setClientType}
                options={CLIENT_TYPES.map((t) => ({ value: t, label: t }))}
                placeholder="Select type"
                className="w-full"
              />
            </div>
            <div>
              <Label htmlFor="ec-lead">Account lead</Label>
              <Input id="ec-lead" value={accountLead} onChange={(e) => setAccountLead(e.target.value)} />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label htmlFor="ec-web">Website</Label>
              <Input id="ec-web" value={website} onChange={(e) => setWebsite(e.target.value)} placeholder="https://…" />
            </div>
            <div>
              <Label>Server-side tracking</Label>
              <Select
                value={serverSideStatus}
                onValueChange={setServerSideStatus}
                options={[
                  { value: "none", label: "Not used" },
                  { value: "pending", label: "Pending setup (data team)" },
                  { value: "setup", label: "Set up" },
                ]}
                className="w-full"
              />
            </div>
          </div>
          <div>
            <Label htmlFor="ec-domains">Secondary domains / squeeze pages</Label>
            <Input
              id="ec-domains"
              value={domains}
              onChange={(e) => setDomains(e.target.value)}
              placeholder="https://a.com, https://b.com"
            />
            <p className="mt-1 text-[11.5px] text-faint">Comma-separated.</p>
          </div>
          <div>
            <Label htmlFor="ec-notes">Notes</Label>
            <Textarea id="ec-notes" value={notes} onChange={(e) => setNotes(e.target.value)} />
          </div>
          <div className="flex justify-end gap-2 pt-1">
            <Button type="button" variant="ghost" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" disabled={saving}>
              {saving && <Spinner className="text-[#1a0d08]" />}
              Save changes
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
