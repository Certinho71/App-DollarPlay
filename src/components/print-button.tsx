"use client";

import { PrinterIcon } from "@phosphor-icons/react";
import { Button } from "./ui";

export function PrintButton() {
  return (
    <Button tone="secondary" onClick={() => window.print()}>
      <PrinterIcon size={20} weight="bold" aria-hidden="true" />
      Imprimir ou salvar
    </Button>
  );
}
