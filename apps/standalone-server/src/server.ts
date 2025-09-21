import http from "node:http"
import { URL } from "node:url"

import type { PlatformServices } from "@roo-code/platform"
import { createNodePlatformServices, type CreateNodePlatformOptions } from "@roo-code/platform/node"

import { TaskRegistry, type TaskStatus } from "./services/task-registry.js"

const JSON_CONTENT_TYPE = "application/json; charset=utf-8"

const toBoolean = (value: string | null): boolean | undefined => {
	if (value === null) {
		return undefined
	}
	if (value === "true" || value === "1") {
		return true
	}
	if (value === "false" || value === "0") {
		return false
	}
	return undefined
}

const toNumber = (value: string | null): number | undefined => {
	if (value === null) {
		return undefined
	}
	const parsed = Number.parseInt(value, 10)
	return Number.isNaN(parsed) ? undefined : parsed
}

const readRequestBody = async (req: http.IncomingMessage): Promise<string> => {
	const chunks: Buffer[] = []
	for await (const chunk of req) {
		chunks.push(typeof chunk === "string" ? Buffer.from(chunk) : chunk)
	}
	return Buffer.concat(chunks).toString("utf8")
}

const sendJson = (res: http.ServerResponse, statusCode: number, payload: unknown): void => {
	const body = JSON.stringify(payload)
	res.statusCode = statusCode
	res.setHeader("Content-Type", JSON_CONTENT_TYPE)
	res.setHeader("Content-Length", Buffer.byteLength(body))
	res.end(body)
}

const sendNoContent = (res: http.ServerResponse, statusCode = 204): void => {
	res.statusCode = statusCode
	res.end()
}

export interface StandaloneServerOptions {
	platform?: PlatformServices
	platformOptions?: CreateNodePlatformOptions
	logger?: Console
}

export class StandaloneServer {
	#server: http.Server
	#platform: PlatformServices
	#tasks: TaskRegistry
	#logger: Console

