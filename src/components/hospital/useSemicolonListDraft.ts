import { useEffect, useRef, useState } from "react";

export function parseSemicolonList(raw: string): string[] {
  return raw
    .split(";")
    .map((item) => item.trim())
    .filter(Boolean);
}

/**
 * Keeps a free-typing string draft for semicolon-delimited clinical fields
 * (e.g., HF/social, pendings, conduct) so trailing spaces and ";" are preserved
 * while typing, syncing cleanly on bed change or external AI/state updates.
 */
export function useSemicolonListDraft(
  scopeId: string,
  items: string[],
  onCommit: (nextItems: string[]) => void,
) {
  const externalKey = items.join("\u001f");
  const [draft, setDraft] = useState<string>(() => items.join("; "));
  const prevScopeRef = useRef<string>(scopeId);
  const lastEmittedKeyRef = useRef<string>(externalKey);

  useEffect(() => {
    const scopeChanged = prevScopeRef.current !== scopeId;
    if (scopeChanged || externalKey !== lastEmittedKeyRef.current) {
      prevScopeRef.current = scopeId;
      lastEmittedKeyRef.current = externalKey;
      setDraft(items.join("; "));
    }
  }, [scopeId, externalKey, items]);

  const handleChange = (nextRaw: string) => {
    setDraft(nextRaw);
    const parsed = parseSemicolonList(nextRaw);
    const parsedKey = parsed.join("\u001f");
    if (parsedKey !== lastEmittedKeyRef.current) {
      lastEmittedKeyRef.current = parsedKey;
      onCommit(parsed);
    }
  };

  const handleBlur = () => {
    const parsed = parseSemicolonList(draft);
    const parsedKey = parsed.join("\u001f");
    setDraft(parsed.join("; "));
    if (parsedKey !== lastEmittedKeyRef.current) {
      lastEmittedKeyRef.current = parsedKey;
      onCommit(parsed);
    }
  };

  return { draft, handleChange, handleBlur };
}
