"use client";

import { useSearchParams, useRouter } from "next/navigation";
import { Suspense, useState } from "react";
import {
  UnsubscribeForm,
  UnsubscribeInvalid,
  UnsubscribeLoading,
  UnsubscribeSuccess,
} from "@/components/unsubscribe/UnsubscribeViews";

function UnsubscribeContent() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const token = searchParams.get("token");
  const isConfirmed = searchParams.get("confirmed") === "1";

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);
  const [reason, setReason] = useState<string>("");
  const [feedback, setFeedback] = useState<string>("");
  const isSuccess = success || isConfirmed;

  const handleUnsubscribe = async () => {
    if (!token) {
      setError("Invalid unsubscribe link");
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const response = await fetch(`/api/unsubscribe?token=${encodeURIComponent(token)}`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          reason: reason || undefined,
          feedback: feedback || undefined,
        }),
      });

      if (response.ok) {
        setSuccess(true);
        router.replace("/unsubscribe?confirmed=1");
      } else {
        const data = await response.json();
        setError(data.error || "Failed to unsubscribe. Please try again.");
      }
    } catch {
      setError("An error occurred. Please try again later.");
    } finally {
      setLoading(false);
    }
  };

  if (!token && !isSuccess) {
    return <UnsubscribeInvalid />;
  }

  if (isSuccess) {
    return <UnsubscribeSuccess />;
  }

  return (
    <UnsubscribeForm
      loading={loading}
      error={error}
      reason={reason}
      feedback={feedback}
      onReason={setReason}
      onFeedback={setFeedback}
      onUnsubscribe={handleUnsubscribe}
    />
  );
}

export default function UnsubscribePage() {
  return (
    <Suspense fallback={<UnsubscribeLoading />}>
      <UnsubscribeContent />
    </Suspense>
  );
}
