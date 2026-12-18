"use client";

import {
  AlertBanner,
  Button,
  EmptyState,
  Input,
  Label,
  LocalDateTime,
} from "@/components/ui";
import { toast } from "@/components/ui/toast";
import type { ApiKeySummary } from "@/lib/events/api-keys";
import { KeyRound } from "lucide-react";
import { useCallback, useState } from "react";
import { usePendingAction } from "@/lib/ui/use-pending-action";

type ApiKeysPanelProps = {
  calendarId: string;
  calendarName: string;
  /** Server-loaded keys for the first render; reloads after mutations. */
  initialKeys: ApiKeySummary[];
};

export function ApiKeysPanel({
  calendarId,
  calendarName,
  initialKeys,
}: ApiKeysPanelProps) {
  const { pendingKey, run } = usePendingAction();
  const [keys, setKeys] = useState<ApiKeySummary[]>(initialKeys);
  const [error, setError] = useState<string | null>(null);
  const [apiKeyName, setApiKeyName] = useState("");
  const [newPlaintextKey, setNewPlaintextKey] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);

  const loadKeys = useCallback(async () => {
    setError(null);
    try {
      const res = await fetch(`/api/calendars/${calendarId}/keys`);
      const data = (await res.json()) as { keys?: ApiKeySummary[]; error?: string };
      if (!res.ok) {
        throw new Error(data.error ?? "Failed to load API keys");
      }
      setKeys(data.keys ?? []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load API keys");
    }
  }, [calendarId]);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setCreating(true);
    try {
      const res = await fetch(`/api/calendars/${calendarId}/keys`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: apiKeyName.trim() }),
      });
      const data = (await res.json()) as {
        key?: ApiKeySummary & { plaintextKey: string };
        error?: string;
      };
      if (!res.ok) {
        throw new Error(data.error ?? "Failed to create API key");
      }
      setNewPlaintextKey(data.key?.plaintextKey ?? null);
      setApiKeyName("");
      toast("API key created — copy it now", { variant: "success" });
      await loadKeys();
    } catch (err) {
      toast(
        err instanceof Error ? err.message : "Failed to create API key",
        { variant: "error" },
      );
    } finally {
      setCreating(false);
    }
  }

  async function handleRevoke(key: ApiKeySummary) {
    if (!window.confirm(`Revoke API key “${key.name}”? It will stop working immediately.`)) {
      return;
    }
    await run(`revoke:${key.id}`, async () => {
      const res = await fetch(
        `/api/calendars/${calendarId}/keys/${key.id}`,
        { method: "PATCH" },
      );
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        toast(data.error ?? "Failed to revoke key", { variant: "error" });
        return;
      }
      toast("API key revoked", { variant: "success" });
      await loadKeys();
    });
  }

  async function handleDelete(key: ApiKeySummary) {
    if (!window.confirm(`Delete API key “${key.name}”? This cannot be undone.`)) {
      return;
    }
    await run(`delete:${key.id}`, async () => {
      const res = await fetch(
        `/api/calendars/${calendarId}/keys/${key.id}`,
        { method: "DELETE" },
      );
      if (!res.ok) {
        const data = (await res.json()) as { error?: string };
        toast(data.error ?? "Failed to delete key", { variant: "error" });
        return;
      }
      toast("API key deleted", { variant: "success" });
      await loadKeys();
    });
  }

  const activeKeys = keys.filter((key) => !key.revokedAt);

  return (
    <div>
      <div className="mb-6">
        <h1 className="font-grotesk text-2xl font-semibold text-neutral-900">
          API keys
        </h1>
        <p className="mt-1 text-sm text-neutral-500">
          Programmatic access for {calendarName}. Keys are shown once at creation.
        </p>
      </div>

      {error ? (
        <AlertBanner variant="error" className="mb-4">
          {error}
        </AlertBanner>
      ) : null}

      {newPlaintextKey ? (
        <AlertBanner variant="info" className="mb-4">
          Copy your new key now — it will not be shown again:{" "}
          <code className="font-mono">{newPlaintextKey}</code>
        </AlertBanner>
      ) : null}

      <form
        onSubmit={handleCreate}
        className="mb-6 flex flex-wrap items-end gap-3 rounded-xl border border-neutral-100 bg-white p-4 shadow-s3"
      >
        <Label className="block min-w-[12rem] flex-1 space-y-1.5">
          Key name
          <Input
            value={apiKeyName}
            onChange={(e) => setApiKeyName(e.target.value)}
            required
            placeholder="Production webhook client"
          />
        </Label>
        <Button type="submit" disabled={creating}>
          {creating ? "Creating…" : "Create API key"}
        </Button>
      </form>

      {keys.length === 0 ? (
        <EmptyState
          icon={KeyRound}
          title="No API keys yet"
          description="Create a key to authenticate calendar API requests."
        />
      ) : (
        <div className="overflow-hidden rounded-xl border border-neutral-100 bg-white shadow-s3">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm lg:min-w-[48rem]">
              <thead className="border-b border-neutral-100 bg-neutral-25 text-xs font-semibold uppercase tracking-wide text-neutral-600">
                <tr>
                  <th className="px-4 py-3">Name</th>
                  <th className="hidden px-4 py-3 lg:table-cell">Created by</th>
                  <th className="hidden px-4 py-3 md:table-cell">Created</th>
                  <th className="hidden px-4 py-3 sm:table-cell">Last used</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3" />
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-100">
                {keys.map((key) => (
                  <tr key={key.id}>
                    <td className="px-4 py-3 font-medium text-neutral-900">
                      {key.name}
                      {/* Phones: last use folds under the name. */}
                      <span className="mt-0.5 block text-xs font-normal text-neutral-500 sm:hidden">
                        Last used <LocalDateTime value={key.lastUsedAt} emptyLabel="never" />
                      </span>
                    </td>
                    <td className="hidden px-4 py-3 text-neutral-600 lg:table-cell">
                      {key.createdBy
                        ? `${key.createdBy.name} (${key.createdBy.email})`
                        : "—"}
                    </td>
                    <td className="hidden px-4 py-3 text-neutral-600 md:table-cell">
                      <LocalDateTime value={key.createdAt} />
                    </td>
                    <td className="hidden px-4 py-3 text-neutral-600 sm:table-cell">
                      <LocalDateTime value={key.lastUsedAt} />
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={
                          key.revokedAt
                            ? "text-neutral-400"
                            : "text-emerald-700"
                        }
                      >
                        {key.revokedAt ? "Revoked" : "Active"}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="flex flex-wrap justify-end gap-2">
                        {!key.revokedAt ? (
                          <Button
                            type="button"
                            variant="secondary"
                            size="sm"
                            loading={pendingKey === `revoke:${key.id}`}
                            loadingLabel="Revoking…"
                            disabled={pendingKey !== null}
                            onClick={() => void handleRevoke(key)}
                          >
                            Revoke
                          </Button>
                        ) : null}
                        <Button
                          type="button"
                          variant="secondary"
                          size="sm"
                          loading={pendingKey === `delete:${key.id}`}
                          loadingLabel="Deleting…"
                          disabled={pendingKey !== null}
                          onClick={() => void handleDelete(key)}
                        >
                          Delete
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {activeKeys.length === 0 && keys.length > 0 ? (
            <p className="border-t border-neutral-100 px-4 py-3 text-sm text-neutral-500">
              All keys are revoked. Delete unused keys or create a new key to restore API access.
            </p>
          ) : null}
        </div>
      )}
    </div>
  );
}
