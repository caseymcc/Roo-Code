import { randomUUID } from "node:crypto"

import type { MessagingService } from "./services/messaging.js"
import type { PersistenceService } from "./services/persistence.js"
import type { DiffService } from "./services/diff.js"
import type { TerminalService } from "./services/terminal.js"
import type { WorkspaceService } from "./services/workspace.js"
import type { Disposable } from "./types.js"

export type { MessagingEnvelope, MessagingService } from "./services/messaging.js"
export type { PersistenceNamespace } from "./services/persistence.js"
export type { DiffChangeType, DiffArtifact, DiffLine, DiffRequest } from "./services/diff.js"
export type {
	TerminalService,
	TerminalProcess,
	TerminalSummary,
	TerminalSpawnOptions,
	TerminalDataEvent,
	TerminalExitEvent,
} from "./services/terminal.js"
export type {
	WorkspaceService,
	WorkspaceDescription,
	WorkspaceReadDirectoryOptions,
	FileStat,
} from "./services/workspace.js"
export type { Disposable } from "./types.js"

export interface PlatformServices {
	workspace: WorkspaceService
	terminals: TerminalService
	diffs: DiffService
	messaging: MessagingService
	persistence: PersistenceService
}

export type PlatformServiceKey = keyof PlatformServices

export class PlatformServiceRegistry {
	#services: Partial<PlatformServices> = {}

	register<K extends PlatformServiceKey>(key: K, service: PlatformServices[K]): Disposable {
		this.#services[key] = service
		return {
			dispose: () => {
				const existing = this.#services[key]
				if (existing === service) {
					delete this.#services[key]
				}
			},
		}
	}

	resolve<K extends PlatformServiceKey>(key: K): PlatformServices[K] {
		const service = this.#services[key]
		if (!service) {
			throw new Error(`Platform service "${key}" has not been registered`)
		}
		return service
	}

	snapshot(): PlatformServices {
		const keys: PlatformServiceKey[] = ["workspace", "terminals", "diffs", "messaging", "persistence"]
		for (const key of keys) {
			if (!this.#services[key]) {
				throw new Error(`Missing platform service implementation for "${key}"`)
			}
		}
		return this.#services as PlatformServices
	}
}

export const createPlatformServiceRegistry = (): PlatformServiceRegistry => new PlatformServiceRegistry()

export const createDeterministicId = (prefix = "svc"): string => `${prefix}-${randomUUID()}`
