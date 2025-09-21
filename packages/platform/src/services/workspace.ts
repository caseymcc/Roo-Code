import type { MaybePromise } from "../types.js"

export interface WorkspaceDescription {
	label?: string
	rootUri: string | null
	writable: boolean
}

export interface FileStat {
	path: string
	isDirectory: boolean
	size: number
	modifiedAt: number
}

export interface WorkspaceReadDirectoryOptions {
	path?: string
	recursive?: boolean
	maxEntries?: number
}

export interface WorkspaceService {
	describe(): MaybePromise<WorkspaceDescription>
	readFile(path: string, encoding?: BufferEncoding): Promise<string>
	writeFile(path: string, contents: string): Promise<void>
	readDirectory(options?: WorkspaceReadDirectoryOptions): Promise<FileStat[]>
	delete(path: string): Promise<void>
	exists(path: string): Promise<boolean>
	ensureDirectory(path: string): Promise<void>
	resolvePath(...segments: string[]): string
}
