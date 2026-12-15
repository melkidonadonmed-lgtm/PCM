import { registerVaultLockCallback, VAULT_STATE_STORAGE_KEY } from "../lgpdConsentService";

export type VaultSessionStatus = "unconfigured" | "locked" | "unlocked" | "syncing" | "error";

export interface VaultPublicSnapshot {
  status: VaultSessionStatus;
  uid: string | null;
  lastSyncAt: number | null;
  lastError: string | null;
}

const VAULT_LOCK_CHANNEL = "prescmed-vault-lock";
const DEFAULT_IDLE_LOCK_MS = 15 * 60 * 1000;

class VaultSessionManager {
  private activeDek: CryptoKey | null = null;
  private activeUid: string | null = null;
  private status: VaultSessionStatus = "unconfigured";
  private lastSyncAt: number | null = null;
  private lastError: string | null = null;
  private idleTimer: ReturnType<typeof setTimeout> | null = null;
  private idleTimeoutMs = DEFAULT_IDLE_LOCK_MS;
  private listeners = new Set<(snapshot: VaultPublicSnapshot) => void>();
  private channel: BroadcastChannel | null = null;

  constructor() {
    registerVaultLockCallback(() => {
      this.lock("logout", true);
    });

    if (typeof BroadcastChannel !== "undefined") {
      try {
        this.channel = new BroadcastChannel(VAULT_LOCK_CHANNEL);
        this.channel.onmessage = (event) => {
          if (event?.data?.type === "lock") {
            this.lock(event.data.clearIdentity ? "logout" : "broadcast", false);
          }
        };
      } catch {
        this.channel = null;
      }
    }
  }

  private emit(): void {
    const snap = this.getSnapshot();
    this.listeners.forEach((cb) => {
      cb(snap);
    });
  }

  private resetIdleTimer(): void {
    if (this.idleTimer !== null) {
      clearTimeout(this.idleTimer);
      this.idleTimer = null;
    }
    if (!this.activeDek || typeof setTimeout === "undefined") return;
    this.idleTimer = setTimeout(() => {
      this.lock("idle");
    }, this.idleTimeoutMs);
  }

  getSnapshot(): VaultPublicSnapshot {
    return {
      status: this.status,
      uid: this.activeUid,
      lastSyncAt: this.lastSyncAt,
      lastError: this.lastError,
    };
  }

  subscribe(listener: (snapshot: VaultPublicSnapshot) => void): () => void {
    this.listeners.add(listener);
    listener(this.getSnapshot());
    return () => {
      this.listeners.delete(listener);
    };
  }

  getActiveKey(expectedUid: string): CryptoKey | null {
    if (!this.activeDek || this.activeUid !== expectedUid) {
      return null;
    }
    this.resetIdleTimer();
    return this.activeDek;
  }

  setUnconfigured(): void {
    this.activeDek = null;
    this.activeUid = null;
    this.lastSyncAt = null;
    this.status = "unconfigured";
    this.lastError = null;
    if (this.idleTimer !== null) {
      clearTimeout(this.idleTimer);
      this.idleTimer = null;
    }
    if (typeof localStorage !== "undefined") {
      localStorage.removeItem(VAULT_STATE_STORAGE_KEY);
    }
    this.emit();
  }

  setLockedState(uid: string | null): void {
    this.activeDek = null;
    this.activeUid = uid;
    this.status = "locked";
    this.lastError = null;
    if (this.idleTimer !== null) {
      clearTimeout(this.idleTimer);
      this.idleTimer = null;
    }
    this.emit();
  }

  unlockWithKey(uid: string, dek: CryptoKey): void {
    this.activeUid = uid;
    this.activeDek = dek;
    this.status = "unlocked";
    this.lastError = null;
    this.resetIdleTimer();
    this.emit();
  }

  setSyncing(isSyncing: boolean): void {
    if (!this.activeDek) return;
    this.status = isSyncing ? "syncing" : "unlocked";
    this.emit();
  }

  markSynced(timestamp: number = Date.now()): void {
    this.lastSyncAt = timestamp;
    this.lastError = null;
    if (this.activeDek) {
      this.status = "unlocked";
    }
    this.emit();
  }

  setError(message: string): void {
    this.lastError = message;
    this.status = this.activeDek ? "error" : "locked";
    this.emit();
  }

  setIdleTimeoutMs(ms: number): void {
    this.idleTimeoutMs = Math.max(60_000, ms);
    if (this.activeDek) {
      this.resetIdleTimer();
    }
  }

  lock(reason: "manual" | "idle" | "broadcast" | "logout" = "manual", broadcast = true): void {
    this.activeDek = null;
    if (reason === "logout") {
      this.activeUid = null;
      this.lastSyncAt = null;
      this.status = "unconfigured";
    } else {
      this.status = this.activeUid ? "locked" : "unconfigured";
    }
    this.lastError = null;
    if (this.idleTimer !== null) {
      clearTimeout(this.idleTimer);
      this.idleTimer = null;
    }
    if (broadcast && this.channel) {
      try {
        this.channel.postMessage({ type: "lock", clearIdentity: reason === "logout" });
      } catch {
        // Ignore closed BroadcastChannel
      }
    }
    this.emit();
  }
}

export const vaultSessionManager = new VaultSessionManager();
