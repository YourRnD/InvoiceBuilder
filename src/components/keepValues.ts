import { startTransition, type FormEvent } from "react";

/** Submits a form to an action without React's automatic reset, so typed values survive an error. */
export const keepValues = (action: (form: FormData) => void) => (event: FormEvent<HTMLFormElement>) => {
  event.preventDefault();
  const form = new FormData(event.currentTarget);
  startTransition(() => action(form));
};
