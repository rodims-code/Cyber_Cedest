"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";
import { activerCompte } from "@/features/formations/activation-action";
import Link from "next/link";
import { Mail, Lock, LogIn, Phone } from "lucide-react";

export default function ActiverPage() {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function submit(formData: FormData) {
    setError("");
    setLoading(true);
    try {
      const result = await activerCompte({
        telephone: String(formData.get("telephone") ?? "").trim(),
        code: String(formData.get("code") ?? "").trim(),
        password: String(formData.get("password") ?? ""),
        passwordConfirm: String(formData.get("passwordConfirm") ?? ""),
      });
      if (result.ok) {
        toast.success("Compte activé avec succès. Vous pouvez maintenant vous connecter.");
      } else {
        setError(result.error ?? "Numéro ou code incorrect.");
        toast.error(result.error ?? "Numéro ou code incorrect.");
      }
    } catch {
      setError("Une erreur est survenue.");
      toast.error("Une erreur est survenue.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen bg-background flex items-center justify-center p-6">
      <Card className="w-full max-w-md">
        <CardHeader className="text-center">
          <CardTitle className="text-2xl font-bold">Activer votre compte</CardTitle>
          <CardDescription>
            Choisissez votre mot de passe avec votre code d'activation.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {error && (
            <div className="rounded-lg bg-destructive/10 p-3 text-sm text-destructive">
              {error}
            </div>
          )}
          <form onSubmit={(e) => { e.preventDefault(); submit(new FormData(e.currentTarget)); }} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="telephone">Numéro de téléphone</Label>
              <div className="relative">
                <Phone className="absolute left-3 top-2.5 size-4 text-muted-foreground" />
                <Input
                  id="telephone"
                  name="telephone"
                  type="tel"
                  placeholder="0812345678"
                  required
                  className="pl-9"
                />
              </div>
              <p className="text-xs text-muted-foreground">
                Format RDC (ex. 0812345678).
              </p>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="code">Code d'activation</Label>
              <Input
                id="code"
                name="code"
                placeholder="XXXX-XXXX"
                required
                maxLength={9}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="password">Choisissez un mot de passe</Label>
              <Input
                id="password"
                name="password"
                type="password"
                placeholder="••••••••"
                required
                minLength={8}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="passwordConfirm">Confirmez le mot de passe</Label>
              <Input
                id="passwordConfirm"
                name="passwordConfirm"
                type="password"
                placeholder="••••••••"
                required
                minLength={8}
              />
            </div>
            <Button type="submit" disabled={loading} className="w-full">
              {loading ? "Activation…" : "Activer le compte"}
            </Button>
          </form>
        </CardContent>
        <CardFooter>
          <p className="text-xs text-center text-muted-foreground">
            Vous n'avez pas de code ? Adressez-vous au comptoir après votre
            paiement.{" "}
            <Link href="/login" className="font-medium">
              Déjà un compte ? Se connecter
            </Link>
          </p>
        </CardFooter>
      </Card>
    </div>
  );
}
