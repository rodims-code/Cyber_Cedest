"use client";

import { useState, useCallback } from "react";
import { type Gradient } from "@/src/features/jetons/gradients";
import {
  JETON_GRADIENTS,
  GRADIENT_PAR_DEFAUT,
  valeurModeAlterne,
  estModeAlterne,
  idsModeAlterne,
} from "@/src/features/jetons/gradients";
import { Check, CheckCheck } from "lucide-react";
import { cn } from "@/lib/utils";

export interface GradientsSelectorProps {
  valeur: string;
  onChange: (valeur: string) => void;
  label?: string;
}

export function GradientsSelector({
  valeur,
  onChange,
  label = "Dégradé de fond",
}: GradientsSelectorProps) {
  const [mode, setMode] = useState<"simple" | "alterne">(
    estModeAlterne(valeur) ? "alterne" : "simple"
  );
  const [selectedIds, setSelectedIds] = useState<string[]>(
    estModeAlterne(valeur)
      ? idsModeAlterne(valeur)
      : [valeur || GRADIENT_PAR_DEFAUT]
  );

  const isSelected = useCallback(
    (id: string) => selectedIds.includes(id),
    [selectedIds]
  );

  const toggleId = useCallback(
    (id: string) => {
      if (mode === "simple") {
        setSelectedIds([id]);
        onChange(id);
        return;
      }
      const next = isSelected(id)
        ? selectedIds.filter((x) => x !== id)
        : [...selectedIds, id];
      if (next.length === 0) {
        setSelectedIds([id]);
        onChange(valeurModeAlterne([id]));
      } else {
        setSelectedIds(next);
        onChange(valeurModeAlterne(next));
      }
    },
    [mode, isSelected, selectedIds, onChange]
  );

  const setSimpleMode = useCallback(
    (id: string) => {
      setMode("simple");
      setSelectedIds([id]);
      onChange(id);
    },
    [onChange]
  );

  const setAlterneMode = useCallback(() => {
    setMode("alterne");
    const ids = selectedIds.length > 0 ? selectedIds : [GRADIENT_PAR_DEFAUT];
    onChange(valeurModeAlterne(ids));
  }, [selectedIds, onChange]);

  const valeurCourante =
    mode === "alterne" ? valeurModeAlterne(selectedIds) : selectedIds[0];

  return (
    <div className="space-y-3">
      <label className="text-sm font-medium leading-none">{label}</label>

      <div className="inline-flex gap-1 rounded-lg border border-input">
        <button
          type="button"
          role="switch"
          aria-checked={mode === "simple"}
          className={cn(
            "flex-1 rounded-md py-1.5 text-xs font-medium transition-colors",
            mode === "simple"
              ? "bg-primary text-primary-foreground shadow-sm"
              : "text-muted-foreground hover:bg-muted"
          )}
          onClick={() => setSimpleMode(selectedIds[0] ?? GRADIENT_PAR_DEFAUT)}
        >
          Unique
        </button>
        <button
          type="button"
          role="switch"
          aria-checked={mode === "alterne"}
          className={cn(
            "flex-1 rounded-md py-1.5 text-xs font-medium transition-colors",
            mode === "alterne"
              ? "bg-primary text-primary-foreground shadow-sm"
              : "text-muted-foreground hover:bg-muted"
          )}
          onClick={setAlterneMode}
        >
          Alterner
        </button>
      </div>

      <div className="grid grid-cols-6 gap-2">
        {JETON_GRADIENTS.map((gradient: Gradient) => {
          const selected = isSelected(gradient.id);
          return (
            <button
              key={gradient.id}
              type="button"
              onClick={() => toggleId(gradient.id)}
              className={cn(
                "aspect-square rounded-xl border-2 overflow-hidden cursor-pointer focus:outline-none transition-all",
                selected
                  ? "border-primary ring-1 ring-primary"
                  : "border-border hover:border-primary/50"
              )}
              title={gradient.nom}
              aria-pressed={selected}
            >
              <div
                className="h-full"
                style={{
                  background: `linear-gradient(135deg, ${gradient.from}, ${gradient.to})`,
                }}
              />
              {selected && (
                <div className="absolute right-1 top-1 flex size-4 items-center justify-center rounded-full bg-white shadow-sm">
                  {mode === "simple" ? (
                    <CheckCheck size={10} strokeWidth={2.5} />
                  ) : (
                    <Check size={10} strokeWidth={2.5} />
                  )}
                </div>
              )}
              <span className="absolute -bottom-6 left-1/2 -translate-x-1/2 text-[9px] leading-none opacity-0 group-hover:opacity-100 whitespace-nowrap">
                {gradient.nom}
              </span>
            </button>
          );
        })}
      </div>

      {mode === "alterne" && selectedIds.length > 1 && (
        <p className="text-xs text-muted-foreground leading-none">
          {selectedIds.length} dégradés en alternance
        </p>
      )}
      <input type="hidden" name="gradient" readOnly value={valeurCourante} />
    </div>
  );
}
