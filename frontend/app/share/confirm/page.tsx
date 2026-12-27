
import { Suspense } from "react";
import ShareConfirmContent from "./content";

export default function ShareConfirmPage() {
  return (
    <Suspense fallback={<div>Loading shared Reel...</div>}>
      <ShareConfirmContent />
    </Suspense>
  );
}
