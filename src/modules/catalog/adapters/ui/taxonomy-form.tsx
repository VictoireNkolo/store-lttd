"use client";

import { useActionState, type ReactNode } from "react";
import { Button } from "@/shared/ui/button";
import { FormMessage } from "@/shared/ui/form-message";
import type { TaxonomyEntity } from "../../application/taxonomy";
import { saveTaxonomyItemAction, type TaxonomyResult } from "../in/next/taxonomy-actions";

type TaxonomyFormProps = { entity: TaxonomyEntity; id?: string; submitLabel: string; children: ReactNode };

export function TaxonomyForm({ entity, id, submitLabel, children }: TaxonomyFormProps) {
  const [state, formAction, pending] = useActionState<TaxonomyResult, FormData>(saveTaxonomyItemAction, {});

  return (
    <form action={formAction} className="flex flex-col gap-4" noValidate>
      <input type="hidden" name="entity" value={entity} />
      {id ? <input type="hidden" name="id" value={id} /> : null}
      <fieldset disabled={pending} className="grid gap-4 md:grid-cols-2">
        {children}
      </fieldset>
      <div aria-live="polite">
        {state.error ? <FormMessage tone="error">{state.error}</FormMessage> : null}
        {state.ok ? <FormMessage tone="success">{state.ok}</FormMessage> : null}
      </div>
      <Button type="submit" variant="outline" disabled={pending} className="self-start">
        {submitLabel}
      </Button>
    </form>
  );
}
