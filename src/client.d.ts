// Replica.d.ts
//
// ──────────────────────────────────────────────────────────────────────────────
// How to use Luau with roblox-ts (quick reminder)
// - Put your existing Luau file in src (e.g., src/Replica.lua). roblox-ts copies
//   non-.ts/.tsx files to out/ and syncs them via Rojo.
// - Create a sibling type declaration file (same name, but .d.ts), e.g. src/Replica.d.ts.
// - If your Luau file is named init.lua, name the typings file index.d.ts.
// - Model a "module return" using an export assignment:
//
//     interface Module { /* ... */ }
//     declare const Module: Module;
//     export = Module;
//
// - Then in TS:
//     import Replica from "path/to/Replica";
//     // use Replica...
// ──────────────────────────────────────────────────────────────────────────────

/** Minimal signal types matching the API used by Replica.lua */
interface SignalConnection {
	Disconnect(): void;
	/** Some signal libs expose this; safe as optional */
	readonly IsConnected?: boolean;
}
interface Signal<TArgs extends unknown[] = []> {
	Connect(listener: (...args: TArgs) => void): SignalConnection;
	Fire(...args: TArgs): void;
	Wait(): TArgs;
}

/** Helper aliases */
type Path = Array<string | number>;
type AnyTable = Record<string | number, unknown>;

/** Change event "action" union as described in docs/comments */
type ReplicaChangeAction = "Set" | "SetValues" | "TableInsert" | "TableRemove";

/** Public Replica instance surface (client) */
interface Replica {
	/** Secondary identifiers */
	readonly Tags: AnyTable;
	/** Replicated data table (read-only client-side; writes happen via server/WriteLib) */
	readonly Data: AnyTable;

	/** Unique numeric id for this replica */
	readonly Id: number;
	/** Primary token/name for grouping & lookup */
	readonly Token: string;

	/** Tree relationships (Parent may be absent; Children viewed as a set client-side) */
	readonly Parent?: Replica;
	readonly Children: ReadonlySet<Replica>;

	/** Instance bound via CollectionService; may be cleared on destroy */
	readonly BoundInstance?: Instance;

	/** Per-replica client signal from server → client */
	readonly OnClientEvent: Signal<unknown[]>;

	// ── Event subscriptions over replica mutations ─────────────────────────────
	/**
	 * Subscribe to a specific value set at path (only for :Set(); For :SetValues use :OnChange()).
	 * Listener is called after Replica.Data is mutated.
	 */
	OnSet(path: Path, listener: (newValue: unknown, oldValue: unknown) => void): SignalConnection;

	/** Subscribe to calls made through WriteLib functions by name. */
	OnWrite(functionName: string, listener: (...args: unknown[]) => void): SignalConnection;

	/** Subscribe to any change on this replica (Set, SetValues, TableInsert, TableRemove). */
	OnChange(
		listener: (action: ReplicaChangeAction, path: Path, param1: unknown, param2?: unknown) => void,
	): SignalConnection;

	/** Find a direct child by token, if present. */
	GetChild(token: string): Replica | undefined;

	/** Fire a reliable signal to server listeners for this replica (must be subscribed). */
	FireServer(...args: unknown[]): void;

	/** Fire an unreliable (UDP-like) signal to server listeners for this replica. */
	UFireServer(...args: unknown[]): void;

	/** Debug string with id, token, and tags. */
	Identify(): string;

	/** True if still active (via Maid). */
	IsActive(): boolean;
}

/** The Replica module table (what the Luau module returns) */
interface ReplicaModule {
	/** True after the initial dataset is received (client has called RequestData and got the first payload). */
	readonly IsReady: boolean;

	/** Fires when the initial dataset arrives on the client. */
	readonly OnLocalReady: Signal<[]>;

	/** Ask the server to start sending replica data to this client. Safe to call once on startup. */
	RequestData: () => void;

	/**
	 * Subscribe to creation/announcement of replicas that match the token.
	 * The listener is called for already existing replicas with the token (deferred),
	 * and for future ones as they are announced.
	 */
	OnNew: (token: string, listener: (replica: Replica) => void) => SignalConnection;

	/** Lookup a replica by numeric id if currently known to the client. */
	FromId(id: number): Replica | undefined;
}

/** Export-assigned module per roblox-ts convention for Luau modules. */
declare const Replica: ReplicaModule;
export = Replica;
