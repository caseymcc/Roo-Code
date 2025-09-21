import type { PersistenceNamespace, PersistenceService } from "../services/persistence.js"

export class InMemoryPersistenceService implements PersistenceService {
	#store = new Map<PersistenceNamespace, Map<string, string>>()

	async get(namespace: PersistenceNamespace, key: string): Promise<string | undefined> {
		return this.#store.get(namespace)?.get(key)
	}

	async set(namespace: PersistenceNamespace, key: string, value: string): Promise<void> {
		const bucket = this.#ensureNamespace(namespace)
		bucket.set(key, value)
	}

	async delete(namespace: PersistenceNamespace, key: string): Promise<void> {
		this.#store.get(namespace)?.delete(key)
	}

	async list(namespace: PersistenceNamespace): Promise<string[]> {
		return Array.from(this.#store.get(namespace)?.keys() ?? [])
	}

	#ensureNamespace(namespace: PersistenceNamespace): Map<string, string> {
		if (!this.#store.has(namespace)) {
			this.#store.set(namespace, new Map())
		}
		return this.#store.get(namespace)!
	}
}
