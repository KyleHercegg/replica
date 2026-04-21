// Replica.server.d.ts
// Typings for MAD STUDIO Replica (SERVER-SIDE Luau module)
// Works with roblox-ts. Import with:
//   import Replica = require("path/to/Replica");  // Luau file, this .d.ts sits next to it
//
// You can strongly type:
//  - TData              → the shape of `replica.Data`
//  - TWriteArgs         → map of WriteLib function names → argument tuples
//  - TClientEventArgs   → args you send to clients (FireClient / FireAllClients)
//  - TServerEventArgs   → args clients send to the server (captured by OnServerEvent)

// Alias the Roblox global `Instance` so it isn't shadowed by the
// namespace-local `Replica.Instance` interface below.
type RobloxInstance = Instance;

// Export assignment: value returned by the Luau module
declare const Replica: Replica.ServerModule;
export = Replica;

declare namespace Replica {
	//
	// ──────────────────────────────────────────────────────────────────────────────
	// Utilities
	// ──────────────────────────────────────────────────────────────────────────────
	export interface RBXLikeConnection {
		Disconnect(): void;
		IsConnected?: boolean;
	}

	export type SignalHandler<T extends any[] = []> = (...args: T) => void;

	export interface SimpleSignal<T extends any[] = []> {
		Connect(handler: SignalHandler<T>): RBXLikeConnection;
		Wait(): LuaTuple<T>;
	}

	export type ReplicaPath = ReadonlyArray<string | number>;

	export interface Maid {
		IsActive(): boolean;
		Unlock(lock: unknown): void;
		Cleanup(): void;
	}

	export type AnyTable = Record<string | number, unknown>;
	export type Elem<T> = T extends readonly (infer E)[] ? E : T extends (infer E)[] ? E : never;
	export type WriteArgMap = Record<string, unknown[]>;

	// Helper to narrow path keys
	export type KeyOf<T> = keyof T & (string | number);

	//
	// ──────────────────────────────────────────────────────────────────────────────
	export interface ReplicaToken {
		readonly Name: string;
	}

	//
	// ──────────────────────────────────────────────────────────────────────────────
	// Server Replica instance (generic)
	// ──────────────────────────────────────────────────────────────────────────────
	export interface Instance<
		TData = AnyTable,
		TWriteArgs extends WriteArgMap = Record<string, unknown[]>,
		TClientEventArgs extends unknown[] = unknown[],
		TServerEventArgs extends unknown[] = unknown[],
	> {
		/** Secondary identifiers (immutable after creation). */
		readonly Tags: Readonly<Record<string, unknown>>;
		/** Replicated state table (server owns writes). */
		readonly Data: TData;

		readonly Id: number;
		readonly Token: string;

		readonly Parent?: Instance<any, any, any, any>;
		readonly Children: ReadonlySet<Instance<any, any, any, any>>;

		/** Present when bound; cleared on destroy. */
		BoundInstance?: RobloxInstance;

		/** Fired when a subscribed client calls :FireServer / :UFireServer on the *client* replica. */
		OnServerEvent: SimpleSignal<[player: Player, ...args: TServerEventArgs]>;

		Maid: Maid;

		// --- Mutations (replicated to subscribed clients) --------------------------

		// SET (1-level)
		Set<K1 extends KeyOf<TData>>(path: readonly [K1], value: TData[K1]): void;
		// SET (2-level)
		Set<K1 extends KeyOf<TData>, K2 extends KeyOf<TData[K1]>>(path: readonly [K1, K2], value: TData[K1][K2]): void;
		// SET (fallback)
		Set(path: ReplicaPath, value: unknown): void;

		// SET VALUES (1-level) – merges fields at object path
		SetValues<K1 extends KeyOf<TData>>(path: readonly [K1], values: Partial<TData[K1]>): void;
		// SET VALUES (2-level)
		SetValues<K1 extends KeyOf<TData>, K2 extends KeyOf<TData[K1]>>(
			path: readonly [K1, K2],
			values: Partial<TData[K1][K2]>,
		): void;
		// SET VALUES (fallback)
		SetValues(path: ReplicaPath, values: Record<string, unknown>): void;

		// TABLE INSERT (1-level array)
		TableInsert<K1 extends KeyOf<TData>>(path: readonly [K1], value: Elem<TData[K1]>, index?: number): number;
		// TABLE INSERT (2-level array)
		TableInsert<K1 extends KeyOf<TData>, K2 extends KeyOf<TData[K1]>>(
			path: readonly [K1, K2],
			value: Elem<TData[K1][K2]>,
			index?: number,
		): number;
		// TABLE INSERT (fallback)
		TableInsert(path: ReplicaPath, value: unknown, index?: number): number;

		// TABLE REMOVE (1-level array)
		TableRemove<K1 extends KeyOf<TData>>(path: readonly [K1], index: number): Elem<TData[K1]>;
		// TABLE REMOVE (2-level array)
		TableRemove<K1 extends KeyOf<TData>, K2 extends KeyOf<TData[K1]>>(
			path: readonly [K1, K2],
			index: number,
		): Elem<TData[K1][K2]>;
		// TABLE REMOVE (fallback)
		TableRemove(path: ReplicaPath, index: number): unknown;

		/** Run a WriteLib function locally and replicate invocation to clients. */
		Write<K extends keyof TWriteArgs & string>(functionName: K, ...args: TWriteArgs[K]): unknown;

		// --- Server → client signals ---------------------------------------------
		FireClient(player: Player, ...args: TClientEventArgs): void;
		FireAllClients(...args: TClientEventArgs): void;
		UFireClient(player: Player, ...args: TClientEventArgs): void;
		UFireAllClients(...args: TClientEventArgs): void;

		// --- Hierarchy / binding / subscription control --------------------------
		SetParent(newParent: Instance<any, any, any, any>): void;
		BindToInstance(instance: RobloxInstance): void;

		/** Subscribe *all* ready players now and in the future. Locks Subscribe/Unsubscribe. */
		Replicate(): void;
		/** Clear all previous subscription settings and destroy on clients. */
		DontReplicate(): void;

		/** Selective subscriptions (only valid before Replicate()). */
		Subscribe(player: Player): void;
		Unsubscribe(player: Player): void;

		Identify(): string;
		IsActive(): boolean;
		Destroy(): void;
	}

