import { spawn, type ChildProcessWithoutNullStreams } from "node:child_process"
import { randomUUID } from "node:crypto"
import EventEmitter from "node:events"
import process from "node:process"

import type {
	TerminalDataEvent,
	TerminalExitEvent,
	TerminalProcess,
	TerminalService,
	TerminalSpawnOptions,
	TerminalSummary,
} from "../services/terminal.js"
import type { Disposable } from "../types.js"

class NodeTerminalProcess implements TerminalProcess {
	#child: ChildProcessWithoutNullStreams
	#emitter = new EventEmitter({ captureRejections: true })
	exitCode: number | null | undefined

	constructor(command: string, options: TerminalSpawnOptions = {}) {
		const shellCommand = command.trim().length === 0 ? (process.env.SHELL ?? "sh") : command
		this.#child = spawn(shellCommand, {
			cwd: options.cwd,
			env: { ...process.env, ...options.env },
			shell: true,
			stdio: "pipe",
		}) as ChildProcessWithoutNullStreams
		this.id = randomUUID()
		this.name = options.name ?? "terminal"
		this.command = command
		this.createdAt = Date.now()
		this.cwd = options.cwd

		this.#child.stdout.setEncoding("utf8")
		this.#child.stderr.setEncoding("utf8")

		this.#child.stdout.on("data", (chunk: string) => {
			const event: TerminalDataEvent = {
				processId: this.id,
				data: chunk,
				source: "stdout",
			}
			this.#emitter.emit("data", event)
		})
		this.#child.stderr.on("data", (chunk: string) => {
			const event: TerminalDataEvent = {
				processId: this.id,
				data: chunk,
				source: "stderr",
			}
			this.#emitter.emit("data", event)
		})
		this.#child.on("exit", (code, signal) => {
			this.exitCode = code
			const event: TerminalExitEvent = {
				processId: this.id,
				code,
				signal,
			}
			this.#emitter.emit("exit", event)
		})
	}

	readonly id: string
	readonly name: string
	readonly command: string
	readonly createdAt: number
	readonly cwd?: string

	write(data: string): void {
		this.#child.stdin.write(data)
	}

	dispose(): void {
		if (!this.#child.killed) {
			this.#child.kill()
		}
	}

	onData(listener: (event: TerminalDataEvent) => void): Disposable {
		this.#emitter.on("data", listener)
		return {
			dispose: () => {
				this.#emitter.off("data", listener)
			},
		}
	}

	onExit(listener: (event: TerminalExitEvent) => void): Disposable {
		this.#emitter.on("exit", listener)
		return {
			dispose: () => {
				this.#emitter.off("exit", listener)
			},
		}
	}
}

export class NodeTerminalService implements TerminalService {
	#processes = new Map<string, NodeTerminalProcess>()

	list(): TerminalSummary[] {
		return Array.from(this.#processes.values()).map((process) => ({
			id: process.id,
			name: process.name,
			command: process.command,
			createdAt: process.createdAt,
			cwd: process.cwd,
			exitCode: process.exitCode ?? null,
		}))
	}

	get(processId: string): NodeTerminalProcess | undefined {
		return this.#processes.get(processId)
	}

	async run(command: string, options: TerminalSpawnOptions = {}): Promise<NodeTerminalProcess> {
		const process = new NodeTerminalProcess(command, options)
		this.#processes.set(process.id, process)
		process.onExit(() => {
			this.#processes.delete(process.id)
		})
		return process
	}
}
