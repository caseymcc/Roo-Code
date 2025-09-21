import { mkdir, readdir, readFile, rm, stat, writeFile } from "node:fs/promises"
import path from "node:path"

import type {
	FileStat,
	WorkspaceDescription,
	WorkspaceReadDirectoryOptions,
	WorkspaceService,
} from "../services/workspace.js"

export interface NodeWorkspaceOptions {
	root?: string
	label?: string
}

export class FilesystemWorkspaceService implements WorkspaceService {
	#root: string
	#label?: string

	constructor(options: NodeWorkspaceOptions = {}) {
		this.#root = options.root ?? process.cwd()
		this.#label = options.label
	}

	describe(): WorkspaceDescription {
		return {
			label: this.#label,
			rootUri: this.#root,
			writable: true,
		}
	}

	resolvePath(...segments: string[]): string {
		return path.resolve(this.#root, ...segments)
	}

	async readFile(filePath: string, encoding: BufferEncoding = "utf8"): Promise<string> {
		const absolute = this.resolvePath(filePath)
		return readFile(absolute, { encoding })
	}

	async writeFile(filePath: string, contents: string): Promise<void> {
		const absolute = this.resolvePath(filePath)
		await mkdir(path.dirname(absolute), { recursive: true })
		await writeFile(absolute, contents, "utf8")
	}

	async readDirectory(options: WorkspaceReadDirectoryOptions = {}): Promise<FileStat[]> {
		const { path: dirPath = ".", recursive = false, maxEntries } = options
		const results: FileStat[] = []
		const queue: string[] = [dirPath]

		while (queue.length > 0) {
			const current = queue.shift()!
			const absolute = this.resolvePath(current)
			const entries = await readdir(absolute, { withFileTypes: true })
			for (const entry of entries) {
				const relativePath = path.join(current, entry.name)
				const absolutePath = this.resolvePath(relativePath)
				const stats = await stat(absolutePath)
				results.push({
					path: relativePath,
					isDirectory: entry.isDirectory(),
					size: stats.size,
					modifiedAt: stats.mtimeMs,
				})
				if (recursive && entry.isDirectory()) {
					queue.push(relativePath)
				}
				if (maxEntries && results.length >= maxEntries) {
					return results
				}
			}
		}

		return results
	}

	async delete(targetPath: string): Promise<void> {
		const absolute = this.resolvePath(targetPath)
		await rm(absolute, { recursive: true, force: true })
	}

	async exists(targetPath: string): Promise<boolean> {
		try {
			await stat(this.resolvePath(targetPath))
			return true
		} catch (error) {
			if ((error as NodeJS.ErrnoException).code === "ENOENT") {
				return false
			}
			throw error
		}
	}

	async ensureDirectory(dirPath: string): Promise<void> {
		await mkdir(this.resolvePath(dirPath), { recursive: true })
	}
}