	//
	// ──────────────────────────────────────────────────────────────────────────────
	// Module surface (server)
	// ──────────────────────────────────────────────────────────────────────────────
	export interface ServerModule {
		/** Set of players that finished initial replication handshake. */
		readonly ReadyPlayers: ReadonlySet<Player>;

		/** Fires when a player becomes ready for replication. */
		readonly NewReadyPlayer: SimpleSignal<[player: Player]>;

		/** Fires when a ready player is being removed (leaving). */
		readonly RemovingReadyPlayer: SimpleSignal<[player: Player]>;

		/** Create or fetch a unique token object for a given name. */
		Token: (name: string) => ReplicaToken;

		/**
		 * Create a new server Replica.
		 * Tags and Data default to empty objects. WriteLib must be a ModuleScript in ReplicatedStorage.
		 *
		 * Generics:
		 *  - TData            : Data shape stored in `replica.Data`
		 *  - TWriteArgs       : { FnName: [arg1, arg2? ...] }
		 *  - TClientEventArgs : server→client signal args (FireClient/All)
		 *  - TServerEventArgs : client→server signal args (OnServerEvent)
		 */
		new <
			TData = AnyTable,
			TWriteArgs extends WriteArgMap = Record<string, unknown[]>,
			TClientEventArgs extends unknown[] = unknown[],
			TServerEventArgs extends unknown[] = unknown[],
		>(params: {
			Token: ReplicaToken;
			Tags?: Readonly<Record<string, unknown>>;
			Data?: TData;
			WriteLib?: ModuleScript;
		}): Instance<TData, TWriteArgs, TClientEventArgs, TServerEventArgs>;

		/** Lookup by id (supply generics if you know the shape). */
		FromId<
			TData = AnyTable,
			TWriteArgs extends WriteArgMap = Record<string, unknown[]>,
			TClientEventArgs extends unknown[] = unknown[],
			TServerEventArgs extends unknown[] = unknown[],
		>(
			id: number,
		): Instance<TData, TWriteArgs, TClientEventArgs, TServerEventArgs> | undefined;
	}
}
