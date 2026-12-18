"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Toggle } from "@/components/ui/toggle";
import { toast } from "sonner";
import { creerFormation, modifierFormation } from "@/features/formations/actions";
import type { Formation } from "@/app/db/schema";
import { Plus } from "lucide-react";

export function FormationDialog() {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<Formation | null>(null);
  const [loading, setLoading] = useState(false);
  const [publiee, setPubliee] = useState<boolean>(true);
  const [serverError, setServerError] = useState<string | null>(null);

  const initialValues = editing ? {
    id: editing.id,
    slug: editing.slug,
    titre: editing.titre,
    description: editing.description,
    categorie: editing.categorie,
    niveau: editing.niveau,
    prerequis: editing.prerequis,
    duree_label: editing.duree_label,
    mode: editing.mode,
    programme: editing.programme,
    certificat: String(editing.certificat),
    prix_dollars: editing.prixCents !== null ? String(editing.prixCents / 100) : "",
    publiee: String(editing.publiee),
    ordre: String(editing.ordre),
  } : {
    id: undefined,
    slug: "",
    titre: "",
    description: "",
    categorie: "",
    niveau: "",
    prerequis: "",
    duree_label: "",
    mode: "presentiel",
    programme: "",
    certificat: "false",
    prix_dollars: "",
    publiee: "true",
    ordre: "0",
  };

  useEffect(() => {
    setPubliee(initialValues.publiee === "true");
    setServerError(null);
  }, [editing]);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLoading(true);
    setServerError(null);
    try {
      const formData = new FormData(event.currentTarget);
      const raw = {
        slug: String(formData.get("slug") ?? "").trim(),
        titre: String(formData.get("titre") ?? "").trim(),
        description: String(formData.get("description") ?? "").trim(),
        categorie: String(formData.get("categorie") ?? "").trim(),
        niveau: String(formData.get("niveau") ?? "").trim(),
        prerequis: String(formData.get("prerequis") ?? "").trim(),
        duree_label: String(formData.get("duree_label") ?? "").trim(),
        mode: String(formData.get("mode") ?? "presentiel"),
        programme: String(formData.get("programme") ?? "").trim(),
        certificat: formData.get("certificat") === "true",
        prix_dollars: String(formData.get("prix_dollars") ?? "").trim(),
        publiee: formData.get("publiee") === "true",
        ordre: Number(formData.get("ordre") ?? 0),
      };

      const result = editing
        ? await modifierFormation(editing.id, raw)
        : await creerFormation(raw);

      if (result.ok) {
        toast.success(result.message ?? "Enregistré.");
        setOpen(false);
        setEditing(null);
        setPubliee(true);
        setServerError(null);
        router.refresh();
      } else {
        setServerError(result.error ?? "Échec de l'enregistrement.");
        toast.error(result.error ?? "Échec de l'enregistrement.");
      }
    } catch {
      setServerError("Une erreur est survenue.");
      toast.error("Une erreur est survenue.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogTrigger>
          <Button variant="default">
            <Plus className="size-4 mr-2" />
            {editing ? "Modifier la formation" : "Nouvelle formation"}
          </Button>
        </DialogTrigger>
        <DialogContent className="max-h-[80vh] overflow-y-auto sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>
              {editing ? "Modifier la formation" : "Nouvelle formation"}
            </DialogTitle>
            <DialogDescription>
              Le prix saisi est en USD et stocké en centimes. Laissez le prix
              vide pour "Tarif sur demande".
            </DialogDescription>
          </DialogHeader>
          {serverError && (
            <div className="rounded-lg bg-destructive/10 p-3 text-sm text-destructive mb-4">
              {serverError}
            </div>
          )}
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label>Slug</Label>
                <Input
                  name="slug"
                  defaultValue={initialValues.slug}
                  placeholder="initiation-informatique"
                  required
                />
              </div>
              <div className="space-y-1.5">
                <Label>Titre</Label>
                <Input
                  name="titre"
                  defaultValue={initialValues.titre}
                  required
                />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label>Description</Label>
              <Textarea name="description" defaultValue={initialValues.description} rows={3} required />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label>Catégorie</Label>
                <Input name="categorie" defaultValue={initialValues.categorie} required />
              </div>
              <div className="space-y-1.5">
                <Label>Niveau</Label>
                <Input name="niveau" defaultValue={initialValues.niveau} required />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label>Prérequis</Label>
                <Input name="prerequis" defaultValue={initialValues.prerequis} required />
              </div>
              <div className="space-y-1.5">
                <Label>Durée</Label>
                <Input name="duree_label" defaultValue={initialValues.duree_label} required />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label>Mode</Label>
              <Select name="mode" defaultValue={initialValues.mode}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="presentiel">Présentiel</SelectItem>
                  <SelectItem value="en_ligne">En ligne</SelectItem>
                  <SelectItem value="les_deux">Les deux</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>Programme (un point par ligne)</Label>
              <Textarea name="programme" defaultValue={initialValues.programme} rows={4} required />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label>Prix (USD)</Label>
                <Input
                  name="prix_dollars"
                  type="text"
                  defaultValue={initialValues.prix_dollars}
                  placeholder="25 ou 25,50"
                />
              </div>
              <div className="space-y-1.5">
                <Label>Ordre d'affichage</Label>
                <Input
                  name="ordre"
                  type="number"
                  defaultValue={initialValues.ordre}
                  required
                />
              </div>
            </div>
            <div className="space-y-1.5">
              <div className="flex items-center gap-2">
                <Toggle
                  pressed={publiee}
                  onPressedChange={setPubliee}
                />
                <Label>Publiée (visible dans le catalogue public)</Label>
              </div>
              <input type="hidden" name="publiee" value={String(publiee)} />
              <input type="hidden" name="devise" value="USD" />
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setOpen(false)}>
                Annuler
              </Button>
              <Button type="submit" disabled={loading}>
                {loading ? "Enregistrement…" : "Enregistrer"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}
