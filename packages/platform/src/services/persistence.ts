export type PersistenceNamespace = "state" | "secrets" | string

export interface PersistenceService {
	get(namespace: PersistenceNamespace, key: string): Promise<string | undefined>
	set(namespace: PersistenceNamespace, key: string, value: string): Promise<void>
	delete(namespace: PersistenceNamespace, key: string): Promise<void>
	list(namespace: PersistenceNamespace): Promise<string[]>
}
