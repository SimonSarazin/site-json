import { useState } from "react";
import { Plus } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { useCocolight } from "@/hooks/useCocolight";
import { useToast } from "@/hooks/use-toast";
import type { EntityTypes } from "@communecter/cocolight-api-client";

interface ClassifiedModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onCreated?: (entity: EntityTypes) => void;
}

function randomObjectId(): string {
  return Array.from(crypto.getRandomValues(new Uint8Array(12)))
    .map((v) => v.toString(16).padStart(2, "0"))
    .join("");
}

export default function ClassifiedModal({ open, onOpenChange, onCreated }: ClassifiedModalProps) {
  const { api, me } = useCocolight();
  const { toast } = useToast();
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [section, setSection] = useState<"need" | "offer">("offer");
  const [category, setCategory] = useState<"service" | "competence" | "material">("service");
  const [subtype, setSubtype] = useState("");
  const [tags, setTags] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const submit = async () => {
    if (!api || !me?.id) return;
    if (!name.trim() || !subtype.trim()) {
      toast({ title: "Information manquante", description: "Le titre et la catégorie sont requis.", variant: "destructive" });
      return;
    }

    setSubmitting(true);
    try {
      const result = await api.endpointApi.addClassified({
        id: randomObjectId(),
        collection: "classifieds",
        key: "classified",
        name: name.trim(),
        section,
        category,
        subtype: subtype.trim(),
        scope: "",
        description: description.trim() || undefined,
        tags: tags.split(",").map((tag) => tag.trim()).filter(Boolean),
        preferences: {
          isOpenData: true,
          isOpenEdition: false,
        },
      });
      toast({ title: "Annonce publiée", description: "Votre annonce a été envoyée." });
      onCreated?.(result);
      onOpenChange(false);
      setName("");
      setDescription("");
      setSubtype("");
      setTags("");
    } catch (error) {
      toast({
        title: "Publication impossible",
        description: error instanceof Error ? error.message : "Veuillez réessayer.",
        variant: "destructive",
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>Publier une annonce</DialogTitle>
          <DialogDescription>Proposez une offre ou une demande à la communauté HVA.</DialogDescription>
        </DialogHeader>
        <div className="grid gap-4 py-2">
          <label className="grid gap-1.5 text-sm font-medium">
            Titre
            <Input value={name} onChange={(event) => setName(event.target.value)} placeholder="Titre de l'annonce" />
          </label>
          <div className="grid gap-4 sm:grid-cols-3">
            <label className="grid gap-1.5 text-sm font-medium">
              Type
              <select className="h-10 rounded-md border border-input bg-background px-3" value={section} onChange={(event) => setSection(event.target.value as "need" | "offer")}>
                <option value="offer">Offre</option>
                <option value="need">Besoin</option>
              </select>
            </label>
            <label className="grid gap-1.5 text-sm font-medium">
              Rubrique
              <select className="h-10 rounded-md border border-input bg-background px-3" value={category} onChange={(event) => setCategory(event.target.value as "service" | "competence" | "material")}>
                <option value="service">Service</option>
                <option value="competence">Compétence</option>
                <option value="material">Matériel</option>
              </select>
            </label>
            <label className="grid gap-1.5 text-sm font-medium">
              Catégorie
              <Input value={subtype} onChange={(event) => setSubtype(event.target.value)} placeholder="Don, Emploi, Achat…" />
            </label>
          </div>
          <label className="grid gap-1.5 text-sm font-medium">
            Description
            <Textarea value={description} onChange={(event) => setDescription(event.target.value)} placeholder="Décrivez votre annonce" rows={5} />
          </label>
          <label className="grid gap-1.5 text-sm font-medium">
            Mots-clés
            <Input value={tags} onChange={(event) => setTags(event.target.value)} placeholder="Séparés par des virgules" />
          </label>
        </div>
        <DialogFooter>
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>Annuler</Button>
          <Button type="button" onClick={submit} disabled={submitting}>
            <Plus className="mr-2 h-4 w-4" />
            {submitting ? "Publication…" : "Publier"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