	private constructor(platform: PlatformServices, logger: Console) {
		this.#platform = platform
		this.#logger = logger
		this.#tasks = new TaskRegistry(platform.messaging)
		this.#server = http.createServer(async (req, res) => {
			try {
				if (!req.url || !req.method) {
					sendJson(res, 400, { error: "Invalid request" })
					return
				}
				const url = new URL(req.url, `http://${req.headers.host ?? "localhost"}`)
				await this.#handleRequest(req.method.toUpperCase(), url, req, res)
			} catch (error) {
				this.#logger.error("Request handling failed", error)
				if (!res.headersSent) {
					sendJson(res, 500, { error: "Internal server error" })
				} else {
					res.end()
				}
			}
		})
	}

	static async create(options: StandaloneServerOptions = {}): Promise<StandaloneServer> {
		const platform = options.platform ?? createNodePlatformServices(options.platformOptions)
		const logger = options.logger ?? console
		return new StandaloneServer(platform, logger)
	}

	get platform(): PlatformServices {
		return this.#platform
	}

	get taskRegistry(): TaskRegistry {
		return this.#tasks
	}

	async start(port = 3333, host = "127.0.0.1"): Promise<string> {
		return new Promise((resolve, reject) => {
			this.#server.once("error", reject)
			this.#server.listen(port, host, () => {
				this.#server.off("error", reject)
				const addressInfo = this.#server.address()
				if (addressInfo && typeof addressInfo !== "string") {
					const address = `http://${addressInfo.address}:${addressInfo.port}`
					this.#logger.info?.(`Standalone server listening on ${address}`)
					resolve(address)
				} else if (addressInfo) {
					this.#logger.info?.(`Standalone server listening on ${addressInfo}`)
					resolve(addressInfo)
				} else {
					reject(new Error("Unable to determine server address"))
				}
			})
		})
	}

	async stop(): Promise<void> {
		return new Promise((resolve, reject) => {
			this.#server.close((error) => {
				if (error) {
					reject(error)
				} else {
					resolve()
				}
			})
		})
	}

	async #handleRequest(method: string, url: URL, req: http.IncomingMessage, res: http.ServerResponse): Promise<void> {
		if (method === "GET" && url.pathname === "/healthz") {
			sendJson(res, 200, { status: "ok", timestamp: new Date().toISOString() })
			return
		}

		if (url.pathname === "/api/v1/workspace" && method === "GET") {
			const workspace = await this.#platform.workspace.describe()
			sendJson(res, 200, { workspace })
			return
		}

		if (url.pathname === "/api/v1/workspace/files" && method === "GET") {
			const files = await this.#platform.workspace.readDirectory({
				path: url.searchParams.get("path") ?? undefined,
				recursive: toBoolean(url.searchParams.get("recursive")) ?? false,
				maxEntries: toNumber(url.searchParams.get("maxEntries")),
			})
			sendJson(res, 200, { files })
			return
		}

		if (url.pathname === "/api/v1/workspace/file" && method === "GET") {
			const targetPath = url.searchParams.get("path")
			if (!targetPath) {
				sendJson(res, 400, { error: "Query parameter 'path' is required" })
				return
			}
			const exists = await this.#platform.workspace.exists(targetPath)
			if (!exists) {
				sendJson(res, 404, { error: "File not found" })
				return
			}
			const contents = await this.#platform.workspace.readFile(targetPath)
			sendJson(res, 200, { path: targetPath, contents })
			return
		}

		if (url.pathname === "/api/v1/workspace/file" && method === "PUT") {
			const body = await readRequestBody(req)
			if (!body) {
				sendJson(res, 400, { error: "Request body is required" })
				return
			}
			let payload: unknown
			try {
				payload = JSON.parse(body)
			} catch (_error) {
				sendJson(res, 400, { error: "Invalid JSON body" })
				return
			}
			if (
				typeof payload !== "object" ||
				payload === null ||
				typeof (payload as { path?: unknown }).path !== "string" ||
				typeof (payload as { contents?: unknown }).contents !== "string"
			) {
				sendJson(res, 400, { error: "Body must include string 'path' and 'contents'" })
				return
			}
			const { path, contents } = payload as { path: string; contents: string }
			await this.#platform.workspace.writeFile(path, contents)
			sendNoContent(res)
			return
		}

		if (url.pathname === "/api/v1/workspace/file" && method === "DELETE") {
			const targetPath = url.searchParams.get("path")
			if (!targetPath) {
				sendJson(res, 400, { error: "Query parameter 'path' is required" })
				return
			}
			const exists = await this.#platform.workspace.exists(targetPath)
			if (!exists) {
				sendJson(res, 404, { error: "File not found" })
				return
			}
			await this.#platform.workspace.delete(targetPath)
			sendNoContent(res)
			return
		}

		if (url.pathname === "/api/v1/tasks" && method === "GET") {
			sendJson(res, 200, { tasks: this.#tasks.list() })
			return
		}

		const taskMatch = url.pathname.match(/^\/api\/v1\/tasks\/([^/]+)$/)
		if (taskMatch && method === "GET") {
			const [, taskId] = taskMatch
			if (!taskId) {
				sendJson(res, 400, { error: "Task id is required" })
				return
			}
			const task = this.#tasks.get(taskId)
			if (!task) {
				sendJson(res, 404, { error: "Task not found" })
				return
			}
			sendJson(res, 200, { task })
			return
		}

		if (url.pathname === "/api/v1/tasks" && method === "POST") {
			const body = await readRequestBody(req)
			if (!body) {
				sendJson(res, 400, { error: "Request body is required" })
				return
			}
			let payload: unknown
			try {
				payload = JSON.parse(body)
			} catch (_error) {
				sendJson(res, 400, { error: "Invalid JSON body" })
				return
			}
			if (
				typeof payload !== "object" ||
				payload === null ||
				typeof (payload as { prompt?: unknown }).prompt !== "string"
			) {
				sendJson(res, 400, { error: "Body must include string 'prompt'" })
				return
			}
			const task = this.#tasks.create({ prompt: (payload as { prompt: string }).prompt })
			sendJson(res, 202, { task })
			return
		}

		const taskStatusMatch = url.pathname.match(/^\/api\/v1\/tasks\/([^/]+)\/status$/)
		if (taskStatusMatch && method === "POST") {
			const [, taskId] = taskStatusMatch
			if (!taskId) {
				sendJson(res, 400, { error: "Task id is required" })
				return
			}
			const body = await readRequestBody(req)
			if (!body) {
				sendJson(res, 400, { error: "Request body is required" })
				return
			}
			let payload: unknown
			try {
				payload = JSON.parse(body)
			} catch (_error) {
				sendJson(res, 400, { error: "Invalid JSON body" })
				return
			}
			if (
				typeof payload !== "object" ||
				payload === null ||
				typeof (payload as { status?: unknown }).status !== "string"
			) {
				sendJson(res, 400, { error: "Body must include string 'status'" })
				return
			}
			const { status, result, error } = payload as {
				status: TaskStatus
				result?: string
				error?: string
			}
			if (!["queued", "running", "completed", "failed"].includes(status)) {
				sendJson(res, 400, { error: "Invalid status value" })
				return
			}
			try {
				const task = this.#tasks.updateStatus(taskId, status, { result, error })
				sendJson(res, 200, { task })
			} catch (updateError) {
				sendJson(res, 404, { error: (updateError as Error).message })
			}
			return
		}

		sendJson(res, 404, { error: "Not found" })
	}
}
