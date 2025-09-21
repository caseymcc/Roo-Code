import { createDeterministicId } from "@roo-code/platform"
import type { MessagingService } from "@roo-code/platform"

export type TaskStatus = "queued" | "running" | "completed" | "failed"

export interface TaskRecord {
	id: string
	prompt: string
	status: TaskStatus
	createdAt: number
	updatedAt: number
	result?: string
	error?: string
}

export interface CreateTaskInput {
	prompt: string
}

export class TaskRegistry {
	#tasks = new Map<string, TaskRecord>()

	constructor(private readonly messaging: MessagingService) {}

	list(): TaskRecord[] {
		return Array.from(this.#tasks.values()).sort((a, b) => b.createdAt - a.createdAt)
	}

	get(id: string): TaskRecord | undefined {
		return this.#tasks.get(id)
	}

	create(input: CreateTaskInput): TaskRecord {
		const now = Date.now()
		const task: TaskRecord = {
			id: createDeterministicId("task"),
			prompt: input.prompt,
			status: "queued",
			createdAt: now,
			updatedAt: now,
		}
		this.#tasks.set(task.id, task)
		void this.messaging.publish("tasks.created", task)
		return task
	}

	updateStatus(
		id: string,
		status: TaskStatus,
		payload: Partial<Pick<TaskRecord, "result" | "error">> = {},
	): TaskRecord {
		const task = this.#tasks.get(id)
		if (!task) {
			throw new Error(`Task ${id} not found`)
		}
		task.status = status
		task.updatedAt = Date.now()
		if (payload.result !== undefined) {
			task.result = payload.result
		}
		if (payload.error !== undefined) {
			task.error = payload.error
		}
		void this.messaging.publish("tasks.updated", task)
		return task
	}
}
