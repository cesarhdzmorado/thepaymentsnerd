"use client";

import { useSearchParams, useRouter } from "next/navigation";
import { Suspense, useState } from "react";
import {
  ConfirmActivated,
  ConfirmForm,
  ConfirmInvalid,
  ConfirmLoading,
} from "@/components/confirm/ConfirmViews";

function ConfirmContent() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const token = searchParams.get("token");
  const alreadyConfirmed = searchParams.get("confirmed") === "1";

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [justConfirmed, setJustConfirmed] = useState(false);
  const isConfirmed = justConfirmed || alreadyConfirmed;

  const handleConfirm = async () => {
    if (!token) return;

    setLoading(true);
    setError(null);

    try {
      const response = await fetch(`/api/confirm?token=${encodeURIComponent(token)}`, {
        method: "POST",
      });

      if (response.ok) {
        setJustConfirmed(true);
        router.replace("/confirm?confirmed=1");
        return;
      }

      const data = await response.json().catch(() => ({}));
      setError(data.message || "Failed to confirm. Please try again.");
    } catch {
      setError("An error occurred. Please try again later.");
    } finally {
      setLoading(false);
    }
  };

  if (isConfirmed) {
    return <ConfirmActivated />;
  }

  if (!token) {
    return <ConfirmInvalid />;
  }

  return <ConfirmForm loading={loading} error={error} onConfirm={handleConfirm} />;
}

export default function ConfirmPage() {
  return (
    <Suspense fallback={<ConfirmLoading />}>
      <ConfirmContent />
    </Suspense>
  );
}
