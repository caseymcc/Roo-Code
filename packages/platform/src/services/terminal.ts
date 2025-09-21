import type { Disposable } from "../types.js"

export interface TerminalSpawnOptions {
	cwd?: string
	env?: Record<string, string>
	name?: string
}

export interface TerminalSummary {
	id: string
	name: string
	command: string
	createdAt: number
	cwd?: string
	exitCode?: number | null
}

export interface TerminalDataEvent {
	processId: string
	data: string
	source: "stdout" | "stderr"
}

export interface TerminalExitEvent {
	processId: string
	code: number | null
	signal: NodeJS.Signals | null
}

export interface TerminalProcess {
	readonly id: string
	readonly name: string
	readonly command: string
	readonly createdAt: number
	readonly cwd?: string
	readonly exitCode?: number | null
	write(data: string): Promise<void> | void
	resize?(cols: number, rows: number): void
	dispose(): Promise<void> | void
	onData(listener: (event: TerminalDataEvent) => void): Disposable
	onExit(listener: (event: TerminalExitEvent) => void): Disposable
}

export interface TerminalService {
	list(): TerminalSummary[]
	get(processId: string): TerminalProcess | undefined
	run(command: string, options?: TerminalSpawnOptions): Promise<TerminalProcess>
}
