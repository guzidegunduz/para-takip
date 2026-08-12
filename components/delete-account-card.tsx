"use client";

import { useState } from "react";

import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { createClient } from "@/lib/supabase/client";

type DeleteAccountCardProps = {
  email: string;
};

export function DeleteAccountCard({
  email,
}: DeleteAccountCardProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [isDeleting, setIsDeleting] = useState(false);

  function closeDeleteArea() {
    setIsOpen(false);
    setPassword("");
    setError("");
  }

  async function handleDeleteAccount() {
    if (!password) {
      setError("Devam etmek için mevcut şifreni yazmalısın.");
      return;
    }

    const finalConfirmation = window.confirm(
      "Hesabın ve bütün finansal kayıtların kalıcı olarak silinecek. Bu işlem geri alınamaz. Devam etmek istiyor musun?",
    );

    if (!finalConfirmation) {
      return;
    }

    setError("");
    setIsDeleting(true);

    try {
      const supabase = createClient();

      const { error: passwordError } =
        await supabase.auth.signInWithPassword({
          email,
          password,
        });

      if (passwordError) {
        setError("Şifren doğrulanamadı. Şifreni kontrol et.");
        return;
      }

      const { error: deleteError } = await supabase.rpc(
        "delete_current_user",
      );

      if (deleteError) {
        setError(`Hesap silinemedi: ${deleteError.message}`);
        return;
      }

      await supabase.auth.signOut({
        scope: "local",
      });

      window.location.href = "/";
    } catch {
      setError(
        "Hesap silinirken beklenmeyen bir hata oluştu.",
      );
    } finally {
      setIsDeleting(false);
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Hesap yönetimi</CardTitle>

        <CardDescription>
          Kullanıcı hesabınla ilgili kalıcı işlemleri buradan
          yönetebilirsin.
        </CardDescription>
      </CardHeader>

      <CardContent className="space-y-4">
        {!isOpen ? (
          <>
            <Button
              type="button"
              variant="destructive"
              onClick={() => setIsOpen(true)}
            >
              Hesabımı sil
            </Button>

            <p className="text-sm leading-6 text-muted-foreground">
              Bu işlem hesabını ve hesabına bağlı bütün finansal
              kayıtları kalıcı olarak siler. İşlem geri alınamaz.
            </p>
          </>
        ) : (
          <div className="max-w-lg space-y-4 rounded-xl border border-red-500/30 p-5">
            <div className="space-y-2">
              <Label htmlFor="delete-account-password">
                Devam etmek için şifreni yaz
              </Label>

              <Input
                id="delete-account-password"
                type="password"
                value={password}
                onChange={(event) =>
                  setPassword(event.target.value)
                }
                autoComplete="current-password"
                placeholder="Mevcut şifren"
                disabled={isDeleting}
              />
            </div>

            {error && (
              <p className="text-sm text-red-600">
                {error}
              </p>
            )}

            <div className="flex flex-wrap gap-3">
              <Button
                type="button"
                variant="destructive"
                onClick={handleDeleteAccount}
                disabled={isDeleting || !password}
              >
                {isDeleting
                  ? "Hesap siliniyor..."
                  : "Silme işlemini onayla"}
              </Button>

              <Button
                type="button"
                variant="outline"
                onClick={closeDeleteArea}
                disabled={isDeleting}
              >
                Vazgeç
              </Button>
            </div>

            <p className="text-xs leading-5 text-red-600">
              Hesapların, işlemlerin, kategorilerin, bütçelerin,
              kuralların ve uygulama ayarların silinecektir.
              Devam etmeden önce işlemlerini CSV olarak
              indirebilirsin.
            </p>
          </div>
        )}
      </CardContent>
    </Card>
  );
}