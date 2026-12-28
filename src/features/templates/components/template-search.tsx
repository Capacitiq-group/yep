"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";

import { Field } from "@/components/ui/field";
import { SearchInput } from "@/components/ui/search-input";
import { Spinner } from "@/components/ui/button";

/**
 * Template search — a real labelled search field that writes `?q=` to
 * the URL (debounced), so results are server-filtered, shareable and
 * survive refreshes. The category filter is preserved while typing.
 */

export function TemplateSearch({ basePath = "/app/templates" }: { basePath?: string }) {
  const router = useRouter();
  const searchParams = useSearchParams();

  const initialQuery = searchParams.get("q") ?? "";
  const [value, setValue] = useState(initialQuery);
  const [pending, startTransition] = useTransition();
  const debounceRef = useRef<number | null>(null);
  const lastPushed = useRef<string>(initialQuery);

  useEffect(() => {
    // Keep the field in sync when navigation changes the query
    // (e.g. clearing filters from an empty state).
    const urlQuery = searchParams.get("q") ?? "";
    if (urlQuery !== lastPushed.current) {
      lastPushed.current = urlQuery;
      setValue(urlQuery);
    }
  }, [searchParams]);

  useEffect(() => {
    return () => {
      if (debounceRef.current !== null) {
        window.clearTimeout(debounceRef.current);
      }
    };
  }, []);

  function push(query: string) {
    lastPushed.current = query;
    const params = new URLSearchParams(searchParams.toString());
    if (query) {
      params.set("q", query);
    } else {
      params.delete("q");
    }
    const search = params.toString();
    startTransition(() => {
      router.replace(search ? `${basePath}?${search}` : basePath, {
        scroll: false,
      });
    });
  }

  function handleChange(input: string) {
    setValue(input);
    if (debounceRef.current !== null) {
      window.clearTimeout(debounceRef.current);
    }
    debounceRef.current = window.setTimeout(() => push(input.trim()), 300);
  }

  return (
    <Field
      label="Search templates"
      htmlFor="template-search"
      className="w-full sm:max-w-md"
    >
      <SearchInput
        id="template-search"
        name="q"
        placeholder="Try “savings”, “exam”, “licence”…"
        value={value}
        onChange={(event) => handleChange(event.target.value)}
        onClear={() => handleChange("")}
        autoComplete="off"
        action={
          pending ? (
            <Spinner className="mx-2 text-ink-secondary" />
          ) : null
        }
      />
    </Field>
  );
}
