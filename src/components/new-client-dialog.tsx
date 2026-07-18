"use client";

import { useState } from "react";
import { toast } from "sonner";
import { api, ApiError } from "@/lib/client-api";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Input, Label, Textarea } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Select } from "@/components/ui/select";
import { Spinner } from "@/components/ui/bits";

export function NewClientDialog({
  open,
  onOpenChange,
  existingTypes,
  onCreated,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  existingTypes: string[];
  onCreated: () => void;
}) {
  const [name, setName] = useState("");
  const [clientType, setClientType] = useState("Lead Gen");
  const [accountLead, setAccountLead] = useState("");
  const [website, setWebsite] = useState("");
  const [notes, setNotes] = useState("");
  const [serverSideStatus, setServerSideStatus] = useState("none");
  const [saving, setSaving] = useState(false);

  const typeSuggestions = [...new Set(["Lead Gen", "E-commerce", "Hybrid", ...existingTypes])];

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !accountLead.trim()) {
      toast.warning("Name and account lead are required.");
      return;
    }
    setSaving(true);
    try {
      await api("/api/clients", {
        method: "POST",
        body: JSON.stringify({
          name: name.trim(),
          clientType: clientType.trim() || "Lead Gen",
          accountLead: accountLead.trim(),
          website: website.trim() || null,
          notes: notes.trim() || null,
          secondaryDomains: [],
          serverSideStatus,
        }),
      });
      toast.success(`${name.trim()} created`, { description: "Now add the platforms this client runs on." });
      setName("");
      setWebsite("");
      setNotes("");
      onOpenChange(false);
      onCreated();
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Could not create client.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent title="New client" description="Platforms and conversions come next — this is just the basics.">
        <form onSubmit={submit} className="space-y-4">
          <div>
            <Label htmlFor="nc-name">Client name</Label>
            <Input id="nc-name" autoFocus value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Abode Crafted Wood Furnishings" />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label htmlFor="nc-type">Client type</Label>
              <Input id="nc-type" list="nc-type-list" value={clientType} onChange={(e) => setClientType(e.target.value)} />
              <datalist id="nc-type-list">
                {typeSuggestions.map((t) => (
                  <option key={t} value={t} />
                ))}
              </datalist>
            </div>
            <div>
              <Label htmlFor="nc-lead">Account lead</Label>
              <Input id="nc-lead" value={accountLead} onChange={(e) => setAccountLead(e.target.value)} placeholder="e.g. Hannah" />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label htmlFor="nc-web">Website</Label>
              <Input id="nc-web" value={website} onChange={(e) => setWebsite(e.target.value)} placeholder="https://…" />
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
            <Label htmlFor="nc-notes">Notes</Label>
            <Textarea id="nc-notes" value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Secondary domains, squeeze pages, service agreement notes…" />
          </div>
          <div className="flex justify-end gap-2 pt-1">
            <Button type="button" variant="ghost" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" disabled={saving}>
              {saving && <Spinner className="text-[#1a0d08]" />}
              Create client
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
